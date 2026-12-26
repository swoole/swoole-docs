# Thread Pool

A thread pool can maintain the operation of multiple worker threads, automatically creating, restarting, and closing child threads.


## Methods


### __construct()

Constructor.

```php
Swoole\Thread\Pool->__construct(string $runnableClass, int $threadNum);
```

* **Parameters** 
  * `string $runnableClass`: The class that the worker threads run.
  * `int $threadNum`: Specifies the number of worker threads.



### withArguments()

Set the arguments for the worker threads, which can be obtained in the `run($args)` method.

```php
Swoole\Thread\Pool->withArguments(mixed ...$arguments): static;
```



### withAutoloader()

Load the `autoload` file

```php
Swoole\Thread\Pool->withAutoloader(string $autoloader): static;
```
* **Parameters** 
  * `string $autoloader`: The path to the `PHP` `autoload` file.


> If `Composer` is used, the underlying system can automatically deduce and load `vendor/autoload.php` in the worker processes without manual specification.


### withClassDefinitionFile()

Set the definition file for the worker thread class. **This file must only contain `namespace`, `use`, and `class definition` code, and must not contain executable code snippets.**

The worker thread class must inherit from the `Swoole\Thread\Runnable` base class and implement the `run(array $args)` method.

```php
Swoole\Thread\Pool->withClassDefinitionFile(string $classDefinitionFile): static;
```
* **Parameters** 
  * `string $classDefinitionFile`: The path to the `PHP` file defining the worker thread class.

If the worker thread class is in the `autoload` path, it is not necessary to set this.


### start()

Start all worker threads

```php
Swoole\Thread\Pool->start(): void;
```



### shutdown()

Close the thread pool

```php
Swoole\Thread\Pool->shutdown(): void;
```


## Example

Save both files in the same directory and run `php pool.php`. No Composer installation is required. Two workers share a `Map` and the example prints `2`.

**`pool.php`**

```php
<?php
use Swoole\Thread\Map;
use Swoole\Thread\Pool;

$counts = new Map(['done' => 0]);
(new Pool(TestThread::class, 2))
    ->withClassDefinitionFile(__DIR__ . '/TestThread.php')
    ->withArguments($counts)
    ->start();
echo $counts['done'], PHP_EOL;
```

**`TestThread.php`**

```php
<?php
use Swoole\Thread\Runnable;

class TestThread extends Runnable
{
    public function run(array $args): void
    {
        [$counts] = $args;
        if ($counts->incr('done') === 2) {
            $this->shutdown();
        }
        while ($this->isRunning()) {
            usleep(1000);
        }
    }
}
```

## Thread\Runnable

### run(array $args)

Extend `Swoole\Thread\Runnable` and implement `public function run(array $args): void`. All arguments passed to `withArguments()` arrive in one array in order. If `run()` returns while the pool is running, the pool starts a replacement thread for that slot.

### shutdown()

Call `$this->shutdown()` in a worker to request pool shutdown. Other workers should check `$this->isRunning()` and exit promptly.

### $id

Worker IDs range from `0` to `$threadNum - 1`. The replacement worker retains the same ID.
