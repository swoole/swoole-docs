# Coroutine WebSocket server

Since `v4.4.13`, a [Coroutine\Http\Server](/coroutine/http_server) handler can upgrade a connection through `Http\Response` and exchange messages in the current coroutine. For event callbacks see [WebSocket\Server](/websocket_server).

## Complete Example

Open `http://127.0.0.1:9502/` after starting the server. The page connects to `/websocket`, sends `hello` and displays two replies. Sending the text `close` asks the server to send a Close frame.

```php
<?php
use Swoole\Coroutine\Http\Server;
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\Frame;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Server('127.0.0.1', 9502);
    $server->handle('/websocket', function (Request $request, Response $ws) {
        if (!$ws->upgrade()) {
            return;
        }
        while (($frame = $ws->recv(60.0)) instanceof Frame) {
            if ($frame->opcode !== WEBSOCKET_OPCODE_TEXT) {
                $ws->disconnect(1003, 'text only');
                return;
            }
            if ($frame->data === 'close') {
                $ws->disconnect(1000, 'bye');
                return;
            }
            if (!$ws->push("Hello {$frame->data}!") || !$ws->push("How are you, {$frame->data}?")) {
                $ws->close();
                return;
            }
        }
        if ($frame === false) {
            $ws->close();
        }
    });
    $server->handle('/', function (Request $request, Response $response) {
        $response->header('Content-Type', 'text/html; charset=utf-8');
        $response->end(<<<'HTML'
<!doctype html>
<title>Swoole WebSocket</title>
<pre id="output"></pre>
<script>
const ws = new WebSocket('ws://' + location.host + '/websocket');
ws.onopen = () => ws.send('hello');
ws.onmessage = event => {
    document.getElementById('output').textContent += event.data + '\n';
};
</script>
HTML
        );
    });
    $server->start();
});
```

### Batch Send Example

Stop the previous server and connect two clients to `ws://127.0.0.1:9502/websocket`. A text message from either client reaches both. Closures share the connections for this server and each handler removes its entry in `finally`.

```php
<?php
use Swoole\Coroutine\Http\Server;
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\Frame;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Server('127.0.0.1', 9502);
    $clients = [];
    $server->handle('/websocket', function (Request $request, Response $ws) use (&$clients) {
        if (!$ws->upgrade()) {
            return;
        }
        $id = spl_object_id($ws);
        $clients[$id] = $ws;
        try {
            while (($frame = $ws->recv(60.0)) instanceof Frame) {
                if ($frame->opcode !== WEBSOCKET_OPCODE_TEXT) {
                    $ws->disconnect(1003, 'text only');
                    return;
                }
                foreach ($clients as $key => $peer) {
                    if (!$peer->push('Server: ' . $frame->data)) {
                        unset($clients[$key]);
                    }
                }
            }
            if ($frame === false) {
                $ws->close();
            }
        } finally {
            unset($clients[$id]);
        }
    });
    $server->start();
});
```

## Processing Flow

Configure frame handling with `set()` before `start()`. The running accept loop keeps its startup settings. Changes inside a request handler do not reconfigure that loop. The following options default to `false`.

| Option | Default behavior | When enabled |
| --- | --- | --- |
| `open_websocket_ping_frame` | Replies with the same payload in a Pong and continues reading | `recv()` returns the Ping for the application to answer |
| `open_websocket_pong_frame` | Skips Pong | `recv()` returns the Pong |
| `open_websocket_close_frame` | Replies to Close, closes the connection and returns `''` from `recv()` | `recv()` returns a `CloseFrame` and the application finishes closing |
| `websocket_compression` | No compression negotiation | Negotiates message compression when zlib is available |

## Methods

### upgrade()

```php
Swoole\Http\Response->upgrade(): bool
```

Performs the handshake in a coroutine HTTP request handler. Returns `true` on success or `false` on failure. Return from the handler if it fails. For event-driven servers use the [built-in or custom handshake](/websocket_server?id=onhandshake).

### recv()

```php
Swoole\Http\Response->recv(float $timeout = 0): Swoole\WebSocket\Frame|false|string
```

The timeout is in seconds. Zero keeps the socket read timeout. An empty message returns a `Frame` with empty `data`. A return value of `''` means EOF. A timeout or read failure returns `false`. A protocol error closes the connection. Check the return type before accessing frame properties.

Replace the logic after a successful `upgrade()` in the first example with this snippet. It uses the default control frame settings and echoes text or binary messages with the original opcode.

```php
while (($frame = $ws->recv(30.0)) instanceof Swoole\WebSocket\Frame) {
    if (!$ws->push($frame->data, $frame->opcode)) {
        $ws->close();
        return;
    }
}
if ($frame === false) {
    $ws->close();
}
```

### push()

```php
Swoole\Http\Response->push(Swoole\WebSocket\Frame|string $data, int $opcode = SWOOLE_WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): bool
```

Sends a string or [Frame](/websocket_server?id=swoolewebsocketframe). Returns `true` on success or `false` on failure. The `$flags` bitmask defaults to `SWOOLE_WEBSOCKET_FLAG_FIN`.

### ping()

```php
Swoole\Http\Response->ping(string $data = ''): bool
```

Sends a Ping with up to `125` bytes and returns whether it succeeded. Enable `open_websocket_pong_frame` before startup to inspect the reply in `recv()`.

### disconnect()

```php
Swoole\Http\Response->disconnect(int $code = SWOOLE_WEBSOCKET_CLOSE_NORMAL, string $reason = ""): bool
```

Sends a Close frame and closes the connection. The default code is `1000`. The UTF-8 reason can occupy up to `123` bytes. Returns whether sending succeeded. If packing fails, the method returns `false` and you can call `close()` to release the connection.

### close()

```php
Swoole\Http\Response->close(): bool
```

Closes the underlying connection without sending a Close frame. Prefer `disconnect()` to notify the peer. You can also build a Close frame explicitly after upgrading, then close the transport.

```php
$frame = new Swoole\WebSocket\CloseFrame();
$frame->code = 1000;
$frame->reason = 'bye';
$ws->push($frame);
$ws->close();
```
