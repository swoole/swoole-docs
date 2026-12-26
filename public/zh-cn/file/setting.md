# 文件 I/O 配置

在事件循环启动前调用 `swoole_async_set()`，或在服务器启动前通过 `Server->set()` 传入同一组配置。示例使用 [io_uring](/coroutine/iouring)，未编译该功能时仍可配置线程池。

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

线程池的常驻线程数。省略时使用 CPU 核数。

### aio_worker_num

线程池的最大线程数，默认值为 CPU 核数的 `8` 倍。设置上限时应至少为 `aio_core_worker_num`。

### aio_max_wait_time

任务在队列中等待超过此时间时，线程池可以增加线程。单位为秒，默认值为 `0.001`，即 `1` 毫秒。该参数不设置文件操作的超时时间。

### aio_max_idle_time

非核心线程的空闲回收时间，默认值为 `1` 秒。

### iouring_entries

io_uring 队列深度。默认值为 `8192`。指定正数时，Swoole 从 `64` 开始向上取整到足以容纳该值的最小二次幂。设置过大可能导致队列初始化失败。

### iouring_workers

为正数时，使用 `io_uring_register_iowq_max_workers()` 设置内核的两类工作线程上限。省略或传入 `0` 时不调用该接口，由内核管理。

### iouring_flag

默认使用 `SWOOLE_IOURING_DEFAULT`。`SWOOLE_IOURING_SQPOLL` 请求内核线程轮询提交队列，会额外占用 CPU。请结合实际负载测试吞吐量和延迟。
