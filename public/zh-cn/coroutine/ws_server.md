# 协程 WebSocket 服务器

自 `v4.4.13` 起，[Coroutine\Http\Server](/coroutine/http_server) 可以在请求处理函数中使用 `Http\Response` 升级连接，并在当前协程中循环收发消息。事件回调方式见 [WebSocket\Server](/websocket_server)。

## 完整示例

启动后访问 `http://127.0.0.1:9502/`。页面连接到 `/websocket`，发送 `hello`，显示两条回复。发送文本 `close` 时服务器主动发送关闭帧。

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

### 群发示例

停止上一个服务，另开两个客户端连接 `ws://127.0.0.1:9502/websocket`。任一客户端发送文本后，两个客户端都会收到回复。这里用闭包共享当前服务器的连接，每个处理函数在 `finally` 中移除自己的连接。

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

## 处理流程

在 `start()` 前用 `set()` 配置帧处理方式。运行中的接收循环使用启动时的设置，在请求回调中更改配置不会重设当前循环。以下选项默认均为 `false`。

| 选项 | 默认行为 | 开启后 |
| --- | --- | --- |
| `open_websocket_ping_frame` | 自动回复相同负载的 Pong，继续接收 | `recv()` 返回 Ping，由应用回复 |
| `open_websocket_pong_frame` | 跳过 Pong | `recv()` 返回 Pong |
| `open_websocket_close_frame` | 回复 Close 并关闭连接，`recv()` 返回 `''` | `recv()` 返回 `CloseFrame`，应用负责结束连接 |
| `websocket_compression` | 不协商压缩 | 支持 zlib 时可协商消息压缩 |

## 方法

### upgrade()

```php
Swoole\Http\Response->upgrade(): bool
```

在协程 HTTP 请求处理函数中执行握手。成功返回 `true`，失败返回 `false`，失败后应结束处理。异步风格服务器使用[内置握手或自定义握手](/websocket_server?id=onhandshake)。

### recv()

```php
Swoole\Http\Response->recv(float $timeout = 0): Swoole\WebSocket\Frame|false|string
```

超时以秒为单位，`0` 沿用套接字的读超时。收到空消息时返回 `data` 为 `''` 的 `Frame`。返回值本身为 `''` 表示流结束，`false` 表示超时或读取失败。协议错误会关闭连接。先检查返回类型，再访问帧属性。

下面的片段可替换完整示例中 `upgrade()` 成功后的收发逻辑。使用默认控制帧配置，按原来的文本或二进制类型回显。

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

发送字符串或 [Frame](/websocket_server?id=swoolewebsocketframe)，成功返回 `true`，失败返回 `false`。`$flags` 为位掩码，默认 `SWOOLE_WEBSOCKET_FLAG_FIN`。

### ping()

```php
Swoole\Http\Response->ping(string $data = ''): bool
```

发送最多 `125` 字节的 Ping。返回是否发送成功。要在 `recv()` 中检查回复，请在启动前启用 `open_websocket_pong_frame`。

### disconnect()

```php
Swoole\Http\Response->disconnect(int $code = SWOOLE_WEBSOCKET_CLOSE_NORMAL, string $reason = ""): bool
```

发送关闭帧并关闭连接。状态码默认 `1000`，UTF-8 原因最多 `123` 字节。返回是否发送成功。打包失败时返回 `false`，可调用 `close()` 释放连接。

### close()

```php
Swoole\Http\Response->close(): bool
```

直接关闭底层连接，不发送关闭帧。需要通知对端时优先使用 `disconnect()`。也可以在握手成功后显式构造关闭帧，再关闭底层连接。

```php
$frame = new Swoole\WebSocket\CloseFrame();
$frame->code = 1000;
$frame->reason = 'bye';
$ws->push($frame);
$ws->close();
```
