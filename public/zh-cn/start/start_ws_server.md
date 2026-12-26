# WebSocket 服务器

将以下代码保存为 `websocketServer.php`。此服务监听 `127.0.0.1:9502`。连接建立后先发送欢迎消息，再为客户端发送的每条文本消息加上 `server: ` 前缀并回传。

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

## 运行程序

```shell
php websocketServer.php
```

保持服务运行。在另一个终端执行[协程客户端示例](/coroutine_client/http_client?id=upgrade)，或在允许连接本地 WebSocket 的浏览器页面中运行以下代码。依次收到 `hello, welcome` 和 `server: hello` 后关闭连接。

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

同一服务也可通过 [onRequest](/http_server?id=on) 处理普通 HTTP 请求，例如长轮询。更多示例见 [WebSocket\Server](/websocket_server)。
