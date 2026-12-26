# INI 配置

以下是 Swoole `6.3.3` 注册的配置。`PHP_INI_SYSTEM` 项请在 `php.ini` 或启动 PHP 时通过 `-d` 设置。`PHP_INI_ALL` 项允许 `ini_set()` 修改，但已经完成的初始化不会自动重做。建议在启动前配置。

| 配置 | 默认值 | 修改范围 | 说明 |
| --- | --- | --- | --- |
| `swoole.enable_library` | `On` | `PHP_INI_ALL` | 加载扩展内置的 PHP Library |
| `swoole.enable_fiber_mock` | `Off` | `PHP_INI_ALL` | 向 Zend 观察器报告协程切换，供调试和性能分析使用 |
| `swoole.enable_preemptive_scheduler` | `Off` | `PHP_INI_ALL` | 启用协程抢占式调度 |
| `swoole.display_errors` | `On` | `PHP_INI_ALL` | 显示 Swoole 错误信息 |
| `swoole.socket_buffer_size` | `8388608` | `PHP_INI_ALL` | 默认 Socket 缓冲区大小，单位为字节，参见[端口设置](/server/setting?id=socket_buffer_size) |
| `swoole.use_shortname` | `On` | `PHP_INI_SYSTEM` | 注册 `go()`、`defer()` 等短名称 |
| `swoole.blocking_detection` | `Off` | `PHP_INI_SYSTEM` | 检测协程内长时间没有发生调度的 PHP 内部函数调用 |
| `swoole.blocking_threshold` | `100000` | `PHP_INI_SYSTEM` | 阻塞检测阈值，单位为微秒，默认 `100` 毫秒 |
| `swoole.profile` | `Off` | `PHP_INI_SYSTEM` | 启用 [性能分析](/functions?id=swoole_tracer_prof_begin) 支持 |
| `swoole.leak_detection` | `Off` | `PHP_INI_SYSTEM` | 启用 [内存泄漏检测](/functions?id=swoole_tracer_leak_detect) 支持 |

!> `6.3.3` 没有注册 `swoole.unixsock_buffer_size` 和 `swoole.enable_coroutine`。前者请改用 `swoole.socket_buffer_size`。要控制服务器回调是否在协程中执行，请使用 [enable_coroutine](/server/setting?id=enable_coroutine)。

## 查看当前配置

在运行应用的 PHP 环境下执行以下脚本，或使用 `php --ri swoole`。

```php
<?php
foreach (ini_get_all('swoole', false) as $name => $value) {
    printf("%s = %s\n", $name, $value);
}
```
