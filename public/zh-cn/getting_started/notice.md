# 编程须知

常驻的 `Worker` 会处理多个请求。下面的示例分别演示变量的生命周期、进程隔离和错误处理。每个代码块都可以单独保存为 PHP 文件，使用 CLI 运行。

## 注意事项

* 在协程中使用 `Swoole\Coroutine::sleep()`，或为 `sleep()` 启用对应的 [Runtime Hook](/runtime)。阻塞调用会拖慢同一线程上的其他请求。
* 用 `return` 结束回调。在协程或已启动的 `Server` 中，`exit` 和 `die` 会抛出 `Swoole\ExitException`。
* 在可能抛出异常的回调或协程内部捕获 `Throwable`。不要为每个请求注册 `register_shutdown_function()`。
* 在 `WorkerStart` 中为各进程分别建立数据库连接。多个协程需要并发访问时，可从[连接池](/coroutine/conn_pool)分别借用连接。

## 协程编程

使用`Coroutine`特性，请认真阅读 [协程编程须知](/coroutine/notice)

## 并发编程

请务必注意与`同步阻塞`模式不同，`协程`模式下程序是**并发执行**的，在同一时间内`Server`会存在多个请求，因此**应用程序必须为每个客户端或请求，创建不同的资源和上下文**。否则不同的客户端和请求之间可能会产生数据和逻辑错乱。

## 类/函数重复定义

新手非常容易犯这个错误，由于`Swoole`是常驻内存的，所以加载类/函数定义的文件后不会释放。因此引入类/函数的php文件时必须要使用`include_once`或`require_once`，否则会发生`cannot redeclare function/class` 的致命错误。

## 内存管理

!> 编写`Server`或其他常驻进程时需要特别注意。

`PHP`守护进程与普通`Web`程序的变量生命周期、内存管理方式完全不同。`Server`启动后内存管理的底层原理与普通php-cli程序一致。具体请参考`Zend VM`内存管理方面的文章。

### 局部变量

函数返回时会释放局部变量持有的引用。只要还有其他强引用，对象就会继续存在。下面用 `WeakReference` 观察对象的生命周期，弱引用本身不会延长对象的生命周期。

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

### 全局变量

全局变量、静态属性和函数内的静态变量可跨请求保留。下面两次调用使用同一个数组，依次输出 `1` 和 `2`。在常驻进程中持续追加数据会耗尽内存。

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

将请求数据保存在局部变量或协程上下文中。确实需要跨请求缓存时，限制缓存大小并清理过期条目。

### 解决方法

* 同步阻塞并且请求响应式无状态的`Server`程序可以设置[max_request](/server/setting?id=max_request)和[task_max_request](/server/setting?id=task_max_request)，当 [Worker进程](/learn?id=worker进程) / [Task进程](/learn?id=taskworker进程) 结束运行时或达到任务上限后进程自动退出，该进程的所有变量/对象/资源均会被释放回收。
* 程序内在`onClose`或设置`定时器`及时使用`unset`清理变量，回收资源。

## 进程隔离

每个 `Worker` 进程都有自己的 PHP 变量。下面两个示例使用相同端口，请分别运行。多次新建连接访问 `http://127.0.0.1:9500/`，响应中的进程 ID 可帮助区分处理请求的 `Worker`。

在第一个示例中，每个进程独立计数，首次处理请求时都返回 `1`。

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

在 `start()` 前创建 [Swoole\Atomic](/memory/atomic)，所有子进程就可以更新同一个共享计数器。需要共享多行数据时可以使用 [Swoole\Table](/memory/table)。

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

!> `fork()` 会让子进程继承已打开的文件描述符。多个进程在同一条数据库连接上读写可能导致响应错乱。进程创建后再打开的描述符，单独传递其整数值也不能让另一个进程使用它。

## stat缓存清理

PHP底层对`stat`系统调用增加了`Cache`，在使用`stat`、`fstat`、`filemtime`等函数时，底层可能会命中缓存，返回历史数据。

可以使用 [clearstatcache](https://www.php.net/manual/en/function.clearstatcache.php) 函数清理文件`stat`缓存。

## mt_rand随机数

如果父进程在 `fork()` 前已初始化 `mt_rand()` 的状态，子进程可能得到相同的随机序列。需要独立随机数时可直接使用 `random_int()`。下面的父进程等待两个子进程结束并回收它们。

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

## 捕获异常和错误

### 可捕获的异常/错误

`Error` 和 `Exception` 都实现了 `Throwable`。先捕获可以单独处理的异常，再处理其他 `Throwable`。普通的 `E_WARNING` 不会自动转换为异常。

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

依次输出 `DivisionByZeroError` 和 `negative value`。

### 不可捕获的致命错误和异常

内存耗尽等致命错误可能直接终止进程。可在 `WorkerStart` 中为每个进程注册一次 `register_shutdown_function()`，用 `error_get_last()` 辅助记录错误。进程被 `SIGKILL` 终止时，PHP 无法执行退出回调。

### 在协程中捕获运行时异常/错误

在抛出异常的协程内捕获它。只在 `Coroutine::create()` 外层加 `try/catch` 无法处理子协程恢复运行后抛出的异常。下面的第二个协程仍会输出 `ok`。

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

### 捕获Server运行期致命错误

在 `Request` 回调内处理可捕获的错误，在发送响应前决定状态码。不要在每个请求中注册退出函数并引用 `$response`，否则响应对象可能一直保留到进程退出。发生致命错误时无法保证还能发送响应。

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

依次访问 `http://127.0.0.1:9501/fail` 和 `http://127.0.0.1:9501/`。第一个请求返回 `500`，错误详情仅写入日志。第二个请求返回 `200` 和 `ok`。

## 使用影响

### sleep/usleep的影响

没有启用对应的 [Hook](/runtime) 时，`sleep()` 和 `usleep()` 会阻塞当前线程，延迟其他协程、定时器和 I/O 回调。协程内也可以直接调用 [Swoole\Coroutine::sleep()](/coroutine/system?id=sleep)。

#### 示例

启用 `SWOOLE_HOOK_SLEEP` 后，子协程在 `usleep()` 处让出执行权，程序先输出 `first`，再输出 `last`。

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

### exit/die函数的影响

在协程或已启动的 `Server` 中，`exit` 和 `die` 会抛出 `Swoole\ExitException`。用 `getStatus()` 获取传入的退出值，用 `getFlags()` 按位检查 `SWOOLE_EXIT_IN_COROUTINE` 和 `SWOOLE_EXIT_IN_SERVER`。两个标志可同时存在。在这两种上下文之外，`exit` 仍会结束 PHP 脚本。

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

### while循环的影响

即使没有阻塞 I/O，持续计算也可能让事件循环无法处理其他任务。拆分长任务，在批次之间让出执行权。

#### 实例程序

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

`ready` 出现在 `3` 和 `2` 之间。
