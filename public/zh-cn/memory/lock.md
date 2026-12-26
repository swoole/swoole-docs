# Lock

进程间共享的锁需要在创建子进程之前构造。在线程间传递 [Thread\Lock](/thread/transfer)，协程之间优先使用 [Coroutine\Lock](/memory/coroutine_lock)，避免阻塞整个线程。

### __construct()

```php
Swoole\Lock->__construct(int $type = SWOOLE_MUTEX)
Swoole\Thread\Lock->__construct(int $type = SWOOLE_MUTEX)
```

* `SWOOLE_MUTEX` 互斥锁，适用于互斥访问共享状态
* `SWOOLE_RWLOCK` 读写锁，允许多个读者或一个写者
* `SWOOLE_SPINLOCK` 自旋锁，仅适合极短的临界区

### lock()

```php
Swoole\Lock->lock(int $operation = LOCK_EX, float $timeout = -1): bool
Swoole\Thread\Lock->lock(int $operation = LOCK_EX, float $timeout = -1): bool
```

成功返回 `true`，失败返回 `false`。互斥锁和读写锁可指定正数超时，单位为秒。默认阻塞等待。`LOCK_NB` 表示只尝试一次。

| 操作 | 6.3 调用方式 |
| --- | --- |
| 独占写 | `$lock->lock(LOCK_EX)` |
| 尝试写 | `$lock->lock(LOCK_EX \| LOCK_NB)` |
| 共享读（读写锁） | `$lock->lock(LOCK_SH)` |
| 尝试读（读写锁） | `$lock->lock(LOCK_SH \| LOCK_NB)` |

### unlock()

```php
Swoole\Lock->unlock(): bool
Swoole\Thread\Lock->unlock(): bool
```

只释放已成功获得的锁。由持有者在 `finally` 中调用。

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
