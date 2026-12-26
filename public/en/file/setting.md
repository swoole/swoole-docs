# File I/O settings

Call `swoole_async_set()` before the event loop starts, or pass the same options to `Server->set()` before starting a server. The example uses [io_uring](/coroutine/iouring) when available. Thread pool settings also work without it.

```php
<?php
$options = [
    'aio_core_worker_num' => 2,
    'aio_worker_num' => 8,
    'aio_max_wait_time' => 0.001,
    'aio_max_idle_time' => 1.0,
];
if (defined('SWOOLE_IOURING_DEFAULT')) {
    $options['iouring_entries'] = 1024;
    $options['iouring_workers'] = 16;
    $options['iouring_flag'] = SWOOLE_IOURING_DEFAULT;
}
swoole_async_set($options);
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_FILE]);
Swoole\Coroutine\run(function () {
    var_dump(file_get_contents(__FILE__) !== false);
});
```

### aio_core_worker_num

Number of core threads kept in the pool. If omitted, this defaults to the CPU count.

### aio_worker_num

Maximum pool size. Defaults to eight times the CPU count. Set this to at least `aio_core_worker_num`.

### aio_max_wait_time

The pool can add workers when a task waits longer than this in the queue. The default is `0.001` seconds, or one millisecond. This setting does not impose a timeout on file operations.

### aio_max_idle_time

Idle time before an extra worker can exit. Defaults to one second.

### iouring_entries

The io_uring submission queue depth. Omitting this option or passing a nonpositive value uses the default of `8192`. Positive values round up to a power of two with a minimum of `64`. For example, `65` requests `128` entries. An oversized queue can fail to initialize.

### iouring_workers

A positive value sets separate limits for bounded and unbounded kernel io-wq workers. For example, `16` passes `[16, 16]` to `io_uring_register_iowq_max_workers()`. Omitting the option or passing a nonpositive value leaves both limits to the kernel. This option is independent of `aio_worker_num`.

### iouring_flag

The default is `SWOOLE_IOURING_DEFAULT`. `SWOOLE_IOURING_SQPOLL` asks a kernel thread to poll the submission queue and can increase CPU use. Measure throughput and latency with your workload.
