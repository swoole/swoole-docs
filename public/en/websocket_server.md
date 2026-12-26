# Swoole\WebSocket\Server

`WebSocket\Server` extends [Http\Server](/http_server) and handles handshakes and messages through callbacks. To read messages in a request handler loop, see the [coroutine WebSocket server](/coroutine/ws_server).

Start the script and connect to `ws://127.0.0.1:9501/` with a browser or [coroutine HTTP client](/coroutine_client/http_client?id=upgrade). The server echoes text and binary messages.

```php
<?php
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 1]);
$server->on('message', function (Server $server, Frame $frame) {
    $server->push($frame->fd, $frame->data, $frame->opcode);
});
$server->start();
```

## Events

Register `message` for incoming messages. After a successful built-in handshake, you can push from `open`. Use [onRequest](/websocket_server?id=onrequest) for ordinary HTTP requests.

### onBeforeHandshakeResponse

```php
onBeforeHandshakeResponse(Swoole\WebSocket\Server $server, Swoole\Http\Request $request, Swoole\Http\Response $response);
```

Since `v5.0.0`, the built-in handshake calls this handler before sending its response. Add headers or cookies here. At this point `exist()` can be `true` while `isEstablished()` is still `false`. This server supports the [chat subprotocol](/websocket_server?id=websocket_subprotocol), sends `ready` after the handshake and echoes text.

```php
<?php
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9502, SWOOLE_BASE);
$server->set(['worker_num' => 1, 'websocket_subprotocol' => 'chat']);
$server->on('beforeHandshakeResponse', function (Server $server, Request $request, Response $response) {
    $response->header('X-Chat', 'enabled');
});
$server->on('open', function (Server $server, Request $request) {
    $server->push($request->fd, 'ready');
});
$server->on('message', function (Server $server, Frame $frame) {
    if ($frame->opcode === WEBSOCKET_OPCODE_TEXT) {
        $server->push($frame->fd, $frame->data);
    }
});
$server->start();
```

### onHandShake

```php
onHandShake(Swoole\Http\Request $request, Swoole\Http\Response $response);
```

This callback takes responsibility for the handshake response. A custom handshake bypasses `beforeHandshakeResponse` and `open`. Use the [built-in handshake](/websocket_server?id=onbeforehandshakeresponse) if you only need extra headers.

Keep the preceding `message` handler and replace both `beforeHandshakeResponse` and `open` with this snippet. It accepts only `/chat`, skips subprotocol negotiation and checks the connection after sending the `101` response.

```php
$server->on('handshake', function (Request $request, Response $response) use ($server) {
    if ($request->server['request_uri'] !== '/chat') {
        $response->status(404);
        $response->end();
        return false;
    }
    $key = $request->header['sec-websocket-key'] ?? null;
    if (!is_string($key) || strlen((string) base64_decode($key, true)) !== 16
        || ($request->header['sec-websocket-version'] ?? '') !== '13') {
        $response->status(400);
        $response->end();
        return false;
    }
    $accept = base64_encode(sha1($key . '258EAFA5-E914-47DA-95CA-C5AB0DC85B11', true));
    $response->header('Upgrade', 'websocket');
    $response->header('Connection', 'Upgrade');
    $response->header('Sec-WebSocket-Accept', $accept);
    $response->status(101);
    $fd = $request->fd;
    if (!$response->end()) {
        return false;
    }
    Swoole\Event::defer(function () use ($server, $fd) {
        if ($server->isEstablished($fd)) {
            $server->push($fd, 'ready');
        }
    });
    return true;
});
```

### onOpen

```php
onOpen(Swoole\WebSocket\Server $server, Swoole\Http\Request $request);
```

Runs after the built-in handshake succeeds. Use `$request->fd` to identify the connection and call [push()](/websocket_server?id=push).

### onMessage

```php
onMessage(Swoole\WebSocket\Server $server, Swoole\WebSocket\Frame $frame)
```

Runs when a message arrives. The [Frame](/websocket_server?id=swoolewebsocketframe) contains UTF-8 text or arbitrary binary data. The server handles Ping, Pong and Close internally by default. See [options](/websocket_server?id=options).

### onRequest

Ordinary HTTP requests do not trigger `message`. Without a `request` handler they receive HTTP `400` by default. Run either local example below. Connect to `ws://127.0.0.1:9501/` first, then request `http://127.0.0.1:9501/?message=hello`. The HTTP response counts successful pushes. A missing message returns `400`.

#### Procedural Style Code

```php
<?php
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 1]);
$server->on('message', function (Server $server, Frame $frame) {
    $server->push($frame->fd, $frame->data, $frame->opcode);
});
$server->on('request', function (Request $request, Response $response) use ($server) {
    $message = $request->get['message'] ?? null;
    if (!is_string($message) || $message === '') {
        $response->status(400);
        $response->end('message required');
        return;
    }
    $sent = 0;
    foreach ($server->connections as $fd) {
        if ($server->isEstablished($fd) && $server->push($fd, $message)) {
            $sent++;
        }
    }
    $response->end("sent: $sent\n");
});
$server->start();
```

#### Object-oriented style code

```php
<?php
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

final class Broadcast
{
    public function __construct(private Server $server)
    {
    }

    public function __invoke(Request $request, Response $response): void
    {
        $message = $request->get['message'] ?? null;
        if (!is_string($message) || $message === '') {
            $response->status(400);
            $response->end('message required');
            return;
        }
        $sent = 0;
        foreach ($this->server->connections as $fd) {
            if ($this->server->isEstablished($fd) && $this->server->push($fd, $message)) {
                $sent++;
            }
        }
        $response->end("sent: $sent\n");
    }
}

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 1]);
$server->on('message', function (Server $server, Frame $frame) {
    $server->push($frame->fd, $frame->data, $frame->opcode);
});
$server->on('request', new Broadcast($server));
$server->start();
```

### onDisconnect

```php
onDisconnect(Swoole\WebSocket\Server $server, int $fd, int $reactorId);
```

Available since `v4.7.0`. The signature above uses the default callback arguments. With `event_object`, the second argument is a `Server\Event` containing `fd` and `reactor_id`.

On a WebSocket port, the server selects `close` if the connection is `ACTIVE` when the close event is recorded. For other states it prefers a registered `disconnect` handler and falls back to `close`. This includes ordinary HTTP connections and connections moved to `CLOSING` by `disconnect()`. Ending an HTTP response need not close the connection.

## Methods

### push

```php
Swoole\WebSocket\Server->push(int $fd, Swoole\WebSocket\Frame|string $data, int $opcode = WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): bool
```

Sends a frame after the handshake. Returns `true` on success or `false` on failure. The inherited `send()` writes raw TCP bytes without a WebSocket header.

* Strings use `$opcode` and `$flags`. The default is a complete text frame. Use `WEBSOCKET_OPCODE_BINARY` for binary data
* Passing a `Frame` uses the object's opcode, payload and flags. The server clears the mask bit on output

The following failures raise a warning and return `false`. The table shows `swoole_last_error()` read immediately after the call in 6.3.3.

| Condition | Error code |
| --- | --- |
| Pushing too early in `beforeHandshakeResponse` | `SWOOLE_ERROR_WEBSOCKET_UNCONNECTED` |
| Packing fails, for example with opcode `-1` | `SWOOLE_ERROR_WEBSOCKET_PACK_FAILED` |
| Unknown connection ID. The warning overwrites the previous error code | `SWOOLE_ERROR_PHP_FATAL_ERROR` (`503`, a warning here) |

Use this handler in place of the first example's `message` callback to echo text and binary messages using a frame object.

```php
$server->on('message', function (Swoole\WebSocket\Server $server, Swoole\WebSocket\Frame $frame) {
    $reply = new Swoole\WebSocket\Frame();
    $reply->opcode = $frame->opcode;
    $reply->data = $frame->data;
    $server->push($frame->fd, $reply);
});
```

### ping

```php
Swoole\WebSocket\Server->ping(int $fd, string $data = ""): bool
```

Sends a Ping control frame with up to `125` payload bytes. A longer payload raises a warning and sets `swoole_last_error()` to `SWOOLE_ERROR_WEBSOCKET_PACK_FAILED`. Returns `true` on success or `false` on failure. Enable [open_websocket_pong_frame](/websocket_server?id=open_websocket_pong_frame) to inspect replies.

### exist

```php
Swoole\WebSocket\Server->exist(int $fd): bool
```

Checks whether the underlying connection exists. An HTTP connection or pending handshake can also return `true`. Use [isEstablished()](/websocket_server?id=isestablished) before pushing.

### pack

```php
Swoole\WebSocket\Server::pack(Swoole\WebSocket\Frame|string $data, int $opcode = WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): string
Swoole\WebSocket\Frame::pack(Swoole\WebSocket\Frame|string $data, int $opcode = WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): string
```

Encodes a frame as a binary string without sending it. An out-of-range opcode or oversized control payload raises a warning and returns `''`. For a manually encoded client frame, use `SWOOLE_WEBSOCKET_FLAG_FIN | SWOOLE_WEBSOCKET_FLAG_MASK`.

### unpack

```php
Swoole\WebSocket\Server::unpack(string $data): Swoole\WebSocket\Frame|false
Swoole\WebSocket\Frame::unpack(string $data): Swoole\WebSocket\Frame|false
```

Parses a complete frame. Returns a `Frame`, or a `CloseFrame` for a Close frame. Incomplete or unparseable input returns `false` with `SWOOLE_ERROR_PROTOCOL_ERROR`. Unpacking leaves masked input unchanged.

```php
<?php
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$flags = SWOOLE_WEBSOCKET_FLAG_FIN | SWOOLE_WEBSOCKET_FLAG_MASK;
$packet = Server::pack('hello', WEBSOCKET_OPCODE_TEXT, $flags);
$original = $packet;
$frame = Frame::unpack($packet);
var_dump($frame instanceof Frame && $frame->data === 'hello');
var_dump($packet === $original);
```

### disconnect

```php
Swoole\WebSocket\Server->disconnect(int $fd, int $code = SWOOLE_WEBSOCKET_CLOSE_NORMAL, string $reason = ""): bool
```

Available since `v4.0.3`. Sends a Close frame and closes the connection. Returns `true` on success or `false` on failure. The default code is `1000`. Of the `125` payload bytes, the status code uses two, leaving at most `123` bytes for the UTF-8 reason. A longer reason raises a warning and returns `false`.

Choose a valid status code in the application. Use `1000` for normal closure and `4000–4999` for private use. Never send reserved values such as `1005`, `1006` or `1015`. The 6.3.3 encoder does not validate all status codes.

### isEstablished

```php
Swoole\WebSocket\Server->isEstablished(int $fd): bool
```

Returns `true` for an active WebSocket after the handshake with no close requested, otherwise `false`. The connection can still close after this check, so inspect the result of `push()`.

## WebSocket Frame Class

### Swoole\WebSocket\Frame

```php
Swoole\WebSocket\Frame->__toString(): string
```

Read `$frame->data` for the payload. Like `Frame::pack($frame)`, `(string) $frame` returns a binary string including the frame header.

| Property | Default on a new frame | Description |
| --- | --- | --- |
| `fd` | `0` | Identifies the incoming connection. The first argument of `push()` selects the destination |
| `data` | `''` | Payload |
| `opcode` | `WEBSOCKET_OPCODE_TEXT` | Frame type |
| `flags` | `SWOOLE_WEBSOCKET_FLAG_FIN` | Bitmask of frame flags |
| `finish` | `null` | Legacy property. A non-null value sets or clears `FIN` when packing |

### Swoole\WebSocket\CloseFrame

`CloseFrame` extends `Frame`. Its `opcode` defaults to `WEBSOCKET_OPCODE_CLOSE`, `code` to `1000` and `reason` to `''`. Use `code` and `reason` to read or set the close status and reason.

## Constants

### Frame Types

| Constant | Value | Description |
| --- | --- | --- |
| `WEBSOCKET_OPCODE_CONTINUATION` | 0 | Continuation of a fragmented message |
| `WEBSOCKET_OPCODE_TEXT` | 1 | UTF-8 text |
| `WEBSOCKET_OPCODE_BINARY` | 2 | Binary data |
| `WEBSOCKET_OPCODE_CLOSE` | 8 | Close |
| `WEBSOCKET_OPCODE_PING` | 9 | Ping |
| `WEBSOCKET_OPCODE_PONG` | 10 | Pong |

### Frame Flags

| Constant | Value | Description |
| --- | --- | --- |
| `SWOOLE_WEBSOCKET_FLAG_FIN` | 1 | Final frame of a message |
| `SWOOLE_WEBSOCKET_FLAG_COMPRESS` | 2 | Request compression after negotiating the extension |
| `SWOOLE_WEBSOCKET_FLAG_RSV1` | 4 | Reserved bit 1 |
| `SWOOLE_WEBSOCKET_FLAG_RSV2` | 8 | Reserved bit 2 |
| `SWOOLE_WEBSOCKET_FLAG_RSV3` | 16 | Reserved bit 3 |
| `SWOOLE_WEBSOCKET_FLAG_MASK` | 32 | Mask the payload when packing |

### Connection Status

| Constant | Value | Description |
| --- | --- | --- |
| `WEBSOCKET_STATUS_CONNECTION` | 1 | Waiting for handshake |
| `WEBSOCKET_STATUS_HANDSHAKE` | 2 | Handshake in progress |
| `WEBSOCKET_STATUS_ACTIVE` | 3 | Handshake complete |
| `WEBSOCKET_STATUS_FRAME` | 3 | Alias of `WEBSOCKET_STATUS_ACTIVE` |
| `WEBSOCKET_STATUS_CLOSING` | 4 | Closing |
| `WEBSOCKET_STATUS_HANDSHAKE_FAILED` | 5 | Handshake failed |

### WebSocket Close Frame Status Codes

| Constant | Value | Description |
| --- | --- | --- |
| `WEBSOCKET_CLOSE_NORMAL` | 1000 | Normal closure |
| `WEBSOCKET_CLOSE_GOING_AWAY` | 1001 | Going away |
| `WEBSOCKET_CLOSE_PROTOCOL_ERROR` | 1002 | Protocol error |
| `WEBSOCKET_CLOSE_DATA_ERROR` | 1003 | Unsupported data |
| `WEBSOCKET_CLOSE_STATUS_ERROR` | 1005 | No status received, reserved |
| `WEBSOCKET_CLOSE_ABNORMAL` | 1006 | Abnormal closure, reserved |
| `WEBSOCKET_CLOSE_MESSAGE_ERROR` | 1007 | Invalid payload |
| `WEBSOCKET_CLOSE_POLICY_ERROR` | 1008 | Policy violation |
| `WEBSOCKET_CLOSE_MESSAGE_TOO_BIG` | 1009 | Message too large |
| `WEBSOCKET_CLOSE_EXTENSION_MISSING` | 1010 | Extension required by the client was not negotiated |
| `WEBSOCKET_CLOSE_SERVER_ERROR` | 1011 | Internal server error |
| `WEBSOCKET_CLOSE_CLOSE_SERVICE_RESTART` | 1012 | Service restart |
| `WEBSOCKET_CLOSE_TRY_AGAIN_LATER` | 1013 | Try again later |
| `WEBSOCKET_CLOSE_BAD_GATEWAY` | 1014 | Bad gateway |
| `WEBSOCKET_CLOSE_TLS` | 1015 | TLS handshake failure, reserved |

## Options

Call [set()](/server/methods?id=set) before `start()`. Run the examples below separately.

### websocket_subprotocol

The built-in handshake returns the configured subprotocol only if the client's `Sec-WebSocket-Protocol` list includes it. With no offer or no match, the response omits the header and the handshake can still succeed.

```php
$server->set(['websocket_subprotocol' => 'chat']);
```

### open_websocket_close_frame

Defaults to `false`. Enable it to receive the peer's `CloseFrame` in `message`. Calling `disconnect()` does not deliver the outgoing Close frame to the local `message` handler.

```php
<?php
use Swoole\WebSocket\CloseFrame;
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 1, 'open_websocket_close_frame' => true]);
$server->on('message', function (Server $server, Frame $frame) {
    if ($frame instanceof CloseFrame) {
        echo "Close {$frame->code} {$frame->reason}\n";
    }
});
$server->start();
```

### open_websocket_ping_frame

Available since `v4.5.4`. Defaults to `false`, so the server automatically responds with Pong. When enabled, `message` receives Ping and the application must reply with a Pong carrying the same payload.

```php
<?php
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 1, 'open_websocket_ping_frame' => true]);
$server->on('message', function (Server $server, Frame $frame) {
    if ($frame->opcode === WEBSOCKET_OPCODE_PING) {
        $server->push($frame->fd, $frame->data, WEBSOCKET_OPCODE_PONG);
    }
});
$server->start();
```

### open_websocket_pong_frame

Available since `v4.5.4`. Defaults to `false`, which keeps Pong frames out of `message`. This example sends a Ping after the handshake and prints `Pong probe` when the peer replies with the same payload.

```php
<?php
use Swoole\Http\Request;
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 1, 'open_websocket_pong_frame' => true]);
$server->on('open', function (Server $server, Request $request) {
    $server->ping($request->fd, 'probe');
});
$server->on('message', function (Server $server, Frame $frame) {
    if ($frame->opcode === WEBSOCKET_OPCODE_PONG) {
        echo "Pong {$frame->data}\n";
    }
});
$server->start();
```

### websocket_compression

Available since `v4.4.12`. Defaults to `false` and requires zlib. Enable it to negotiate `permessage-deflate` during the built-in handshake. In 6.3.3, non-empty, unfragmented text and binary messages are compressed automatically after negotiation. Leave `SWOOLE_WEBSOCKET_FLAG_COMPRESS` unset, especially if the extension was not negotiated.

Packing Ping, Pong or Close always sets `FIN` and disables compression. Continuation frames and data frames without `FIN` also skip compression.

## Others

### WebSocket Frame Compression (RFC-7692)

Start the server first. It echoes the decoded text and compresses replies according to the negotiation on each connection.

```php
<?php
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 1, 'websocket_compression' => true]);
$server->on('message', function (Server $server, Frame $frame) {
    $server->push($frame->fd, $frame->data, $frame->opcode);
});
$server->start();
```

Run the client in a second terminal. It prints `bool(true)` if it receives the original message.

```php
<?php
use Swoole\Coroutine\Http\Client;
use Swoole\WebSocket\Frame;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    $client->set(['websocket_compression' => true]);
    try {
        $data = str_repeat('a', 200);
        if (!$client->upgrade('/') || !$client->push($data)) {
            throw new RuntimeException('Upgrade or push failed');
        }
        $reply = $client->recv(2.0);
        var_dump($reply instanceof Frame && $reply->data === $data);
    } finally {
        $client->close();
    }
});
```

### Sending Ping Frames

Send periodic Pings to check the connection. Start this server first. It responds with Pong automatically.

```php
<?php
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1]);
$server->on('message', function (Server $server, $frame) {
    $server->push($frame->fd, $frame->data);
});
$server->start();
```

Run the client next. Enable `open_websocket_pong_frame` to read the Pong with `recv()`. A successful exchange prints `bool(true)`.

```php
<?php
use Swoole\Coroutine\Http\Client;
use Swoole\WebSocket\Frame;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    $client->set(['open_websocket_pong_frame' => true]);
    try {
        if (!$client->upgrade('/')) {
            throw new RuntimeException('Handshake failed');
        }
        $ping = new Frame();
        $ping->opcode = WEBSOCKET_OPCODE_PING;
        $ping->data = 'probe';
        if (!$client->push($ping)) {
            throw new RuntimeException('Ping failed');
        }
        $pong = $client->recv(2.0);
        var_dump($pong instanceof Frame
            && $pong->opcode === WEBSOCKET_OPCODE_PONG
            && $pong->data === $ping->data);
    } finally {
        $client->close();
    }
});
```

See the [WebSocket tests](https://github.com/swoole/swoole-src/tree/v6.3.3/tests/swoole_websocket_server) for more examples.
