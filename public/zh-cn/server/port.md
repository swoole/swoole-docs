# 多端口监听

同一个 [Server](/server/init) 可以同时处理 TCP、UDP 和 TLS 连接。调用 [listen()](/server/methods?id=listen) 添加端口，通过返回的 [Server\Port](/server/server_port) 设置协议和回调。各端口共享 Worker。

## 监听新端口

以下三个代码块按顺序放入同一个 PHP 文件。需要 OpenSSL 支持，将服务端证书和私钥保存为脚本同目录下的 `ssl.cert` 和 `ssl.key`。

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

端口 `9501` 的前 4 字节是大端序的正文长度，正文从偏移量 `4` 开始。`9503` 启用 TLS，按 `\r\n` 拆包。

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

`9500` 和 `9503` 使用主服务器的回显回调。`9501` 收到 `pack('N', 5) . 'hello'` 时返回 `hello`。`9502` 通过接收数据报的同一套接字回复发送方。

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

需要同时提供 HTTP 和原始 TCP 服务时，可以从 `Http\Server` 开始。调用 `listen()` 添加 TCP 端口后，在新端口上调用 `set([])`，再注册 `receive`。仅注册 `receive` 仍会继承主端口的 HTTP 协议。

### 示例

端口 `9998` 返回 HTTP 响应，`9999` 原样回显 TCP 数据。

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

## TCP、HTTP、WebSocket 多协议端口

下面两段配置可分别替换下方[连接遍历示例](/server/port?id=多端口下的连接遍历)中的 `$tcp->set([])`。第一种让 `9515` 也处理 WebSocket 消息，使用主端口的 `message` 回调，此时可移除 `$tcp->on('receive', ...)`。

```php
$tcp->set(['open_websocket_protocol' => true]);
```

第二种让新的 `9515` 端口使用原始 TCP，保留 `receive` 回调。

```php
$tcp->set(['open_http_protocol' => false]);
```

## 可选参数

* 启动时，未调用过 `Port::set()` 的附加端口会应用主服务器配置。首次传入空数组可跳过继承。后续 `set()` 合并选项，空数组不会清除已设置的协议
* `open_websocket_protocol` 或 `open_http2_protocol` 为 `true` 时会启用 HTTP 解析。只关闭 `open_http_protocol` 不能抵消仍然启用的这两项
* 每个端口可单独设置套接字、分包、心跳及 TLS 选项。参见 [Port::set()](/server/server_port?id=set)

## 可选回调

没有单独注册回调的事件在分发时回退到主端口。进程生命周期事件通过 `Server::on()` 注册。

| 协议 | 端口事件 |
| --- | --- |
| TCP | `Connect`, `Receive`, `Close`, `BufferFull`, `BufferEmpty` |
| UDP | `Packet` |
| HTTP | `Request` |
| WebSocket | `Open`, `Message`, `Handshake`, `BeforeHandshakeResponse`, `Disconnect` |

## 多端口下的连接遍历

先连接 `ws://127.0.0.1:9514/`，再向 TCP 端口 `9515` 发送数据。`$server->ports[0]->connections` 只遍历主端口，`$server->connections` 则遍历整个服务器。推送前用 [isEstablished()](/websocket_server?id=isestablished) 确认握手已完成。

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
