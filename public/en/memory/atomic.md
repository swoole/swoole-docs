# Atomic counters for processes and threads

Use an atomic counter to share an integer between processes or threads. Each increment, decrement or compare-and-set is a single atomic operation.

| Scope | Unsigned 32-bit | Signed 64-bit |
| --- | --- | --- |
| Processes | `Swoole\Atomic` | `Swoole\Atomic\Long` |
| Threads | `Swoole\Thread\Atomic` | `Swoole\Thread\Atomic\Long` |

All four counters support construction, arithmetic, reads, writes and compare-and-set. Only the 32-bit counters support [wait()](/memory/atomic?id=wait) and [wakeup()](/memory/atomic?id=wakeup).

Create process-shared counters before `Server->start()`. Their storage comes from the global shared memory pool, so avoid allocating one per request. To share a counter between threads, pass the [thread resource](/thread/transfer) as an argument.

## Complete example

Allocate the counter before starting the two child processes. Each increments it 1,000 times. The parent waits for both to exit and prints `2000`.

```php
<?php
use Swoole\Atomic;
use Swoole\Process;

$counter = new Atomic(0);
$workers = [];
for ($i = 0; $i < 2; $i++) {
    $worker = new Process(function () use ($counter) {
        for ($j = 0; $j < 1000; $j++) {
            $counter->add();
        }
    });
    $worker->start();
    $workers[] = $worker;
}
foreach ($workers as $worker) {
    Process::wait();
}
echo $counter->get(), PHP_EOL;
```  
## Methods
### __construct()

```php
Swoole\Atomic->__construct(int $value = 0)
```

The initial value defaults to `0`. `Atomic` converts input to an unsigned 32-bit integer in the range `0` to `4294967295`. Only the low 32 bits are retained. For negative or larger values on 64-bit PHP, use `Atomic\Long`.

### add()

```php
Swoole\Atomic->add(int $add_value = 1): int
```

Atomically increases the counter and returns the new value. The default increment is `1`.

### sub()

```php
Swoole\Atomic->sub(int $sub_value = 1): int
```

Atomically decreases the counter and returns the new value. The default decrement is `1`. This example compares the two counters on 64-bit PHP.

```php
<?php
$counter = new Swoole\Atomic();
var_dump($counter->sub()); // int(4294967295)
var_dump($counter->add()); // int(0)

$signed = new Swoole\Atomic\Long();
var_dump($signed->sub()); // int(-1)
```

### get()

```php
Swoole\Atomic->get(): int
```

Reads the current value. Another process or thread may update the counter immediately after the read.

### set()

```php
Swoole\Atomic->set(int $value): void
```

Stores a new value. Use `add()` or `sub()` for concurrent counting. Separate `get()` and `set()` calls can overwrite another update.

### cmpset()

```php
Swoole\Atomic->cmpset(int $cmp_value, int $new_value): bool
```

Atomically compares and updates the value. If it equals `$cmp_value`, stores `$new_value` and returns `true`. Otherwise the value stays unchanged and the method returns `false`. The 32-bit counter converts both arguments to unsigned 32-bit integers.

### wait()

```php
Swoole\Atomic->wait(float $timeout = 1.0): bool
Swoole\Thread\Atomic->wait(float $timeout = 1.0): bool
```

Use a separate atomic initialized to `0` for notifications. `wait()` waits for `1`, resets it to `0` on success and returns `true`. The timeout is in seconds and defaults to `1`. A zero or negative timeout waits indefinitely unless an error occurs.

On Linux, check `swoole_errno()` immediately after `false` to distinguish these cases.

| Condition | Error |
| --- | --- |
| The timeout expired | `ETIMEDOUT` |
| The value is greater than `1` and the call fails immediately | `EAGAIN` |

!> `wait()` blocks the calling thread, including all other coroutines on it. Use a [Channel](/coroutine/channel) between coroutines.

### wakeup()

```php
Swoole\Atomic->wakeup(int $count = 1): bool
Swoole\Thread\Atomic->wakeup(int $count = 1): bool
```

On Linux, `wakeup()` changes `0` to `1` and attempts to wake up to `$count` waiters, one by default. It returns `true` on success or `false` on failure. Even if nobody is waiting, the next `wait()` can succeed immediately. Repeated calls while the value is `1` do not accumulate notifications.

Only one waiter can consume a notification. Even with `$count` greater than `1`, other awakened waiters may return `false`. Use [Thread\Barrier](/thread/barrier) to wait for all threads to reach the same point.

Save this example as a single file. The main thread receives the notification even if the child calls `wakeup()` first.

```php
<?php
use Swoole\Thread;
use Swoole\Thread\Atomic;

$args = Thread::getArguments();
if ($args !== null) {
    $args[0]->wakeup();
    return;
}

$ready = new Atomic(0);
$worker = new Thread(__FILE__, $ready);
try {
    var_dump($ready->wait(2));
    var_dump($ready->get());
} finally {
    $worker->join();
}
```

On success the output is `bool(true)` followed by `int(0)`.
