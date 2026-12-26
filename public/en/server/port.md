# Listening on multiple ports

A single [Server](/server/init) can handle TCP, UDP and TLS connections. Add a listener with [listen()](/server/methods?id=listen) and configure the protocol and callbacks on the returned [Server\Port](/server/server_port).

## Listen on New Ports

This example uses four local ports. Put the three code blocks in one PHP file in order. Save the certificate as `ssl.cert` and its private key as `ssl.key` next to the script.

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

On port `9501` the first four bytes contain the body length in big-endian order. The body starts at offset `4`. Port `9503` uses TLS and splits packets at line endings.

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

Ports `9500` and `9503` use the main server's echo callback. Port `9501` replies with `hello` when sent `pack('N', 5) . 'hello'`. Port `9502` replies to the sender through the socket that received the datagram.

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

## Http/WebSocket

`Swoole\Http\Server` and `Swoole\WebSocket\Server` cannot create HTTP or WebSocket servers by calling the `listen` method of a `Swoole\Server` instance because they are implemented using subclass inheritance.

If the main function of the server is `RPC`, but you also want to provide a simple web management interface, you can first create an `HTTP/WebSocket` server in such a scenario, and then call the `listen` method to listen on the native TCP port.
### Example

```php
<?php
$http_server = new Swoole\Http\Server('127.0.0.1', 9998);
$http_server->set(['daemonize' => false]);
$http_server->on('request', function ($request, $response) {
    $response->header("Content-Type", "text/html; charset=utf-8");
    $response->end("<h1>Hello Swoole. #" . rand(1000, 9999) . "</h1>");
});

// Listen to an additional TCP port, provide TCP service externally, and set a callback for the TCP server
$tcp_server = $http_server->listen('127.0.0.1', 9999, SWOOLE_SOCK_TCP);
// The newly listened port 9999 will inherit the settings of the main server by default, also using the HTTP protocol.
// Need to call the set method to override the settings of the main server
$tcp_server->set([]);
$tcp_server->on('receive', function ($server, $fd, $threadId, $data) {
    echo $data;
});

$http_server->start();
```

With this code, you can set up a server that provides HTTP services externally and also provides TCP services externally. More specific and elegant code combinations can be implemented by yourself.
## Setting up TCP, HTTP, and WebSocket protocols on multiple ports

```php
$port1 = $server->listen("127.0.0.1", 9501, SWOOLE_SOCK_TCP);
$port1->set([
    'open_websocket_protocol' => true, // Enable WebSocket protocol support for this port
]);
```

```php
$port1 = $server->listen("127.0.0.1", 9501, SWOOLE_SOCK_TCP);
$port1->set([
    'open_http_protocol' => false, // Disable HTTP protocol functionality for this port
]);
```

Similarly, there are parameters such as `open_http_protocol`, `open_http2_protocol`, `open_mqtt_protocol`, etc.
## Optional Parameters

* If the listening port `port` does not call the `set` method to set protocol processing options, it will inherit the relevant configuration of the main server.
* If the main server is an `HTTP/WebSocket` server and no protocol parameters are set, the listening port will still be set to `HTTP` or `WebSocket` protocol, and the [onReceive](/server/events?id=onreceive) callback set for the port will not be executed.
* If the main server is an `HTTP/WebSocket` server and the listening port calls `set` to set configuration parameters, the protocol settings of the main server will be cleared. The listening port will become a `TCP` protocol. If you still want the listening port to use the `HTTP/WebSocket` protocol, you need to add `open_http_protocol => true` and `open_websocket_protocol => true` in the configuration.

**Parameters that can be set through `set` for `port` include:**

* Socket parameters such as `backlog`, `open_tcp_keepalive`, `open_tcp_nodelay`, `tcp_defer_accept`, etc.
* Protocol-related settings such as `open_length_check`, `open_eof_check`, `package_length_type`, etc.
* SSL certificate-related settings such as `ssl_cert_file`, `ssl_key_file`, etc.

For more details, please refer to the [configuration section](/server/setting).
## Optional Callback

Events without a port-specific handler use the main server's callback. All ports share the server's workers.

| Protocol | Events |
| --- | --- |
| TCP | `Connect`, `Receive`, `Close`, `BufferFull`, `BufferEmpty` |
| UDP | `Packet` |
| HTTP | `Request` |
| WebSocket | `Open`, `Message`, `Handshake`, `BeforeHandshakeResponse`, `Disconnect` |

See [Server events](/server/events) and [WebSocket server](/websocket_server).

## Connection traversal under multiple ports

```php
<?php
$server = new Swoole\WebSocket\Server("127.0.0.1", 9514, SWOOLE_BASE);

$tcp = $server->listen("127.0.0.1", 9515, SWOOLE_SOCK_TCP);
$tcp->set([]);

$server->on("open", function ($serv, $req) {
    echo "new WebSocket Client, fd={$req->fd}\n";
});

$server->on("message", function ($serv, $frame) {
    echo "receive from {$frame->fd}:{$frame->data},opcode:{$frame->opcode},fin:{$frame->finish}\n";
    $serv->push($frame->fd, "this is server OnMessage");
});

$tcp->on('receive', function ($server, $fd, $reactor_id, $data) {
    // Traverse connections only on port 9514, as we are using $server, not $tcp
    $websocket = $server->ports[0];
    foreach ($websocket->connections as $_fd) {
        var_dump($_fd);
        if ($server->exist($_fd)) {
            $server->push($_fd, "this is server onReceive");
        }
    }
    $server->send($fd, 'receive: ' . $data);
});

$server->start();
```
