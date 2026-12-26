# 多端口监听

同一台 [Server](/server/init) 可以同时处理 TCP、UDP 和 TLS 连接。调用 [listen()](/server/methods?id=listen) 添加监听端口，通过返回的 [Server\Port](/server/server_port) 设置该端口的协议和回调。

## 监听新端口

以下示例使用四个本机端口。将三个代码块按顺序放入同一个 PHP 文件，证书和私钥分别保存为同目录下的 `ssl.cert` 和 `ssl.key`。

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

## 设置网络协议

端口 `9501` 的前四个字节是大端序的正文长度，正文从偏移量 `4` 开始。端口 `9503` 使用 TLS 并按行拆包。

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

## 设置回调函数

端口 `9500` 和 `9503` 使用主服务器的回显回调。端口 `9501` 收到 `pack('N', 5) . 'hello'` 时返回 `hello`。端口 `9502` 通过接收数据报的同一套接字回复发送方。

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

`Swoole\Http\Server`和`Swoole\WebSocket\Server`因为是使用继承子类实现的，无法通过调用`Swoole\Server`实例的`listen`来方法创建HTTP或者WebSocket服务器。

如服务器的主要功能为`RPC`，但希望提供一个简单的Web管理界面。在这样的场景中，可以先创建`HTTP/WebSocket`服务器，然后再进行`listen`监听原生TCP的端口。

### 示例

```php
<?php
$http_server = new Swoole\Http\Server('127.0.0.1', 9998);
$http_server->set(['daemonize' => false]);
$http_server->on('request', function ($request, $response) {
    $response->header("Content-Type", "text/html; charset=utf-8");
    $response->end("<h1>Hello Swoole. #" . rand(1000, 9999) . "</h1>");
});

//多监听一个TCP端口，对外开启TCP服务，并设置TCP服务器的回调
$tcp_server = $http_server->listen('127.0.0.1', 9999, SWOOLE_SOCK_TCP);
//默认新监听的端口 9999 会继承主服务器的设置，也是 HTTP 协议
//需要调用 set 方法覆盖主服务器的设置
$tcp_server->set([]);
$tcp_server->on('receive', function ($server, $fd, $threadId, $data) {
    echo $data;
});

$http_server->start();
```

通过这样的代码，就可以建立一个对外提供HTTP服务，又同时对外提供TCP服务的Server，更加具体的优雅代码组合则由你自己来实现。

## TCP、HTTP、WebSocket多协议端口复合设置

```php
$port1 = $server->listen("127.0.0.1", 9501, SWOOLE_SOCK_TCP);
$port1->set([
    'open_websocket_protocol' => true, // 设置使得这个端口支持WebSocket协议
]);
```

```php
$port1 = $server->listen("127.0.0.1", 9501, SWOOLE_SOCK_TCP);
$port1->set([
    'open_http_protocol' => false, // 设置这个端口关闭HTTP协议功能
]);
```

同理还有：`open_http_protocol`、`open_http2_protocol`、`open_mqtt_protocol` 等参数

## 可选参数

* 监听端口`port`未调用`set`方法，设置协议处理选项的监听端口，将会继承主服务器的相关配置
* 主服务器为`HTTP/WebSocket`服务器，如果未设置协议参数，监听的端口仍然会设置为`HTTP`或`WebSocket`协议，并且不会执行为端口设置的[onReceive](/server/events?id=onreceive)回调
* 主服务器为`HTTP/WebSocket`服务器，监听端口调用`set`设置配置参数，会清除主服务器的协议设定。监听端口将变为`TCP`协议。监听的端口如果希望仍然使用`HTTP/WebSocket`协议，需要在配置中增加`open_http_protocol => true` 和 `open_websocket_protocol => true`

**`port`可以通过`set`设置的参数有：**

* socket参数：如`backlog`、`open_tcp_keepalive`、`open_tcp_nodelay`、`tcp_defer_accept`等
* 协议相关：如`open_length_check`、`open_eof_check`、`package_length_type`等
* SSL证书相关：如`ssl_cert_file`、`ssl_key_file`等

具体可参考[配置章节](/server/setting)

## 可选回调

未在端口上单独注册的事件使用主服务器的回调。各端口共享服务器的 Worker。

| 协议 | 可注册的事件 |
| --- | --- |
| TCP | `Connect`, `Receive`, `Close`, `BufferFull`, `BufferEmpty` |
| UDP | `Packet` |
| HTTP | `Request` |
| WebSocket | `Open`, `Message`, `Handshake`, `BeforeHandshakeResponse`, `Disconnect` |

参见 [Server 事件](/server/events) 和 [WebSocket 服务器](/websocket_server)。

## 多端口下的连接遍历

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
    //仅遍历 9514 端口的连接，因为是用的$server，不是$tcp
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
