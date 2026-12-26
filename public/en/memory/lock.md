# Lock

Construct a process lock before starting child processes. For threads pass a [Thread\Lock](/thread/transfer). Between coroutines use [Coroutine\Lock](/memory/coroutine_lock) to avoid blocking the whole thread.

### __construct()

```php
Swoole\Lock->__construct(int $type = SWOOLE_MUTEX)
Swoole\Thread\Lock->__construct(int $type = SWOOLE_MUTEX)
```

* `SWOOLE_MUTEX` provides exclusive access
* `SWOOLE_RWLOCK` allows multiple readers or one writer
* `SWOOLE_SPINLOCK` spins while waiting. Keep critical sections very short

### lock()

```php
Swoole\Lock->lock(int $operation = LOCK_EX, float $timeout = -1): bool
Swoole\Thread\Lock->lock(int $operation = LOCK_EX, float $timeout = -1): bool
```

Returns `true` on success and `false` on failure. Mutexes and read-write locks accept a positive timeout in seconds. The default waits indefinitely. `LOCK_NB` makes a single attempt.

| Operation | 6.3 call |
| --- | --- |
| Exclusive write | `$lock->lock(LOCK_EX)` |
| Try to write | `$lock->lock(LOCK_EX \| LOCK_NB)` |
| Shared read on an RW lock | `$lock->lock(LOCK_SH)` |
| Try to read on an RW lock | `$lock->lock(LOCK_SH \| LOCK_NB)` |

### unlock()

```php
Swoole\Lock->unlock(): bool
Swoole\Thread\Lock->unlock(): bool
```

Only release a lock that you acquired successfully. Call `unlock()` from the owner in `finally`.

```php
<?php
$lock = new Swoole\Lock(SWOOLE_RWLOCK);
if ($lock->lock(LOCK_SH | LOCK_NB)) {
    try {
        echo "reading\n";
    } finally {
        $lock->unlock();
    }
}
```
