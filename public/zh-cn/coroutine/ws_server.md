# WebSocket服务器

?> 完全协程化的WebSocket服务器实现，继承自[Coroutine\Http\Server](/coroutine/http_server)，底层提供了对`WebSocket`协议的支持，在此不再赘述，只说差异。

!> 此章节在v4.4.13后可用。

## 完整示例

```php
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\CloseFrame;
use Swoole\Coroutine\Http\Server;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Server('127.0.0.1', 9502, false);
    $server->handle('/websocket', function (Request $request, Response $ws) {
        $ws->upgrade();
        while (true) {
            $frame = $ws->recv();
            if ($frame === '') {
                $ws->close();
                break;
            } else if ($frame === false) {
                echo 'errorCode: ' . swoole_last_error() . "\n";
                $ws->close();
                break;
            } else {
                if ($frame->data == 'close' || get_class($frame) === CloseFrame::class) {
                    $ws->close();
                    break;
                }
                $ws->push("Hello {$frame->data}!");
                $ws->push("How are you, {$frame->data}?");
            }
        }
    });

    $server->handle('/', function (Request $request, Response $response) {
        $response->end(<<<HTML
    <h1>Swoole WebSocket Server</h1>
    <script>
var wsServer = 'ws://127.0.0.1:9502/websocket';
var websocket = new WebSocket(wsServer);
websocket.onopen = function (evt) {
    console.log("Connected to WebSocket server.");
    websocket.send('hello');
};

websocket.onclose = function (evt) {
    console.log("Disconnected");
};

websocket.onmessage = function (evt) {
    console.log('Retrieved data from server: ' + evt.data);
};

websocket.onerror = function (evt, e) {
    console.log('Error occured: ' + evt.data);
};
</script>
HTML
        );
    });

    $server->start();
});
```

### 群发示例

```php
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\CloseFrame;
use Swoole\Coroutine\Http\Server;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Server('127.0.0.1', 9502, false);
    $server->handle('/websocket', function (Request $request, Response $ws) {
        $ws->upgrade();
        global $wsObjects;
        $objectId = spl_object_id($ws);
        $wsObjects[$objectId] = $ws;
        while (true) {
            $frame = $ws->recv();
            if ($frame === '') {
                unset($wsObjects[$objectId]);
                $ws->close();
                break;
            } else if ($frame === false) {
                unset($wsObjects[$objectId]);
                echo 'errorCode: ' . swoole_last_error() . "\n";
                $ws->close();
                break;
            } else {
                if ($frame->data == 'close' || get_class($frame) === CloseFrame::class) {
                    unset($wsObjects[$objectId]);
                    $ws->close();
                    break;
                }
                foreach ($wsObjects as $obj) {
                    $obj->push("Server：{$frame->data}");
                }
            }
        }
    });
    $server->start();
});
```

## 处理流程

* `$ws->upgrade()`：向客户端发送`WebSocket`握手消息
* `while(true)`循环处理消息的接收和发送
* `$ws->recv()`接收`WebSocket`消息帧
* `$ws->push()`向对端发送数据帧
* `$ws->close()`关闭连接

!> `$ws`是一个`Swoole\Http\Response`对象，具体每个方法使用方法参考下文。

## 方法

### upgrade()

发送`WebSocket`握手成功信息。

!> 此方法不要用于[异步风格](/http_server)的服务器中

```php
Swoole\Http\Response->upgrade(): bool
```

### recv()

```php
Swoole\Http\Response->recv(float $timeout = 0): Swoole\WebSocket\Frame|false|string
```

在 `upgrade()` 成功后接收一帧。`$timeout` 单位为秒。收到消息返回 `Frame`，对端关闭时可能返回空字符串，读取失败返回 `false`。先检查返回类型再读取 `data`。

```php
while (($frame = $response->recv(30.0)) instanceof Swoole\WebSocket\Frame) {
    if (!$response->push($frame->data, $frame->opcode)) {
        break;
    }
}
$response->close();
```

### push()

```php
Swoole\Http\Response->push(Swoole\WebSocket\Frame|string $data, int $opcode = SWOOLE_WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): bool
```

握手成功后发送一帧。`$flags` 是位掩码，默认设置 `SWOOLE_WEBSOCKET_FLAG_FIN`。成功返回 `true`，失败返回 `false`。帧类型见 [WebSocket Server](/websocket_server?id=push)。

### ping()

```php
Swoole\Http\Response->ping(string $data = ''): bool
```

在完成握手后发送 Ping 控制帧。成功返回 `true`，连接已关闭或发送失败时返回 `false`。

### disconnect()

```php
Swoole\Http\Response->disconnect(int $code = SWOOLE_WEBSOCKET_CLOSE_NORMAL, string $reason = ""): bool
```

发送关闭帧并断开 WebSocket 连接。`$code` 默认为 `1000`，可用 `$reason` 说明原因。成功返回 `true`，失败返回 `false`。

### close()

关闭`WebSocket`连接。

!> 此方法不要用于[异步风格](/http_server)的服务器中，在v4.4.15以前版本会误报`Warning`忽略即可。

```php
Swoole\Http\Response->close(): bool
```

此方法会直接切断 `TCP` 连接，不会发送 `Close` 帧，这与 `WebSocket\Server::disconnect()` 方法不同。
可以在关闭连接前使用 `push()` 方法发送 `Close` 帧，主动通知客户端。

```php
$frame = new Swoole\WebSocket\CloseFrame;
$frame->reason = 'close';
$ws->push($frame);
$ws->close();
```
