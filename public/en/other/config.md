# INI settings

These are the directives registered by Swoole `6.3.3`. Set `PHP_INI_SYSTEM` entries in `php.ini` or with `php -d` at startup. `PHP_INI_ALL` allows changes with `ini_set()`, but a change does not repeat completed initialization. Configure these options before startup when possible.

| Directive | Default | Mode | Description |
| --- | --- | --- | --- |
| `swoole.enable_library` | `On` | `PHP_INI_ALL` | Load the bundled PHP library |
| `swoole.enable_fiber_mock` | `Off` | `PHP_INI_ALL` | Report coroutine switches to Zend observers for debugging and profiling |
| `swoole.enable_preemptive_scheduler` | `Off` | `PHP_INI_ALL` | Enable preemptive coroutine scheduling |
| `swoole.display_errors` | `On` | `PHP_INI_ALL` | Display Swoole errors |
| `swoole.socket_buffer_size` | `8388608` | `PHP_INI_ALL` | Default socket buffer size in bytes. See [port settings](/server/setting?id=socket_buffer_size) |
| `swoole.use_shortname` | `On` | `PHP_INI_SYSTEM` | Register short names such as `go()` and `defer()` |
| `swoole.blocking_detection` | `Off` | `PHP_INI_SYSTEM` | Detect long internal PHP function calls without a coroutine switch |
| `swoole.blocking_threshold` | `100000` | `PHP_INI_SYSTEM` | Blocking threshold in microseconds, equivalent to `100` ms by default |
| `swoole.profile` | `Off` | `PHP_INI_SYSTEM` | Enable [profiling](/functions?id=swoole_tracer_prof_begin) support |
| `swoole.leak_detection` | `Off` | `PHP_INI_SYSTEM` | Enable [memory leak detection](/functions?id=swoole_tracer_leak_detect) support |

!> `6.3.3` registers neither `swoole.unixsock_buffer_size` nor `swoole.enable_coroutine`. Use `swoole.socket_buffer_size` for the buffer size. Use [enable_coroutine](/server/setting?id=enable_coroutine) to control whether server callbacks run in coroutines.

## Inspect the current configuration

Run this script in the application's PHP environment, or use `php --ri swoole`.

```php
<?php
foreach (ini_get_all('swoole', false) as $name => $value) {
    printf("%s = %s\n", $name, $value);
}
```
