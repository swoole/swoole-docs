# 线程安全队列 Queue

`Thread\Queue` 是线程共享的先进先出队列。用 `push()` 入队，用 `pop()` 取出队首元素。队列支持多个生产者和消费者，不支持随机访问或遍历。

单次操作由内部锁保护。需要唤醒正在等待的线程时，调用 `push()` 必须指定通知方式。可传递的类型见[线程数据传递](/thread/transfer)。

## 示例

保存为 PHP 文件运行。子线程用 `pop(-1)` 等待任务。主线程先发送 `0` 和 `1`，再发送结束标记 `false`。严格比较可以避免将任务 `0` 误判为结束。

```php
<?php
use Swoole\Thread;
use Swoole\Thread\Queue;

$args = Thread::getArguments();
if ($args !== null) {
    [$queue] = $args;
    while (($job = $queue->pop(-1)) !== false) {
        echo $job, PHP_EOL;
    }
    return;
}

$queue = new Queue();
$worker = new Thread(__FILE__, $queue);
foreach ([0, 1, false] as $job) {
    $queue->push($job, Queue::NOTIFY_ONE);
}
$worker->join();
```

## 常量

* `Queue::NOTIFY_ONE` 唤醒一个等待线程
* `Queue::NOTIFY_ALL` 唤醒所有等待线程。每个元素只会被取出一次，多个消费者退出时需要为每个消费者准备一个结束标记

## 方法列表

### __construct()

```php
Swoole\Thread\Queue->__construct()
```

创建线程间共享的先进先出队列。

### push()

```php
Swoole\Thread\Queue->push(mixed $value, int $notify_which = 0): void
```

将元素加入队尾。`$notify_which` 为 `0` 时不通知等待线程。使用 `Queue::NOTIFY_ONE` 唤醒一个线程，`Queue::NOTIFY_ALL` 唤醒所有等待线程。该方法没有返回值。

### pop()

```php
Swoole\Thread\Queue->pop(float $wait = 0): mixed
```

取出队首元素。队列为空时，`0` 立即返回 `null`，正数最多等待指定秒数，负数持续等待。正数等待超时返回 `null` 并设置 `SWOOLE_ERROR_NO_PAYLOAD`。队列可以存放 `null`，需要区分空队列和空值时，可用数组封装消息。

### count()

```php
Swoole\Thread\Queue->count(): int
```

返回队列的当前元素数量。

### clean()

```php
Swoole\Thread\Queue->clean(): void
```

清空队列。
