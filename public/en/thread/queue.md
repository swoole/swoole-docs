# Thread-safe Queue

`Thread\Queue` is a shared first-in, first-out queue. Call `push()` to enqueue an item and `pop()` to remove the first item. It supports multiple producers and consumers without random access or iteration.

An internal lock protects each operation. Specify the notification mode in `push()` to wake waiting threads. See [thread data transfer](/thread/transfer) for supported types.

## Example

Run this as a PHP file. The worker waits for jobs with `pop(-1)`. The main thread sends `0` and `1` followed by the stop marker `false`. A strict comparison keeps job `0` distinct from the stop marker.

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

## Constants

* `Queue::NOTIFY_ONE` wakes one waiting thread
* `Queue::NOTIFY_ALL` wakes all waiting threads. Each item can be consumed only once. Send one stop marker per consumer

## Method List

### __construct()

```php
Swoole\Thread\Queue->__construct()
```

Create a first-in, first-out queue shared by threads.

### push()

```php
Swoole\Thread\Queue->push(mixed $value, int $notify_which = 0): void
```

Append an item. A `$notify_which` of `0` sends no notification. Use `Queue::NOTIFY_ONE` to wake one waiting thread or `Queue::NOTIFY_ALL` to wake all waiters. This method returns no value.

### pop()

```php
Swoole\Thread\Queue->pop(float $wait = 0): mixed
```

Remove the first item. On an empty queue, `0` returns `null` immediately, a positive value waits up to that many seconds, and a negative value waits indefinitely. A timed wait that expires returns `null` and sets `SWOOLE_ERROR_NO_PAYLOAD`. If `null` is a valid payload, wrap messages in arrays to distinguish them from an empty queue.

### count()

```php
Swoole\Thread\Queue->count(): int
```

Return the current number of queued items.

### clean()

```php
Swoole\Thread\Queue->clean(): void
```

Remove all queued items.
