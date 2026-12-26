# Listening on multiple ports

One [Server](/server/init) can handle TCP, UDP and TLS connections. Add a listener with [listen()](/server/methods?id=listen) and configure its protocol and callbacks on the returned [Server\Port](/server/server_port). All listeners share the workers.

## Listen on New Ports

Put the next three blocks in one PHP file in order. Use a build with OpenSSL and save the server certificate and private key as `ssl.cert` and `ssl.key` beside the script.

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9500, SWOOLE_BASE);
$server->set(['worker_num' => 1]);
$tcp = $server->listen('127.0.0.1', 9501, SWOOLE_SOCK_TCP);
$udp = $server->listen('127.0.0.1', 9502, SWOOLE_SOCK_UDP);
$tls = $server->listen('127.0.0.1', 9503, SWOOLE_SOCK_TCP | SWOOLE_SSL);
if (!$tcp || !$udp || !$tls) {
    throw new RuntimeException('listen failed');
}
```

## Set network protocol

Port `9501` reads the first four bytes as a big-endian body length. The body starts at offset `4`. Port `9503` uses TLS and splits packets at `\r\n`.

```php
$tcp->set([
    'open_length_check' => true,
    'package_length_type' => 'N',
    'package_length_offset' => 0,
    'package_body_offset' => 4,
    'package_max_length' => 800000,
]);
$tls->set([
    'open_eof_split' => true,
    'package_eof' => "\r\n",
    'ssl_cert_file' => __DIR__ . '/ssl.cert',
    'ssl_key_file' => __DIR__ . '/ssl.key',
]);
```

## Setting Callback Functions

Ports `9500` and `9503` use the main echo callback. Port `9501` replies to `pack('N', 5) . 'hello'` with `hello`. Port `9502` replies through the socket that received the datagram.

```php
$server->on('receive', function (Server $server, int $fd, int $reactorId, string $data) {
    $server->send($fd, $data);
});
$tcp->on('receive', function (Server $server, int $fd, int $reactorId, string $packet) {
    $server->send($fd, substr($packet, 4));
});
$udp->on('packet', function (Server $server, string $data, array $peer) {
    $server->sendto($peer['address'], $peer['port'], $data, $peer['server_socket']);
});
$server->start();
```

## HTTP/WebSocket

To serve HTTP and raw TCP together, start with `Http\Server`. Add the TCP listener with `listen()`, call `set([])` on that new port, then register `receive`. Registering `receive` alone leaves HTTP inheritance in place.

### Example

Port `9998` responds to HTTP requests and `9999` echoes raw TCP data.

```php
<?php
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\Http\Server;

$server = new Server('127.0.0.1', 9998, SWOOLE_BASE);
$server->set(['worker_num' => 1]);
$server->on('request', function (Request $request, Response $response) {
    $response->end("Hello Swoole\n");
});
$tcp = $server->listen('127.0.0.1', 9999, SWOOLE_SOCK_TCP);
if ($tcp === false) {
    throw new RuntimeException('listen failed');
}
$tcp->set([]);
$tcp->on('receive', function (Server $server, int $fd, int $reactorId, string $data) {
    $server->send($fd, $data);
});
$server->start();
```

## TCP, HTTP and WebSocket listeners

Each of these snippets can replace `$tcp->set([])` in the [connection traversal example](/server/port?id=connection-traversal-under-multiple-ports). The first makes `9515` serve WebSocket messages using the main `message` callback. You can remove `$tcp->on('receive', ...)` in that case.

```php
$tcp->set(['open_websocket_protocol' => true]);
```

The second keeps the new listener on `9515` in raw TCP mode. Keep the `receive` callback.

```php
$tcp->set(['open_http_protocol' => false]);
```

## Optional Parameters

* At startup, an additional port that has never called `Port::set()` receives the server settings. An initial empty array skips inheritance. Later calls merge options, so an empty array does not clear an existing protocol
* Enabling `open_websocket_protocol` or `open_http2_protocol` also enables HTTP parsing. Turning off `open_http_protocol` alone cannot override either enabled protocol
* Configure sockets, framing, idle limits and TLS per port. See [Port::set()](/server/server_port?id=set)

## Optional Callback

Events without a local handler fall back to the primary port at dispatch. Register process lifecycle events with `Server::on()`.

| Protocol | Port events |
| --- | --- |
| TCP | `Connect`, `Receive`, `Close`, `BufferFull`, `BufferEmpty` |
| UDP | `Packet` |
| HTTP | `Request` |
| WebSocket | `Open`, `Message`, `Handshake`, `BeforeHandshakeResponse`, `Disconnect` |

## Connection traversal under multiple ports

Connect to `ws://127.0.0.1:9514/` first, then send data to TCP port `9515`. Use `$server->ports[0]->connections` for the primary port only and `$server->connections` for the whole server. Check [isEstablished()](/websocket_server?id=isestablished) before pushing.

```php
<?php
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$server = new Server('127.0.0.1', 9514, SWOOLE_BASE);
$server->set(['worker_num' => 1]);
$tcp = $server->listen('127.0.0.1', 9515, SWOOLE_SOCK_TCP);
if ($tcp === false) {
    throw new RuntimeException('listen failed');
}
$tcp->set([]);
$server->on('message', function (Server $server, Frame $frame) {
    $server->push($frame->fd, 'message received');
});
$tcp->on('receive', function (Server $server, int $fd, int $reactorId, string $data) {
    foreach ($server->ports[0]->connections as $id) {
        if ($server->isEstablished($id)) {
            $server->push($id, $data, WEBSOCKET_OPCODE_BINARY);
        }
    }
    $server->send($fd, 'receive: ' . $data);
});
$server->start();
```
