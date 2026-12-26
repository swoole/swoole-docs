# Coroutine\WaitGroup

等待一组协程完成。由内置 PHP 库实现。可用计数器明确指定要等待的任务数。需要按对象生命周期等待时，可使用 [Barrier](/coroutine/barrier)。

## 方法

```php
Swoole\Coroutine\WaitGroup->__construct(int $delta = 0)
Swoole\Coroutine\WaitGroup->add(int $delta = 1): void
Swoole\Coroutine\WaitGroup->done(): void
Swoole\Coroutine\WaitGroup->count(): int
Swoole\Coroutine\WaitGroup->wait(float $timeout = -1): bool
```

* 用构造参数设置初始计数，或在启动协程前用 `add()` 增加计数。`count()` 返回尚未完成的任务数
* 每个任务完成后调用一次 `done()`。使用 `finally` 确保提前返回或抛出异常时也会减少计数
* `wait()` 在计数归零时返回 `true`。`$timeout` 单位为秒，默认为 `-1`，表示持续等待。超时返回 `false`，已启动的任务继续运行
* 等待期间调用 `add()` 或再次调用 `wait()` 会抛出 `BadMethodCallException`。超时不减少计数，仍可继续等待同一批任务。`wait(0)` 在计数大于零时会一直等待。
* 构造参数为负数或 `add()` 导致计数为负时抛出 `InvalidArgumentException`。计数为零时再调用 `done()` 则抛出 `BadMethodCallException`。

## 使用示例

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\WaitGroup;

Coroutine\run(function () {
    $group = new WaitGroup();
    $results = [];
    foreach ([1, 2, 3] as $id) {
        $group->add();
        $cid = Coroutine::create(function () use ($group, $id, &$results) {
            try {
                Coroutine::sleep(0.01);
                $results[$id] = $id * $id;
            } finally {
                $group->done();
            }
        });
        if ($cid === false) {
            $group->done();
        }
    }
    if ($group->wait(1.0)) {
        ksort($results);
        echo json_encode(array_values($results)), PHP_EOL;
    }
});
```
