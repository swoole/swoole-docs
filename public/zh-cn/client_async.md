# Swoole\Async\Client

自 `v6.0` 起，`Async\Client` 提供基于事件回调的 TCP、UDP 和 Unix 域套接字客户端。它继承自 [Client](/client)，可使用父类的 `set()`、`send()`、`sendfile()` 等方法。接收数据时注册 `receive` 回调。

## 完整示例

先启动 [TCP 服务器](/start/start_tcp_server)。示例使用换行符分包，收到一条响应后关闭连接。`connect()` 限制建连时间，另用定时器限制等待响应的时间。

```php
<?php
use Swoole\Async\Client;
use Swoole\Event;
use Swoole\Timer;

$client = new Client(SWOOLE_SOCK_TCP);
$client->set(['open_eof_split' => true, 'package_eof' => "\n"]);
$timer = null;
$client->on('connect', function (Client $client) use (&$timer) {
    $timer = Timer::after(2000, function () use ($client, &$timer) {
        $timer = null;
        echo "response timeout\n";
        $client->close();
    });
    $request = "hello world\n";
    if ($client->send($request) !== strlen($request)) {
        $client->close();
    }
});
$client->on('receive', function (Client $client, string $data) {
    echo $data;
    $client->close();
});
$client->on('error', function (Client $client) {
    echo "Connection failed: {$client->errCode}\n";
});
$client->on('close', function (Client $client) use (&$timer) {
    if ($timer !== null) {
        Timer::clear($timer);
        $timer = null;
    }
    echo "closed\n";
});
if (!$client->connect('127.0.0.1', 9501, 1.0)) {
    echo "connect() returned false\n";
}
Event::wait();
```

## 方法

### __construct()

```php
Swoole\Async\Client->__construct(int $type)
```

仅传入套接字类型，如 `SWOOLE_SOCK_TCP` 或 `SWOOLE_SOCK_UDP`。无效类型抛出 `TypeError`。需要从连接开始使用 TLS 时可传 `SWOOLE_SOCK_TCP | SWOOLE_SSL`。

### on()

```php
Swoole\Async\Client->on(string $host, callable $callback): bool
```

签名中的 `$host` 是事件名。必须传入完整名称，不区分大小写。重复注册同一事件会替换旧回调。注册成功返回 `true`，未知事件名触发警告并返回 `false`。

| 套接字 | `connect()` 前必须注册 | 可选事件 |
| --- | --- | --- |
| 流式（TCP、TCP6、Unix 流） | `connect`、`receive`、`error`、`close` | `bufferFull`、`bufferEmpty` |
| 数据报（UDP、UDP6、Unix 数据报） | `receive` | `connect`、`error`、`close` |

!> 已注册部分回调但缺少必需事件时，`connect()` 会触发致命错误。UDP 需要事件循环接收响应时也要注册 `connect`，底层在这个分支加入读事件。

### connect()

```php
Swoole\Async\Client->connect(string $host, int $port = 0, float $timeout = 0.5, int $sock_flag = 0): bool
```

流式套接字返回 `true` 表示连接已发起，成功后在 `connect` 回调中发送数据。`$timeout` 以秒为单位，默认 `0.5`。请检查立即返回的 `false`，并注册 `error` 处理连接错误。某些路径可能在返回前就已调用 `error`，清理逻辑应避免重复执行。

普通 UDP 不执行握手。`connect` 回调可能在方法返回前执行。第四个参数传 `1` 可关联指定对端。以下示例配合 [UDP 服务器](/start/start_udp_server) 运行，输出 `Server: ping`。

```php
<?php
use Swoole\Async\Client;
use Swoole\Event;
use Swoole\Timer;

$client = new Client(SWOOLE_SOCK_UDP);
$client->on('connect', function (Client $client) {
    if ($client->send('ping') === false) {
        $client->close();
    }
});
$client->on('receive', function (Client $client, string $data) {
    echo $data, PHP_EOL;
    $client->close();
});
$timer = Timer::after(2000, function () use ($client) {
    if ($client->isConnected()) {
        echo "response timeout\n";
        $client->close();
    }
});
$client->on('close', function (Client $client) use ($timer) {
    if (Timer::exists($timer)) {
        Timer::clear($timer);
    }
});
if (!$client->connect('127.0.0.1', 9502, 1.0, 1)) {
    Timer::clear($timer);
    echo "connect() returned false\n";
}
Event::wait();
```

### close()

```php
Swoole\Async\Client->close(bool $force = false): bool
```

关闭连接或取消正在进行的连接，成功返回 `true`。没有连接时触发警告并返回 `false`。`$force` 保留父类签名，异步连接不进入同步客户端的持久连接池。释放后 `sock` 重置为 `-1`。

### isConnected()

```php
Swoole\Async\Client->isConnected(): bool
```

返回本地连接状态。UDP 返回 `true` 不能说明对端在线。

### sleep()

```php
Swoole\Async\Client->sleep(): bool
```

暂停监听读事件，保留待处理的写事件。成功返回 `true`，失败返回 `false`。别名为 `pause()`。

### pause()

```php
Swoole\Async\Client->pause(): bool
```

与 `sleep()` 等价。暂停后可从定时器或其他回调中恢复读取。

### wakeup()

```php
Swoole\Async\Client->wakeup(): bool
```

恢复监听读事件，成功返回 `true`，失败返回 `false`。别名为 `resume()`。

### resume()

```php
Swoole\Async\Client->resume(): bool
```

与 `wakeup()` 等价。下面的片段替换本页 TCP 示例中的 `connect` 回调，保留其他回调。暂停读取期间仍可发送，50 毫秒后恢复读取。

```php
$client->on('connect', function (Swoole\Async\Client $client) use (&$timer) {
    $timer = Swoole\Timer::after(2000, function () use ($client, &$timer) {
        $timer = null;
        $client->close();
    });
    if (!$client->pause() || $client->send("hello world\n") === false) {
        $client->close();
        return;
    }
    Swoole\Timer::after(50, function () use ($client) {
        if ($client->isConnected() && !$client->resume()) {
            $client->close();
        }
    });
});
```

### enableSSL()

```php
Swoole\Async\Client->enableSSL(?callable $onSslReady = null): bool
```

在已建立的明文 TCP 连接上发起 TLS 握手，服务端也必须切换到 TLS。成功发起返回 `true`，请在 `$onSslReady` 回调中发送加密数据。握手完成后执行该回调，不会再次调用 `connect` 回调。

尽管签名允许省略参数，异步客户端必须提供有效回调。省略时抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。已提供回调但尚未连接时发出警告并返回 `false`。同步客户端的调用方式见 [Client::enableSSL()](/client?id=enablessl)。

## 回调事件

### connect

参数为客户端对象。流式连接建立后触发。使用代理或在构造时启用 TLS 时，等待相应握手完成。

### error

参数为客户端对象。连接失败时读取 `$client->errCode`。底层会释放本次连接，在回调内再次调用 `close()` 返回 `false`。

### receive

参数为客户端对象和数据字符串。TCP 原始读取可能只收到一条消息的一部分，或同时收到多条消息。需要按包回调时请设置[协议解析](/client?id=协议解析)。UDP 的空数据报可以传入空字符串。

### close

参数为客户端对象。连接关闭时用于清理定时器等资源。回调返回后底层释放套接字。

### bufferFull

流式客户端发送后，待发送字节数达到 `buffer_high_watermark` 时触发，参数为客户端对象。未指定高水位或设置为 `0` 时，注册此事件后默认采用套接字缓冲区大小的 `80%`。连接建立后仍可注册。回调中应暂停生产新数据。

### bufferEmpty

触发过 `bufferFull` 后，发送队列降至 `buffer_low_watermark` 或更低时触发，参数为客户端对象。低水位默认 `0`。建议同时注册两个事件并将低水位设得比高水位小。在 `bufferEmpty` 中恢复发送。

以下片段替换本页 TCP 示例中的 `connect` 回调。配套服务应接受连接后先暂停读取，再持续读到连接关闭。示例最多尝试发送 256 个 16 KiB 数据块。达到高水位时停止写入，回落到低水位时输出 `drained` 并结束演示。若系统缓冲区能容纳全部数据，可能不会触发高水位。

```php
$client->set([
    'socket_buffer_size' => 262144,
    'buffer_high_watermark' => 131072,
    'buffer_low_watermark' => 32768,
]);
$paused = false;
$client->on('bufferFull', function (Swoole\Async\Client $client) use (&$paused) {
    $paused = true;
    echo "paused\n";
});
$client->on('bufferEmpty', function (Swoole\Async\Client $client) {
    echo "drained\n";
    $client->close();
});
$client->on('connect', function (Swoole\Async\Client $client) use (&$paused, &$timer) {
    $timer = Swoole\Timer::after(3000, function () use ($client, &$timer) {
        $timer = null;
        $client->close();
    });
    $chunk = str_repeat('A', 16384);
    for ($i = 0; $i < 256 && !$paused; $i++) {
        if ($client->send($chunk) !== strlen($chunk)) {
            break;
        }
    }
    if (!$paused) {
        $client->close();
    }
});
```
