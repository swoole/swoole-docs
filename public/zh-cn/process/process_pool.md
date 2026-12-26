# Swoole\Process\Pool

进程池，基于[Swoole\Server](/server/init)的Manager管理进程模块实现。可管理多个工作进程。该模块的核心功能为进程管理，相比`Process`实现多进程，`Process\Pool`更加简单，封装层次更高，开发者无需编写过多代码即可实现进程管理功能，配合[Co\Server](/coroutine/server?id=完整示例)可以创建纯协程风格的，能利用多核CPU的服务端程序。

## 进程间通信

`Swoole\Process\Pool`一共提供了三种进程间通信的方式：

### 消息队列

`SWOOLE_IPC_MSGQUEUE` 使用 System V 消息队列。外部生产者需使用相同的非零 `$msgqueue_key`。使用 PHP 的 `sysvmsg` 扩展发送原始字符串时，给 `msg_send()` 传入正数消息类型，并将 `serialize` 设为 `false`。消息类型不能用来指定目标 Worker。

进程池的接收上限为 `65536` 字节。操作系统的单条消息和队列容量限制可能更小。下面的示例只发送一条消息，使用非阻塞发送，并清理测试队列。

```php
<?php
use Swoole\Process\Pool;

$file = tempnam(sys_get_temp_dir(), 'pool-');
$key = ftok($file, 'q');
if ($key === -1 || $key === 0 || msg_queue_exists($key)) {
    unlink($file);
    throw new RuntimeException('Cannot allocate a test key');
}
$queue = msg_get_queue($key, 0600);
try {
    $pool = new Pool(1, SWOOLE_IPC_MSGQUEUE, $key);
    $pool->set(['max_package_size' => 1]);
    $pool->on('Message', function (Pool $pool, string $message) {
        echo $message, PHP_EOL;
        $pool->shutdown();
    });
    if (!msg_send($queue, 1, 'hello', false, false)) {
        throw new RuntimeException('Cannot send message');
    }
    $pool->start();
} finally {
    if (msg_queue_exists($key)) {
        msg_remove_queue($queue);
    }
    unlink($file);
}
```

即使 `max_package_size` 设为 `1`，也会输出完整的 `hello`。

### Socket通信
`Swoole\Process\Pool->__construct`的第二个参数设置为`SWOOLE_IPC_SOCKET`时，表示使用`Socket通信`，如果你的客户端和服务端不在同一台机器上，那就可以使用这个方式进行通信。

通过[Swoole\Process\Pool->listen()](/process/process_pool?id=listen)方法监听端口，使用[Message事件](/process/process_pool?id=on)接收客户端发过来的数据，使用[Swoole\Process\Pool->write()](/process/process_pool?id=write)方法返回响应给客户端。

`Swoole`要求客户端使用这方方式发送数据时，必须在实际数据前增加 4 字节、网络字节序的长度值。
```php
$msg = 'Hello Swoole';
$packet = pack('N', strlen($msg)) . $msg;
```

### UnixSocket

`SWOOLE_IPC_UNIXSOCK` 支持两种收发方式。选择其中一种读取同一条管道。

* 用 [sendMessage()](/process/process_pool?id=sendmessage) 发送数据，在 [Message](/process/process_pool?id=on) 回调中接收。同步模式和协程模式都支持。
* 在协程中用 `$pool->getProcess()->exportSocket()` 取得 [Swoole\Coroutine\Socket](/coroutine_client/socket)，自行收发数据。此时不要再注册 `Message` 回调。

## 常量

常量 | 说明
---|---
SWOOLE_IPC_NONE | 不使用内置进程间通信（默认）
SWOOLE_IPC_MSGQUEUE | 系统[消息队列](/learn?id=什么是IPC)通信
SWOOLE_IPC_SOCKET | SOCKET通信
SWOOLE_IPC_UNIXSOCK | [UnixSocket](/learn?id=什么是IPC)通信(v4.4+)

## 协程支持

在`v4.4.0`版本中增加了对协程的支持，请参考 [Swoole\Process\Pool::__construct](/process/process_pool?id=__construct)

## 使用示例

```php
use Swoole\Process;
use Swoole\Coroutine;

$pool = new Process\Pool(5);
$pool->set(['enable_coroutine' => true]);
$pool->on('WorkerStart', function (Process\Pool $pool, $workerId) {
    static $running = true;
    Process::signal(SIGTERM, function () use (&$running) {
        $running = false;
        echo "TERM\n";
    });
    echo("[Worker #{$workerId}] WorkerStart, pid: " . posix_getpid() . "\n");
    while ($running) {
        Coroutine::sleep(1);
        echo "sleep 1\n";
    }
});
$pool->on('WorkerStop', function (\Swoole\Process\Pool $pool, $workerId) {
    echo("[Worker #{$workerId}] WorkerStop\n");
});
$pool->start();
```

## 方法

### __construct()

```php
Swoole\Process\Pool->__construct(int $worker_num, int $ipc_type = SWOOLE_IPC_NONE, int $msgqueue_key = 0, bool $enable_coroutine = false)
```

`$worker_num` 是工作进程数。编号从 `0` 到 `$worker_num - 1`。数量小于等于 `0` 或无法为所有 Worker 分配空间时抛出 `Swoole\Exception`。同一进程不能同时创建两个进程池，也不能同时创建 `Server` 和进程池，否则抛出 `Error`。

`$ipc_type` | 使用方式 | 支持 `$enable_coroutine = true`
---|---|---
`SWOOLE_IPC_NONE` | 默认值。在 `WorkerStart` 中运行任务，不注册 `Message` | 是
`SWOOLE_IPC_UNIXSOCK` | 使用 Unix 数据报套接字在 Worker 之间通信 | 是
`SWOOLE_IPC_MSGQUEUE` | `$msgqueue_key` 为 `0` 时创建私有队列，超出系统 `key_t` 范围会抛出 `Swoole\Exception` | 否
`SWOOLE_IPC_SOCKET` | 调用 [listen()](/process/process_pool?id=listen) 监听客户端连接 | 否

构造时或调用 `set()` 时为不兼容的 IPC 模式开启协程会抛出 `Error`。启用后可直接在 `WorkerStart` 中使用协程 API。没有 `Message` 回调或其他待处理事件时，`WorkerStart` 返回后 Worker 会退出，仍在运行的管理进程会重新拉起它。

下面的两个 Worker 使用同一对套接字的两端交换消息，完成后关闭进程池。

```php
<?php
use Swoole\Process\Pool;

$pool = new Pool(2, SWOOLE_IPC_UNIXSOCK, 0, true);
$pool->on('WorkerStart', function (Pool $pool, int $workerId) {
    $socket = $pool->getProcess(0)->exportSocket();
    if ($workerId === 0) {
        echo $socket->recv();
        $socket->send("pong\n");
    } else {
        $socket->send("ping\n");
        echo $socket->recv();
        $pool->shutdown();
    }
});
$pool->start();
```

### set()

在 `start()` 前设置进程池选项。还可以传入全局、协程和异步 I/O 选项。

```php
Swoole\Process\Pool->set(array $settings): void
```

选项 | 默认值 | 说明
---|---|---
`enable_coroutine` | `false` | 沿用构造函数的值，显式设置时会重新校验 IPC 模式
`enable_message_bus` | `false` | 使用消息总线分片发送并重组 Unix 套接字消息
`max_package_size` | `2097152` | 接收上限，单位为字节。负值抛出 `Swoole\Exception`，`0` 按 `1` 处理，上限为 `UINT32_MAX`
`max_wait_time` | `3` | 重载或关闭时等待 Worker 退出的秒数。范围为 `0` 到 `UINT32_MAX`，负值按 `0` 处理。`0` 关闭超时强制终止机制

`max_package_size` 对不同 IPC 模式的影响如下。

* `SWOOLE_IPC_SOCKET` 读取长度头后，如果消息过大就关闭连接。
* `SWOOLE_IPC_UNIXSOCK` 默认截断超出上限的部分。启用消息总线后，重组后的消息可以超过这个值，见 [sendMessage()](/process/process_pool?id=sendmessage)。
* `SWOOLE_IPC_MSGQUEUE` 使用独立的接收上限，忽略该选项。

### on()

```php
Swoole\Process\Pool->on(string $name, callable $callback): bool
```

事件名不区分大小写。注册成功返回 `true`，未知事件会触发警告并返回 `false`。进程池启动后再注册回调会触发警告并返回 `false`。

事件 | 回调参数 | 触发时机
---|---|---
`Start` | `$pool` | 管理进程启动
`WorkerStart` | `$pool, $workerId` | Worker 启动，可读取 `$pool->workerId` 和 `$pool->workerPid`
`Message` | `$pool, $data` | Worker 收到消息，`$data` 为字符串
`WorkerExit` | `$pool, $workerId` | 协程模式下等待事件循环退出，可能多次调用，清理操作应可重复执行
`WorkerStop` | `$pool, $workerId` | Worker 正常结束，强制终止时不保证执行
`Shutdown` | `$pool` | 管理进程关闭进程池

!> 在 `SWOOLE_IPC_NONE` 模式下注册 `Message` 会立即抛出 `Swoole\Exception`。未启用协程时注册 `WorkerExit`，则在调用 `start()` 时抛出 `Swoole\Exception`。

下面的同步示例中，Worker 0 向 Worker 1 发送一条消息。管理进程在启动和关闭时分别输出 `start` 和 `shutdown`。

```php
<?php
use Swoole\Process\Pool;

$pool = new Pool(2, SWOOLE_IPC_UNIXSOCK);
$pool->on('Start', function (Pool $pool) {
    echo "start\n";
});
$pool->on('WorkerStart', function (Pool $pool, int $workerId) {
    if ($workerId === 0) {
        $pool->sendMessage('ping', 1);
    }
});
$pool->on('Message', function (Pool $pool, string $data) {
    echo "worker {$pool->workerId}: $data\n";
    $pool->shutdown();
});
$pool->on('Shutdown', function (Pool $pool) {
    echo "shutdown\n";
});
$pool->start();
```

### listen()

```php
Swoole\Process\Pool->listen(string $host, int $port = 0, int $backlog = 2048): bool
```

仅支持 `SWOOLE_IPC_SOCKET`。在 `start()` 前调用一次。`$backlog` 是等待接受连接的队列长度。TCP 监听需要指定端口，Unix 套接字使用带 `unix:` 前缀的绝对路径。

成功返回 `true`。重复监听、启动后调用或 IPC 类型不匹配时会产生警告并返回 `false`。请先检查返回值，再启动进程池。

每个连接只处理一个请求。客户端在消息前加上 4 字节网络字节序的正文长度，完整的客户端和服务端示例见 [write()](/process/process_pool?id=write)。

```php
$msg = 'hello';
$packet = pack('N', strlen($msg)) . $msg;
```

下面的片段假定 `$pool` 已使用 `SWOOLE_IPC_SOCKET` 创建。要使用 Unix 套接字，请将 TCP 监听调用替换为 `$pool->listen('unix:/tmp/php.sock')`。

```php
if (!$pool->listen('127.0.0.1', 8089)) {
    throw new RuntimeException('Cannot listen on port 8089');
}
```

### write()

向对端写入数据，必须在`$ipc_mode`为`SWOOLE_IPC_SOCKET`时才能使用。

```php
Swoole\Process\Pool->write(string $data): bool
```

写入成功返回 `true`，空字符串返回 `false`。IPC 模式不匹配时会触发警告并返回 `false`。

!> 此方法为内存操作，没有`IO`消耗，发送数据操作是同步阻塞`IO`

* **参数** 

  * **`string $data`**
    * **功能**：写入的数据内容【可多次调用`write`，底层会在`onMessage`函数退出后将数据全部写入`socket`中，并`close`连接】
    * **默认值**：无
    * **其它值**：无

* **使用示例**

  * **服务端**

    ```php
    $pool = new Swoole\Process\Pool(2, SWOOLE_IPC_SOCKET);
    
    $pool->on("Message", function ($pool, $message) {
        echo "Message: {$message}\n";
        $pool->write("hello ");
        $pool->write("world ");
        $pool->write("\n");
    });
    
    $pool->listen('127.0.0.1', 8089);
    $pool->start();
    ```

  * **调用端**

```php
$fp = stream_socket_client('tcp://127.0.0.1:8089', $errno, $errstr, 2);
if (!$fp) {
    throw new RuntimeException($errstr, $errno);
}
try {
    $msg = json_encode(['data' => 'hello', 'uid' => 1991]);
    fwrite($fp, pack('N', strlen($msg)) . $msg);
    $header = stream_get_contents($fp, 4);
    if (strlen($header) === 4) {
        $length = unpack('N', $header)[1];
        echo stream_get_contents($fp, $length);
    }
} finally {
    fclose($fp);
}
```

### sendMessage()

```php
Swoole\Process\Pool->sendMessage(string $data, int $dst_worker_id): bool
```

将 `$data` 发往编号为 `$dst_worker_id` 的 Worker。编号从 `0` 开始，不能使用进程 PID。成功返回 `true`，失败返回 `false`。进程池尚未启动、IPC 模式不是 `SWOOLE_IPC_UNIXSOCK` 或目标编号越界时会触发警告并返回 `false`。

保存为 `pool.php`。分别运行 `php pool.php` 和 `php pool.php --bus`，比较接收长度（`2048` 和 `6000` 字节）。

```php
<?php
use Swoole\Process\Pool;

$pool = new Pool(2, SWOOLE_IPC_UNIXSOCK);
$pool->set([
    'enable_coroutine' => true,
    'enable_message_bus' => in_array('--bus', $argv, true),
    'max_package_size' => 2048,
]);
$pool->on('WorkerStart', function (Pool $pool, int $workerId) {
    if ($workerId === 0) {
        $pool->sendMessage(str_repeat('a', 6000), 1);
    }
});
$pool->on('Message', function (Pool $pool, string $data) {
    var_dump(strlen($data));
    $pool->shutdown();
});
$pool->start();
```

### start()

```php
Swoole\Process\Pool->start(): null|false
```

启动后管理进程阻塞等待，负责回收并重新拉起退出的 Worker。正常结束返回 `null`，启动失败可返回 `false`。重复启动正在运行的进程池会触发警告并返回 `false`。启动前应注册 `WorkerStart` 或 `Message`。缺少必需的回调可能触发致命错误。

* 管理进程收到 `SIGUSR1` 时逐个重载 Worker。收到 `SIGTERM` 时停止创建 Worker，并通知现有 Worker 退出。
* 自行实现同步循环时可使用 `pcntl_signal()` 和 `pcntl_signal_dispatch()` 处理退出信号。协程模式下可使用 [Process::signal()](/process/process?id=signal)。

下面的示例需要 `pcntl`、`redis` 扩展和本地 Redis。启动后在另一个终端运行 `redis-cli LPUSH pool:jobs hello`。Worker 输出 `hello`。向示例打印的管理进程 PID 发送 `SIGTERM` 即可停止。

```php
<?php
use Swoole\Process\Pool;

$pool = new Pool(1);
$pool->on('Start', function (Pool $pool) {
    echo "manager {$pool->master_pid}\n";
});
$pool->on('WorkerStart', function (Pool $pool, int $workerId) {
    $running = true;
    pcntl_signal(SIGTERM, function () use (&$running) {
        $running = false;
    });
    $redis = new Redis();
    $redis->connect('127.0.0.1', 6379, 1.0);
    try {
        while ($running) {
            $job = $redis->brPop(['pool:jobs'], 1);
            pcntl_signal_dispatch();
            if (is_array($job) && isset($job[1])) {
                echo $job[1], PHP_EOL;
            }
        }
    } finally {
        $redis->close();
    }
});
$pool->start();
```

`brPop()` 的超时时间为 1 秒。队列为空时，Worker 仍会定期分发信号。`max_wait_time` 应为正在处理的任务和退出清理留出足够时间。

### stop()

```php
Swoole\Process\Pool->stop(): void
```

通知当前 Worker 停止运行。有事件循环时，会移除当前 Worker 的管道监听。自行实现的循环仍需自行结束。要关闭整个进程池，请调用 `shutdown()`。

### shutdown()

```php
Swoole\Process\Pool->shutdown(): bool
```

请求关闭整个进程池。成功返回 `true`，失败返回 `false`。在进程池启动前或结束后调用会抛出 `Swoole\Exception`。

### getProcess()

获取指定 Worker 的 [Swoole\Process](/process/process) 对象，`v4.2.0` 起可用。

```php
Swoole\Process\Pool->getProcess(int $work_id = -1): Swoole\Process|false
```

在 Worker 回调中省略参数或传入负值表示当前 Worker。同一进程中按 Worker 编号缓存对象。进程池未运行时返回 `false`，编号大于等于 Worker 数量时触发警告并返回 `false`。

`exec()` 替换当前 Worker 的进程映像。外部程序退出后，进程池会再次启动 Worker。测试完成后用 `Ctrl+C` 停止进程池。

```php
$pool = new Swoole\Process\Pool(1);
$pool->on('WorkerStart', function ($pool, $workerId) {
    $process = $pool->getProcess($workerId);
    $process->exec(PHP_BINARY, ['-r', 'echo PHP_VERSION, PHP_EOL; sleep(30);']);
});
$pool->start();
```

### detach()

将进程池内当前 Worker 进程脱离管理，底层会立即创建新的进程，老的进程不再处理数据，由应用层代码自行管理生命周期。

!> Swoole 版本 >= `v4.7.0` 可用

```php
Swoole\Process\Pool->detach(): bool
```
