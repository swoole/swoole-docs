# Thread Synchronization Barrier

`Thread\Barrier` lets a group of threads wait at the same point. All participants can continue once the last one arrives.

## Example

Save this code as a PHP file. The main thread and both workers call `wait()`, so the count is `3`. After the barrier opens, the main thread still calls `join()` to wait for the workers to exit.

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

## Methods

### __construct()

```php
Swoole\Thread\Barrier->__construct(int $count)
```

`$count` specifies how many threads must call `wait()` in each round. Include the main thread if it also waits. A value below `2` throws `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`. Calling the constructor again on the same instance throws `Error`.

### wait()

```php
Swoole\Thread\Barrier->wait(): void
```

Blocks the calling thread until `$count` threads reach the barrier in this round. The same barrier can be reused. `wait()` has no timeout. If a participant exits early, the other threads may wait indefinitely.

When threads update a shared array in rounds, call `wait()` after writing so every write finishes before reads begin. Call it again after reading to prevent the next round from overwriting values that other threads are still reading.
