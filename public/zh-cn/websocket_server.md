# Swoole\WebSocket\Server

`WebSocket\Server` 继承自 [Http\Server](/http_server)，通过事件回调处理握手和消息。需要在请求处理函数中循环读取时，参见[协程 WebSocket 服务器](/coroutine/ws_server)。

启动脚本，用浏览器或[协程 HTTP 客户端](/coroutine_client/http_client?id=upgrade) 连接 `ws://127.0.0.1:9501/`。服务器原样回显文本和二进制消息。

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

## 事件

注册 `message` 处理消息。内置握手成功后可在 `open` 回调中推送。普通 HTTP 请求由 [onRequest](/websocket_server?id=onrequest) 处理。

### onBeforeHandshakeResponse

```php
onBeforeHandshakeResponse(Swoole\WebSocket\Server $server, Swoole\Http\Request $request, Swoole\Http\Response $response);
```

自 `v5.0.0` 起，内置握手发送响应前调用此函数，可添加响应头或 Cookie。此时 `exist()` 可以返回 `true`，但 `isEstablished()` 仍为 `false`。下面的服务器支持 [chat 子协议](/websocket_server?id=websocket_subprotocol)，握手完成后发送 `ready`，然后回显文本。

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

注册此回调后，应用负责发送握手响应。自定义握手不会触发 `beforeHandshakeResponse` 或 `open`。只需添加响应头时使用[内置握手](/websocket_server?id=onbeforehandshakeresponse)。

保留上例的 `message` 回调，将 `beforeHandshakeResponse` 和 `open` 两个回调替换为以下片段。只接受 `/chat`，不协商子协议。发出 `101` 响应后再检查连接状态。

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

内置握手成功后触发。使用 `$request->fd` 标识连接，此时可调用 [push()](/websocket_server?id=push)。

### onMessage

```php
onMessage(Swoole\WebSocket\Server $server, Swoole\WebSocket\Frame $frame)
```

收到消息时触发。`$frame` 是 [Frame](/websocket_server?id=swoolewebsocketframe) 对象。文本消息使用 UTF-8，二进制消息可以包含任意字节。默认由底层处理 Ping、Pong 和 Close，详见[选项](/websocket_server?id=选项)。

### onRequest

普通 HTTP 请求不会触发 `message`。未注册 `request` 时，普通请求默认收到 HTTP `400`。以下两个本地示例任选一个运行。先连接 `ws://127.0.0.1:9501/`，再请求 `http://127.0.0.1:9501/?message=hello`。HTTP 响应返回推送成功数，缺少消息时返回 `400`。

#### 面向过程风格代码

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

#### 面向对象风格代码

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

自 `v4.7.0` 起可用。以下说明针对默认的回调参数形式。启用 `event_object` 时第二个参数为 `Server\Event`，包含 `fd` 和 `reactor_id`。

在 WebSocket 端口上，底层记录关闭事件时若连接处于 `ACTIVE` 状态，调用 `close`。其他状态优先调用已注册的 `disconnect`，没有注册则回退到 `close`。例如普通 HTTP 连接关闭，或 `disconnect()` 主动将连接置为 `CLOSING` 后关闭，都可能触发 `disconnect`。结束一次 HTTP 响应不等于关闭连接。

## 方法

### push

```php
Swoole\WebSocket\Server->push(int $fd, Swoole\WebSocket\Frame|string $data, int $opcode = WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): bool
```

向握手完成的连接发送一帧，成功返回 `true`，失败返回 `false`。`send()` 写入原始 TCP 字节，不添加 WebSocket 帧头。

* 字符串使用 `$opcode` 和 `$flags`。默认发送完整文本帧。二进制数据使用 `WEBSOCKET_OPCODE_BINARY`
* 传入 `Frame` 时使用对象自身的操作码、数据和标志。服务器发送时清除掩码位

以下情况会触发警告并返回 `false`。表中列出在 6.3.3 中返回后立即调用 `swoole_last_error()` 的结果。

| 情况 | 错误码 |
| --- | --- |
| 在 `beforeHandshakeResponse` 中提前推送 | `SWOOLE_ERROR_WEBSOCKET_UNCONNECTED` |
| 打包失败，例如操作码为 `-1` | `SWOOLE_ERROR_WEBSOCKET_PACK_FAILED` |
| 连接 ID 不存在，警告覆盖了先前的错误码 | `SWOOLE_ERROR_PHP_FATAL_ERROR`（`503`，此处为警告） |

将下列回调替换到首个示例中，可以通过帧对象回显文本和二进制消息。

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

发送 Ping 控制帧。负载最多 `125` 字节。超长时触发警告，`swoole_last_error()` 为 `SWOOLE_ERROR_WEBSOCKET_PACK_FAILED`。成功返回 `true`，失败返回 `false`。需要检查回复时启用 [open_websocket_pong_frame](/websocket_server?id=open_websocket_pong_frame)。

### exist

```php
Swoole\WebSocket\Server->exist(int $fd): bool
```

只判断底层连接是否存在。普通 HTTP 连接和握手中的连接也可能返回 `true`。推送前使用 [isEstablished()](/websocket_server?id=isestablished)。

### pack

```php
Swoole\WebSocket\Server::pack(Swoole\WebSocket\Frame|string $data, int $opcode = WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): string
Swoole\WebSocket\Frame::pack(Swoole\WebSocket\Frame|string $data, int $opcode = WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): string
```

将数据编码为二进制帧，不执行网络发送。操作码超出范围或控制帧负载过长时触发警告并返回 `''`。手动构造客户端帧时可用 `SWOOLE_WEBSOCKET_FLAG_FIN | SWOOLE_WEBSOCKET_FLAG_MASK`。

### unpack

```php
Swoole\WebSocket\Server::unpack(string $data): Swoole\WebSocket\Frame|false
Swoole\WebSocket\Frame::unpack(string $data): Swoole\WebSocket\Frame|false
```

解析完整帧。成功返回 `Frame`，关闭帧返回 `CloseFrame`。输入不足或解析失败时返回 `false` 并设置 `SWOOLE_ERROR_PROTOCOL_ERROR`。解包不会改写带掩码的输入字符串。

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

自 `v4.0.3` 起可用。发送关闭帧并关闭连接，成功返回 `true`，失败返回 `false`。默认状态码为 `1000`。关闭帧总负载上限是 `125` 字节，状态码占 `2` 字节，UTF-8 原因最多 `123` 字节。超长时触发警告并返回 `false`。

应用应自行选择有效状态码。正常结束用 `1000`，私有用途使用 `4000–4999`。不要发送 `1005`、`1006` 或 `1015` 等保留值。6.3.3 的打包逻辑不负责校验全部状态码。

### isEstablished

```php
Swoole\WebSocket\Server->isEstablished(int $fd): bool
```

握手完成、处于活动状态且没有待处理关闭请求时返回 `true`，否则返回 `false`。检查后连接仍可能断开，请检查 `push()` 的返回值。

## WebSocket 帧对象

### Swoole\WebSocket\Frame

```php
Swoole\WebSocket\Frame->__toString(): string
```

读取消息内容用 `$frame->data`。`(string) $frame` 与 `Frame::pack($frame)` 一样，返回含帧头的二进制字符串。

| 属性 | 新建对象的默认值 | 说明 |
| --- | --- | --- |
| `fd` | `0` | 收到消息时标识连接。发送目标由 `push()` 的第一个参数指定 |
| `data` | `''` | 消息内容 |
| `opcode` | `WEBSOCKET_OPCODE_TEXT` | 帧类型 |
| `flags` | `SWOOLE_WEBSOCKET_FLAG_FIN` | 帧标志的按位组合 |
| `finish` | `null` | 兼容旧代码。非 `null` 时，打包时用它设置或清除 `FIN` |

### Swoole\WebSocket\CloseFrame

`CloseFrame` 继承自 `Frame`。默认 `opcode` 为 `WEBSOCKET_OPCODE_CLOSE`，`code` 为 `1000`，`reason` 为 `''`。通过 `code` 和 `reason` 读写关闭状态码和原因。

## 常量

### 数据帧类型

| 常量 | 值 | 说明 |
| --- | --- | --- |
| `WEBSOCKET_OPCODE_CONTINUATION` | 0 | 延续分片消息 |
| `WEBSOCKET_OPCODE_TEXT` | 1 | UTF-8 文本 |
| `WEBSOCKET_OPCODE_BINARY` | 2 | 二进制数据 |
| `WEBSOCKET_OPCODE_CLOSE` | 8 | 关闭 |
| `WEBSOCKET_OPCODE_PING` | 9 | Ping |
| `WEBSOCKET_OPCODE_PONG` | 10 | Pong |

### 帧标志

| 常量 | 值 | 说明 |
| --- | --- | --- |
| `SWOOLE_WEBSOCKET_FLAG_FIN` | 1 | 消息的最后一帧 |
| `SWOOLE_WEBSOCKET_FLAG_COMPRESS` | 2 | 请求压缩，需先协商压缩扩展 |
| `SWOOLE_WEBSOCKET_FLAG_RSV1` | 4 | 保留位 1 |
| `SWOOLE_WEBSOCKET_FLAG_RSV2` | 8 | 保留位 2 |
| `SWOOLE_WEBSOCKET_FLAG_RSV3` | 16 | 保留位 3 |
| `SWOOLE_WEBSOCKET_FLAG_MASK` | 32 | 打包时添加掩码 |

### 连接状态

| 常量 | 值 | 说明 |
| --- | --- | --- |
| `WEBSOCKET_STATUS_CONNECTION` | 1 | 等待握手 |
| `WEBSOCKET_STATUS_HANDSHAKE` | 2 | 正在握手 |
| `WEBSOCKET_STATUS_ACTIVE` | 3 | 已完成握手 |
| `WEBSOCKET_STATUS_FRAME` | 3 | `WEBSOCKET_STATUS_ACTIVE` 的别名 |
| `WEBSOCKET_STATUS_CLOSING` | 4 | 正在关闭 |
| `WEBSOCKET_STATUS_HANDSHAKE_FAILED` | 5 | 握手失败 |

### WebSocket关闭帧状态码

| 常量 | 值 | 说明 |
| --- | --- | --- |
| `WEBSOCKET_CLOSE_NORMAL` | 1000 | 正常关闭 |
| `WEBSOCKET_CLOSE_GOING_AWAY` | 1001 | 端点离开 |
| `WEBSOCKET_CLOSE_PROTOCOL_ERROR` | 1002 | 协议错误 |
| `WEBSOCKET_CLOSE_DATA_ERROR` | 1003 | 不支持的数据类型 |
| `WEBSOCKET_CLOSE_STATUS_ERROR` | 1005 | 未收到状态码，保留值 |
| `WEBSOCKET_CLOSE_ABNORMAL` | 1006 | 异常关闭，保留值 |
| `WEBSOCKET_CLOSE_MESSAGE_ERROR` | 1007 | 消息内容无效 |
| `WEBSOCKET_CLOSE_POLICY_ERROR` | 1008 | 违反策略 |
| `WEBSOCKET_CLOSE_MESSAGE_TOO_BIG` | 1009 | 消息过大 |
| `WEBSOCKET_CLOSE_EXTENSION_MISSING` | 1010 | 客户端要求的扩展未协商成功 |
| `WEBSOCKET_CLOSE_SERVER_ERROR` | 1011 | 服务器内部错误 |
| `WEBSOCKET_CLOSE_CLOSE_SERVICE_RESTART` | 1012 | 服务重启 |
| `WEBSOCKET_CLOSE_TRY_AGAIN_LATER` | 1013 | 稍后重试 |
| `WEBSOCKET_CLOSE_BAD_GATEWAY` | 1014 | 网关错误 |
| `WEBSOCKET_CLOSE_TLS` | 1015 | TLS 握手失败，保留值 |

## 选项

在 `start()` 前调用 [set()](/server/methods?id=set)。以下各示例单独运行。

### websocket_subprotocol

内置握手只在客户端的 `Sec-WebSocket-Protocol` 列表包含指定的子协议时才返回该协议。客户端未提供或没有匹配项时，响应省略该头，握手仍可成功。

```php
$server->set(['websocket_subprotocol' => 'chat']);
```

### open_websocket_close_frame

默认 `false`。设为 `true` 时，`message` 回调会收到对端发来的 `CloseFrame`。本端调用 `disconnect()` 不会将发出的关闭帧传给自己的 `message` 回调。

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

自 `v4.5.4` 起可用。默认 `false`，服务器自动回复 Pong。启用后由 `message` 接收 Ping，应用必须用相同的负载回复 Pong。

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

自 `v4.5.4` 起可用。默认 `false`，Pong 不会传给 `message`。本例在握手后发送 Ping，对端按协议回复时输出 `Pong probe`。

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

自 `v4.4.12` 起可用，默认 `false`，需要 zlib 支持。启用后，内置握手可协商 `permessage-deflate`。在 6.3.3 中，协商成功后以单帧发送的非空文本和二进制消息会自动压缩，无需手动传入 `SWOOLE_WEBSOCKET_FLAG_COMPRESS`。未协商时不要强制设置此标志。

打包时，Ping、Pong 和 Close 总是设置 `FIN` 并关闭压缩。延续帧及未设置 `FIN` 的数据帧也不会被压缩。

## 其他

### WebSocket帧压缩 （RFC-7692） :id=frame-compression

先启动服务器。它会回显解压后的文本，是否压缩回复取决于每条连接的协商结果。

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

再运行客户端。收到相同的消息时输出 `bool(true)`。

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

### 发送Ping帧

可定期发送 Ping 检查连接。先启动以下服务，服务器默认自动回复 Pong。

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

再运行客户端。启用 `open_websocket_pong_frame` 才能通过 `recv()` 读取 Pong。成功时输出 `bool(true)`。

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

更多用例见 [WebSocket 测试](https://github.com/swoole/swoole-src/tree/v6.3.3/tests/swoole_websocket_server)。
