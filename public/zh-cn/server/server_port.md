# Swoole\Server\Port

通过 [Server::listen()](/server/methods?id=listen) 或 `$server->ports` 取得监听端口对象，不能直接 `new`。主端口通常为 `$server->ports[0]`。完整示例见[多端口监听](/server/port)。

## 属性

### $host

```php
Swoole\Server\Port->host
```

监听地址或 Unix 域套接字路径。

### $port

```php
Swoole\Server\Port->port
```

实际监听端口号。使用端口 `0` 时可从这里读取系统分配的端口。

### $type

```php
Swoole\Server\Port->type
```

基础套接字类型，如 `SWOOLE_SOCK_TCP`、`SWOOLE_SOCK_TCP6`、`SWOOLE_SOCK_UDP`、`SWOOLE_SOCK_UDP6`、`SWOOLE_SOCK_UNIX_STREAM` 或 `SWOOLE_SOCK_UNIX_DGRAM`。TLS 状态单独查看 `$ssl`。

### $sock

```php
Swoole\Server\Port->sock
```

监听套接字的文件描述符，不能当作客户端连接 ID 使用。

### $ssl

```php
Swoole\Server\Port->ssl
```

布尔值，表示此监听端口是否开启 SSL/TLS。

### $setting

```php
Swoole\Server\Port->setting
```

保存已合并的配置数组，尚未配置的附加端口可为 `null`。这里保存传入值，底层应用时可能限制取值范围。

### $connections

```php
Swoole\Server\Port->connections
```

`Swoole\Connection\Iterator` 对象，只遍历本端口的连接。见[多端口下的连接遍历](/server/port?id=多端口下的连接遍历)。

## 方法

### set()

```php
Swoole\Server\Port->set(array $settings): bool
```

在 [start()](/server/methods?id=start) 前设置端口选项，成功返回 `true`。多次调用会合并设置，同名键以后一次为准。无效的协议或证书配置可能抛出 `Swoole\Exception`。

| 选项 | 6.3.3 的处理方式 |
| --- | --- |
| `backlog`、`heartbeat_idle_time` | 限制在 `0–65535`。前者是队列长度，后者以秒为单位 |
| `max_idle_time` | 以秒为单位，传入值最小按 `0.001` 处理 |
| `buffer_high_watermark`、`buffer_low_watermark` | 发送缓冲区高低水位，以字节为单位 |
| `socket_buffer_size` | 非正值按 `INT_MAX` 处理 |

自 `v6.3.1` 起，启动后调用抛出 `Swoole\Exception`（`SWOOLE_ERROR_INVALID_PARAMS`），原配置不变。线程模式的 Worker 可注册本线程的 `package_length_func`。此分支返回 `false`，不改动共享端口配置。其他选项见 [Server 配置](/server/setting)。

### on()

```php
Swoole\Server\Port->on(string $event_name, callable $callback): bool
```

事件名不区分大小写，重复注册同一事件会替换原回调。成功返回 `true`。未知事件或在普通进程模式下启动后注册，触发警告并返回 `false`。

### getCallback()

```php
Swoole\Server\Port->getCallback(string $event_name): \Closure|null
```

只查询本端口注册的回调。即使分发事件时会使用主端口回调，查询仍可能返回 `null`。未知事件也返回 `null`。签名声明为 `Closure|null`，6.3.3 实际返回注册时传入的可调用值，函数名可能返回字符串。

### getSocket()

```php
Swoole\Server\Port->getSocket(): \Socket|false
```

需要 PHP 的 `sockets` 扩展及 `--enable-sockets` 编译选项。成功返回监听套接字对应的 PHP `\Socket` 对象，失败返回 `false`。

下例在启动前核对监听端口、回调和配置，四项检查都输出 `bool(true)`。

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 0, SWOOLE_BASE);
$port = $server->listen('127.0.0.1', 0, SWOOLE_SOCK_TCP);
if ($port === false) {
    throw new RuntimeException('listen failed');
}
$echo = function (Server $server, int $fd, int $reactorId, string $data) {
    $server->send($fd, $data);
};
$server->on('receive', $echo);
var_dump($port->getCallback('receive') === null);
$port->on('receive', $echo);
var_dump($port->getCallback('Receive') === $echo);
$port->set(['backlog' => 128]);
$port->set(['open_tcp_nodelay' => true]);
var_dump($port->setting['backlog'] === 128);
$socket = $port->getSocket();
var_dump($socket !== false && socket_getsockname($socket, $host, $number)
    && $number === $port->port);
```
