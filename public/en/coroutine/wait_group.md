# Coroutine\WaitGroup

Wait for a group of coroutines using an explicit task counter. This class is part of the bundled PHP library. To wait for references to be released, use [Barrier](/coroutine/barrier).

## Methods

```php
Swoole\Coroutine\WaitGroup->__construct(int $delta = 0)
Swoole\Coroutine\WaitGroup->add(int $delta = 1): void
Swoole\Coroutine\WaitGroup->done(): void
Swoole\Coroutine\WaitGroup->count(): int
Swoole\Coroutine\WaitGroup->wait(float $timeout = -1): bool
```

* Set the initial count in the constructor or call `add()` before starting each coroutine. `count()` returns the number of outstanding tasks
* Call `done()` once per task. Use `finally` to decrement the counter even on an early return or exception
* `wait()` returns `true` when the count reaches zero. `$timeout` is in seconds and defaults to `-1` for an indefinite wait. A timeout returns `false` and leaves tasks running
* Calling `add()` or starting a second `wait()` during a wait throws `BadMethodCallException`. A timeout leaves the count unchanged, so you can wait again for the same tasks. With a positive count, `wait(0)` waits indefinitely.
* A negative initial count or an `add()` that makes the count negative throws `InvalidArgumentException`. Calling `done()` when the count is zero throws `BadMethodCallException`.

## Usage example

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
