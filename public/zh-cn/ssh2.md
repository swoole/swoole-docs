# SSH2

使用 `--with-swoole-ssh2` 编译，需要 `libssh2 >= 1.9.0`。这些函数位于全局命名空间。在协程内使用 SSH2 会话。

## 检查可用功能

```php
<?php
foreach (['ssh2_set_timeout', 'ssh2_keepalive_send', 'ssh2_hostkey', 'ssh2_send_signal'] as $name) {
    printf("%s: %s\n", $name, function_exists($name) ? 'yes' : 'no');
}
```

## 会话超时与保活

`v6.3.0` 新增以下接口。`$session` 是 `ssh2_connect()` 返回的会话资源。

```php
function ssh2_set_timeout($session, int $seconds, int $microseconds = 0): void
function ssh2_keepalive_config($session, bool $want_reply, int $interval): void
function ssh2_keepalive_send($session): int|false
function ssh2_hostkey($session): array|false
```

* `ssh2_set_timeout()` 设置会话操作超时。微秒部分向上取整到毫秒，两个时间参数均为 `0` 时关闭超时
* `ssh2_keepalive_config()` 设置空闲秒数和是否要求回复。`$interval` 为 `0` 时关闭保活
* 定期调用 `ssh2_keepalive_send()`，到期才发送。返回距离下次调用的秒数，失败返回 `false`
* `ssh2_hostkey()` 成功返回含原始主机密钥 `key` 和类型 `type` 的数组，失败返回 `false`

## 兼容性

`ssh2_exec()` 的 `$pty` 参数改用终端名称，如 `'xterm'`，无需伪终端时传 `null`。`ssh2_send_signal($channel, 'INT')` 的信号名省略 `SIG` 前缀，返回布尔值。此函数依赖 `libssh2_channel_signal_ex`，通常需要 `libssh2 >= 1.11.0`，请先检查函数是否存在。

## 读取主机密钥 :id=hostkey-example

该示例只进行 SSH 握手，读取主机密钥的类型和长度。请将 `SSH_TEST_PORT` 设为本地 SSH 测试服务的端口。读取密钥不代表验证了主机身份。

```php
<?php
Swoole\Coroutine\run(function () {
    $port = (int) getenv('SSH_TEST_PORT');
    if ($port < 1 || $port > 65535) {
        throw new InvalidArgumentException('Set SSH_TEST_PORT first');
    }
    $session = ssh2_connect('127.0.0.1', $port);
    if ($session === false) {
        throw new RuntimeException('SSH handshake failed');
    }
    $hostKey = ssh2_hostkey($session);
    if ($hostKey === false) {
        throw new RuntimeException('Host key unavailable');
    }
    var_dump($hostKey['type'], strlen($hostKey['key']));
});
```
