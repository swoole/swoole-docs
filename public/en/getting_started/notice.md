# Programming Tips

A long-running worker handles multiple requests. The examples below cover variable lifetimes, process isolation and error handling. Save each block in a separate PHP file and run it from the CLI.

## Notes

* Use `Swoole\Coroutine::sleep()` in a coroutine or enable the corresponding [runtime hook](/runtime) for `sleep()`. A blocking call delays other requests on the same thread.
* Use `return` to leave a callback. In a coroutine or a running `Server`, `exit` and `die` throw `Swoole\ExitException`.
* Catch `Throwable` inside the callback or coroutine that can throw. Avoid registering a shutdown function for each request.
* Open separate database connections for each process in `WorkerStart`. For concurrent access, borrow a separate connection per coroutine from a [connection pool](/coroutine/conn_pool).

## Coroutine Programming

Use the `Coroutine` feature, please read [coroutine programming notes](/coroutine/notice) carefully.
## Concurrent Programming

Please note that unlike the `synchronous blocking` mode, in the `coroutine` mode, the program is **concurrently executed**. At the same time, there will be multiple requests in `Server`, so **the application must create different resources and contexts for each client or request**; otherwise, there may be data and logic confusion between different clients and requests.
## Duplicate Class/Function Definition

Novices are very prone to making this mistake. Since `Swoole` resides in memory, the class/function definitions loaded from files will not be released. Therefore, when importing PHP files that contain class/function definitions, it is necessary to use `include_once` or `require_once` to avoid a fatal error of `cannot redeclare function/class`.
## Memory Management

!> Pay special attention when writing `Server` or other long-running processes.

The variable lifecycle and memory management of PHP daemon processes are completely different from regular web programs. The underlying memory management principles after the `Server` starts are the same as regular PHP-cli programs. For more details, please refer to articles on memory management in the `Zend VM`.
### Local Variables

Returning from a function releases the references held by its local variables. Other strong references keep the object alive. A `WeakReference` lets you observe its lifetime without extending it.

```php
<?php
function remember(): WeakReference
{
    $object = new stdClass();
    $GLOBALS['saved'] = $object;
    return WeakReference::create($object);
}

$ref = remember();
var_dump($ref->get() instanceof stdClass); // bool(true)
unset($GLOBALS['saved']);
var_dump($ref->get()); // NULL
```

### Global Variables

Globals, static properties and static local variables can persist across requests. Both calls below use the same array, printing `1` and then `2`. Appending indefinitely can exhaust memory in a long-running process.

```php
<?php
function recordRequest(string $path): void
{
    static $paths = [];
    $paths[] = $path;
    echo count($paths), PHP_EOL;
}

recordRequest('/first');
recordRequest('/second');
```

Keep request data in local variables or the coroutine context. If you need a cache across requests, bound its size and evict stale entries.

### Solution

* For a synchronized, blocking, and stateless `Server` program, you can set [max_request](/server/setting?id=max_request) and [task_max_request](/server/setting?id=task_max_request). When the [Worker process](/learn?id=worker-process) / [Task process](/learn?id=taskworker-process) finishes running or reaches the task limit, the process will automatically exit, and all the variables/objects/resources of that process will be released and recycled.
* Within the program, use `unset` to clean up variables and recycle resources in `onClose` or by setting `timers` promptly.
## Process Isolation

Each worker process has its own PHP variables. Run the following servers one at a time because they share a port. Open new connections to `http://127.0.0.1:9500/` and use the process ID in each response to identify the worker.

In the first example, each process counts independently and returns `1` for its first request.

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9500, SWOOLE_PROCESS);
$server->set(['worker_num' => 2, 'dispatch_mode' => 1]);
$count = 0;
$server->on('Request', function ($request, $response) use (&$count) {
    $response->end(getmypid() . ' ' . ++$count);
});
$server->start();
```

Create a [Swoole\Atomic](/memory/atomic) before `start()` so that all child processes can update the same counter. Use [Swoole\Table](/memory/table) to share multiple rows of data.

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9500, SWOOLE_PROCESS);
$server->set(['worker_num' => 2, 'dispatch_mode' => 1]);
$count = new Swoole\Atomic(0);
$server->on('Request', function ($request, $response) use ($count) {
    $response->end(getmypid() . ' ' . $count->add(1));
});
$server->start();
```

!> Child processes inherit open file descriptors at `fork()`. Processes that read and write the same database connection can mix up responses. For a descriptor opened after the fork, passing its integer value alone does not make it available to another process.

## stat Cache Clearing

PHP's underlying `stat` system call has a `Cache`. When using functions like `stat`, `fstat`, `filemtime`, etc., the underlying system may hit the cache and return historical data.

You can use the [clearstatcache](https://www.php.net/manual/en/function.clearstatcache.php) function to clear the file `stat` cache.
## mt_rand random number

If the parent initializes `mt_rand()` before `fork()`, children may inherit the same sequence. Use `random_int()` for independent random draws. The parent below waits for and reaps both children.

```php
<?php
use Swoole\Process;

$children = [];
for ($i = 0; $i < 2; ++$i) {
    $child = new Process(function () {
        echo getmypid() . ' ' . random_int(0, 100) . PHP_EOL;
    }, false, 0);
    if ($child->start() === false) {
        break;
    }
    $children[] = $child;
}
foreach ($children as $child) {
    Process::wait();
}
```

## Catching Exceptions and Errors

### Catchable Exceptions/Errors

Both `Error` and `Exception` implement `Throwable`. Catch specific exceptions first, then handle other throwables. An ordinary `E_WARNING` does not automatically become an exception.

```php
<?php
foreach ([0, -1] as $value) {
    try {
        if ($value < 0) {
            throw new InvalidArgumentException('negative value');
        }
        echo intdiv(10, $value);
    } catch (InvalidArgumentException $e) {
        echo $e->getMessage(), PHP_EOL;
    } catch (Throwable $e) {
        echo get_class($e), PHP_EOL;
    }
}
```

This prints `DivisionByZeroError` followed by `negative value`.

### Uncatchable Fatal Errors and Exceptions

Fatal errors such as memory exhaustion can terminate the process. In `WorkerStart`, register a shutdown function once per process with `register_shutdown_function()` and use `error_get_last()` for diagnostics. PHP cannot run shutdown functions if the process receives `SIGKILL`.

### Capturing Runtime Exceptions/Errors in Coroutine

Catch the exception in the coroutine that throws it. A `try/catch` around `Coroutine::create()` cannot handle an exception thrown after the child resumes. The second coroutine below still prints `ok`.

```php
<?php
use Swoole\Coroutine;

Swoole\Coroutine\run(function () {
    Coroutine::create(function () {
        try {
            throw new RuntimeException('example');
        } catch (Throwable $e) {
            echo $e->getMessage(), PHP_EOL;
        }
    });
    Coroutine::create(function () {
        echo "ok\n";
    });
});
```

### Capture Server Runtime Fatal Errors

Handle catchable errors inside `Request` and choose the status code before sending the response. Registering a shutdown function that captures `$response` on each request can retain response objects until the process exits. A fatal error can prevent any response from being sent.

```php
<?php
$http = new Swoole\Http\Server('127.0.0.1', 9501);
$http->set(['worker_num' => 1]);
$http->on('Request', function ($request, $response) {
    try {
        if ($request->server['request_uri'] === '/fail') {
            throw new RuntimeException('example failure');
        }
        $body = 'ok';
    } catch (Throwable $e) {
        error_log($e->getMessage());
        $response->status(500);
        $body = 'Internal Server Error';
    }
    $response->end($body);
});
$http->start();
```

Request `http://127.0.0.1:9501/fail` and then `http://127.0.0.1:9501/`. The first request returns `500` and sends the details only to the log. The second returns `200` and `ok`.

## Use Cases

### Effects of sleep/usleep

Without the corresponding [hook](/runtime), `sleep()` and `usleep()` block the current thread, delaying other coroutines, timers and I/O callbacks. In a coroutine, you can also call [Swoole\Coroutine::sleep()](/coroutine/system?id=sleep) directly.

#### Example

With `SWOOLE_HOOK_SLEEP` enabled, the child yields at `usleep()`. The program prints `first` and then `last`.

```php
<?php
use Swoole\Coroutine;

Coroutine::set(['hook_flags' => SWOOLE_HOOK_SLEEP]);
Swoole\Coroutine\run(function () {
    Coroutine::create(function () {
        usleep(20000);
        echo "last\n";
    });
    echo "first\n";
});
```

### Impact of the exit/die function

In a coroutine or a running `Server`, `exit` and `die` throw `Swoole\ExitException`. Use `getStatus()` to read the supplied exit value. Test `getFlags()` against the bit masks `SWOOLE_EXIT_IN_COROUTINE` and `SWOOLE_EXIT_IN_SERVER`. Both flags can be set. Outside these contexts, `exit` still terminates the PHP script.

```php
<?php
Swoole\Coroutine\run(function () {
    try {
        exit(7);
    } catch (Swoole\ExitException $e) {
        var_dump($e->getStatus()); // int(7)
        var_dump((bool) ($e->getFlags() & SWOOLE_EXIT_IN_COROUTINE)); // bool(true)
    }
});
```

### The Impact of While Loop

A tight CPU loop can starve the event loop even without blocking I/O. Break long tasks into batches and yield between them.

#### Example Program

```php
<?php
use Swoole\Coroutine;

Swoole\Coroutine\run(function () {
    Coroutine::create(function () {
        $remaining = 3;
        while ($remaining > 0) {
            echo $remaining--, PHP_EOL;
            Coroutine::sleep(0.01);
        }
    });
    echo "ready\n";
});
```

The program prints `ready` between `3` and `2`.
