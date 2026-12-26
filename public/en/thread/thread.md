# Swoole\Thread <!-- {docsify-ignore-all} -->

Since `v6.0`, a single process can run multiple PHP threads. Build PHP with `--enable-zts` and Swoole with `--enable-swoole-thread`.

## Check thread support

```shell
php -v
php --ri swoole
```

Look for `ZTS` in the PHP version and `thread => enabled` in the Swoole output.

## Resource isolation

Each thread runs a separate PHP request. Reload files, register autoloaders and initialize globals, static variables and request settings in each worker. See [passing data between threads](/thread/transfer).

* Call `swoole_async_set()`, `Runtime::enableCoroutine()` and `Runtime::setHookFlags()` on the main thread. Hooks cannot be disabled once enabled in multithreaded mode
* Only the main thread can listen for signals with `Process::signal()` or `Coroutine\System::waitSignal()`. Start asynchronous servers on the main thread
* Wait for all workers before the main thread exits. Exiting with active threads causes a fatal error with exit status `200`

## Creating threads

Save this as a PHP script and run it from the CLI. `getArguments()` returns `null` on the main thread. Since `v6.3.0` you can also use [internal function entry points and thread results](/thread/info?id=getresult).

```php
<?php
use Swoole\Thread;

if (!Thread::getInfo()['is_main_thread']) {
    $args = Thread::getArguments();
    echo "Worker {$args[0]}\n";
    return;
}

$threads = [];
for ($i = 0; $i < 4; $i++) {
    $threads[] = new Thread(__FILE__, $i);
}
foreach ($threads as $thread) {
    $thread->join();
}
```

The order of the worker lines can vary.

`isAlive()` checks whether the thread is running. `joinable()` checks whether it can be joined. After `detach()` you can no longer call `join()`. See the [Thread API](/thread/info) for methods and constants.

### Threaded asynchronous servers :id=thread-server

`SWOOLE_THREAD` runs workers, task workers and user processes as threads. Set [bootstrap](/server/setting?id=bootstrap) to the entry script and use [init_arguments](/server/setting?id=init_arguments) to pass shared objects. `addProcess()` does not support standard I/O redirection.

```php
<?php
use Swoole\Http\Server;
use Swoole\Thread;
use Swoole\Thread\Map;

$http = new Server('127.0.0.1', 9503, SWOOLE_THREAD);
$http->set([
    'worker_num' => 2,
    'bootstrap' => __FILE__,
    'init_arguments' => static fn () => [new Map(['requests' => 0])],
]);
$http->on('request', function ($request, $response) {
    [$counts] = Thread::getArguments();
    $response->end((string) $counts->incr('requests'));
});
$http->start();
```
