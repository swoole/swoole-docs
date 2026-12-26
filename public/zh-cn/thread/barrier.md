# 线程同步屏障 Barrier

`Thread\Barrier` 让多个线程在同一个位置等待。最后一个参与者到达后，所有线程都可以继续执行。

## 示例

将以下代码保存为 PHP 文件。主线程和两个子线程都调用 `wait()`，因此计数为 `3`。屏障解除后，主线程还需用 `join()` 等待两个子线程退出。

```php
<?php
use Swoole\Thread;
use Swoole\Thread\Barrier;

$args = Thread::getArguments();
if ($args !== null) {
    [$barrier] = $args;
    $barrier->wait();
    return;
}

$barrier = new Barrier(3);
$workers = [new Thread(__FILE__, $barrier), new Thread(__FILE__, $barrier)];
$barrier->wait();
foreach ($workers as $worker) {
    $worker->join();
}
echo "done\n";
```

## 方法

### __construct()

```php
Swoole\Thread\Barrier->__construct(int $count)
```

`$count` 是每轮需要调用 `wait()` 的线程数。主线程也调用 `wait()` 时要将它计入。小于 `2` 时抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。对同一实例重复调用构造方法会抛出 `Error`。

### wait()

```php
Swoole\Thread\Barrier->wait(): void
```

阻塞当前线程，直到本轮到达的线程数达到 `$count`。同一个屏障可以重复使用。`wait()` 没有超时参数。如果某个线程提前退出，其余线程可能一直等待。

多个线程分轮更新共享数组时，可在写入后调用一次 `wait()`，等所有线程写完再读。读取完成后再调用一次，避免下一轮写入覆盖其他线程仍在读取的数据。
