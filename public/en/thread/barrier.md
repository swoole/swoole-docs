# Thread Synchronization Barrier

`Thread\Barrier` is a mechanism for thread synchronization. It allows multiple threads to synchronize at a specific point, ensuring that all threads have completed their tasks before reaching a critical point (barrier). Only when all participating threads reach this barrier can they continue executing subsequent code.

For example, let's create `4` threads that we want to start executing their tasks together after all are ready. This is like the starting pistol in a race, where all runners start at the same time after the signal is given. This can be achieved using `Thread\Barrier`.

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
Constructor

```php
Swoole\Thread\Barrier->__construct(int $count)
```

  * **Parameters**
      * `int $count`
          * Function: The number of threads, which must be greater than `1`.
          * Default value: None.
          * Other values: None.
  
The number of threads executing the `wait` operation must match the set count; otherwise, all threads will block.

### wait()

Block and wait for other threads; once all threads are in a `wait` state, they will be awakened simultaneously and continue executing downstream.

```php
Swoole\Thread\Barrier->wait(): void
```
