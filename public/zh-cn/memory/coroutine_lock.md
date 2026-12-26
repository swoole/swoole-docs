# Coroutine\Lock

同一时间只允许一个协程进入临界区。等待锁时，其他协程可以继续运行。`v6.0` 起可用。

### __construct()

```php
Swoole\Coroutine\Lock->__construct(bool $shared = false)
```

默认创建本地锁。需要在进程之间共享时，将 `$shared` 设为 `true`，并在创建子进程之前创建锁。

### lock()

```php
Swoole\Coroutine\Lock->lock(int $operation = LOCK_EX): bool
```

成功返回 `true`，失败返回 `false`。只想尝试一次时使用 `lock(LOCK_EX | LOCK_NB)`。

### unlock()

```php
Swoole\Coroutine\Lock->unlock(): bool
```

由持有锁的协程释放。用 `finally` 确保退出时解锁。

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

示例输出 `2`。实际应用中应尽量缩短持锁时间。仅需要计数时，请参考 [Atomic](/memory/atomic)。
