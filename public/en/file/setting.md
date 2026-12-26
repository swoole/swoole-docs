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
Swoole\Coroutine\run(function () {
    var_dump(Swoole\Coroutine\System::readFile(__FILE__) !== false);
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

The io_uring queue depth defaults to `8192`. Swoole rounds positive values up to a power of two with a minimum of `64`. Excessively large values can prevent queue initialization.

### iouring_workers

A positive value sets the limits for both kernel worker categories through `io_uring_register_iowq_max_workers()`. Omitting it or passing `0` leaves the limits to the kernel.

### iouring_flag

The default is `SWOOLE_IOURING_DEFAULT`. `SWOOLE_IOURING_SQPOLL` asks a kernel thread to poll the submission queue and can increase CPU use. Measure throughput and latency with your workload.
