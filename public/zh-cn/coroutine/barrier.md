# Coroutine\Barrier

等待其他协程释放对同一对象的引用。无需逐个调用 `done()`。需要明确判断等待是否超时时，可改用 [WaitGroup](/coroutine/wait_group)。

## 方法

```php
Swoole\Coroutine\Barrier::make(): Swoole\Coroutine\Barrier
Swoole\Coroutine\Barrier::wait(Swoole\Coroutine\Barrier &$barrier, float $timeout = -1): void
```

`$timeout` 必须是有限数，传入 `INF` 或 `NAN` 会抛出 `InvalidArgumentException`。对已经在等待的屏障再次调用 `wait()` 会抛出异常。

* `make()` 创建屏障。子协程通过 `use ($barrier)` 按值捕获同一个对象
* `wait()` 按引用接收变量，并将其设为 `null`。最后一个引用释放时恢复等待协程，避免在其他变量或容器中保留额外引用
* `$timeout` 单位为秒，正数设置等待上限，非正数不设置定时器。超时不会取消子协程，`wait()` 没有返回值。每一轮都需创建新屏障

## 使用示例

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\Barrier;

Coroutine\run(function () {
    $barrier = Barrier::make();
    Coroutine::create(function () use ($barrier) {
        Coroutine::sleep(0.01);
        echo "child\n";
    });
    Barrier::wait($barrier);
    echo "parent\n";
});
```
