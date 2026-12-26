# WebSocket server

Save this code as `websocketServer.php`. The server listens on `127.0.0.1:9502`. It sends a welcome message on connection, then echoes each text message with a `server: ` prefix.

```php
<?php
use Swoole\WebSocket\Frame;
use Swoole\WebSocket\Server;

$ws = new Server('127.0.0.1', 9502);
$ws->set(['worker_num' => 1]);
$ws->on('open', function (Server $server, Swoole\Http\Request $request) {
    $server->push($request->fd, "hello, welcome\n");
});
$ws->on('message', function (Server $server, Frame $frame) {
    echo "Message: {$frame->data}\n";
    $server->push($frame->fd, "server: {$frame->data}");
});
$ws->on('close', function (Server $server, int $fd) {
    echo "client-{$fd} is closed\n";
});
$ws->start();
```

## Running the server

```shell
php websocketServer.php
```

Leave the server running. Run the [coroutine client example](/coroutine_client/http_client?id=upgrade) in another terminal, or run the following code on a browser page that allows local WebSocket connections. The client receives `hello, welcome` and `server: hello` in order, then closes.

```javascript
const socket = new WebSocket('ws://127.0.0.1:9502/');
socket.onopen = () => socket.send('hello');
socket.onmessage = (event) => {
    console.log(event.data);
    if (event.data === 'server: hello') {
        socket.close();
    }
};
socket.onerror = (event) => console.error(event);
```

## Comet

The same server can handle regular HTTP requests, including long polling, through [onRequest](/http_server?id=on). See [WebSocket\Server](/websocket_server) for more examples.
