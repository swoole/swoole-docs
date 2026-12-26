# Coroutine\Barrier

Wait for other coroutines to release references to a shared object. No explicit `done()` call is required. Use [WaitGroup](/coroutine/wait_group) if you need a boolean timeout result.

## Methods

```php
Swoole\Coroutine\Barrier::make(): Swoole\Coroutine\Barrier
Swoole\Coroutine\Barrier::wait(Swoole\Coroutine\Barrier &$barrier, float $timeout = -1): void
```

`$timeout` must be finite. Passing `INF` or `NAN` throws `InvalidArgumentException`. A second `wait()` on a barrier already being waited on throws an exception.

* `make()` creates a barrier. Capture the same object by value with `use ($barrier)` in each child coroutine
* `wait()` takes a variable by reference and sets it to `null`. Releasing the last reference resumes the waiter. Avoid keeping additional references in variables or containers
* A positive `$timeout` limits the wait in seconds. Nonpositive values set no timer. A timeout leaves the children running. `wait()` returns no value. Create a fresh barrier for each round

## Usage example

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
