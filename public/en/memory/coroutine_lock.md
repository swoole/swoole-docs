# Coroutine\Lock

Allow one coroutine at a time into a critical section. Other coroutines can run while a waiter is suspended. Available since `v6.0`.

### __construct()

```php
Swoole\Coroutine\Lock->__construct(bool $shared = false)
```

The default lock is local. To share it across processes, pass `true` and create it before starting child processes.

### lock()

```php
Swoole\Coroutine\Lock->lock(int $operation = LOCK_EX): bool
```

Returns `true` on success or `false` on failure. Use `lock(LOCK_EX | LOCK_NB)` for a single nonblocking attempt.

### unlock()

```php
Swoole\Coroutine\Lock->unlock(): bool
```

Release the lock in the owning coroutine. Use `finally` to ensure release on exit.

```php
<?php
Swoole\Coroutine\run(function () {
    $lock = new Swoole\Coroutine\Lock();
    $value = 0;
    Swoole\Coroutine\parallel(2, function () use ($lock, &$value) {
        if (!$lock->lock()) {
            throw new RuntimeException('lock failed');
        }
        try {
            $old = $value;
            Swoole\Coroutine::sleep(0.01);
            $value = $old + 1;
        } finally {
            $lock->unlock();
        }
    });
    echo $value, PHP_EOL;
});
```

This prints `2`. Keep real critical sections short. For a simple counter, see [Atomic](/memory/atomic).
