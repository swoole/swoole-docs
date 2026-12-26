# Swoole\Process\Pool

Process pool, based on the Manager-managed process module of [Swoole\Server](/server/init). It can manage multiple worker processes. The core function of this module is process management. Compared to the `Process` class for implementing multiple processes, `Process\Pool` is simpler and has a higher level of encapsulation. Developers do not need to write too much code to achieve process management. By using [Co\Server](/coroutine/server?id=complete-example), a pure coroutine-style server program that can utilize multi-core CPUs can be created.
## Inter-process Communication

`Swoole\Process\Pool` provides a total of three ways for inter-process communication:
### Message Queue

`SWOOLE_IPC_MSGQUEUE` uses a System V message queue. External producers need the same nonzero `$msgqueue_key`. For raw strings with PHP's `sysvmsg` extension, pass a positive message type to `msg_send()` and set `serialize` to `false`. The message type does not select a worker.

The pool can receive up to `65536` bytes per message. The OS may impose lower limits on message size and queue capacity. This example sends one message without blocking and cleans up the test queue.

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

The output is the full string `hello` even with `max_package_size` set to `1`.

### Socket Communication
When the second parameter of `Swoole\Process\Pool->__construct` is set to `SWOOLE_IPC_SOCKET`, it means using `Socket Communication`. If your client and server are not on the same machine, you can use this method for communication.

You can listen on a port using the [Swoole\Process\Pool->listen()](/process/process_pool?id=listen) method, receive data sent by the client using the [Message event](/process/process_pool?id=on), and respond to the client using the [Swoole\Process\Pool->write()](/process/process_pool?id=write) method.

When using this method to send data with `Swoole`, the client must prepend a 4-byte length value in network byte order before the actual data.
```php
$msg = 'Hello Swoole';
$packet = pack('N', strlen($msg)) . $msg;
```
### UnixSocket

`SWOOLE_IPC_UNIXSOCK` supports two approaches. Choose one reader for each pipe.

* Send with [sendMessage()](/process/process_pool?id=sendmessage) and receive in [Message](/process/process_pool?id=on). This works in both synchronous and coroutine modes.
* In a coroutine, obtain a [Swoole\Coroutine\Socket](/coroutine_client/socket) with `$pool->getProcess()->exportSocket()` and handle I/O yourself. Omit the `Message` callback in this case.

## Constants

Constant | Description
---|---
SWOOLE_IPC_NONE | No built-in IPC (default)
SWOOLE_IPC_MSGQUEUE | System [message queue](/learn?id=what-is-ipc) communication
SWOOLE_IPC_SOCKET | Socket communication
SWOOLE_IPC_UNIXSOCK | [UnixSocket](/learn?id=what-is-ipc) communication (v4.4+)
## Coroutine Support

Support for coroutines has been added in version `v4.4.0`, please refer to [Swoole\Process\Pool::__construct](/process/process_pool?id=__construct) for more information.
## Usage Example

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
## Methods
### __construct()

```php
Swoole\Process\Pool->__construct(int $worker_num, int $ipc_type = SWOOLE_IPC_NONE, int $msgqueue_key = 0, bool $enable_coroutine = false)
```

`$worker_num` sets the number of workers. IDs range from `0` to `$worker_num - 1`. A nonpositive count or failure to allocate space for all workers throws `Swoole\Exception`. Creating a second pool or combining a pool with a `Server` in the same process throws `Error`.

`$ipc_type` | Usage | Supports `$enable_coroutine = true`
---|---|---
`SWOOLE_IPC_NONE` | Default. Run tasks in `WorkerStart` and omit `Message` | Yes
`SWOOLE_IPC_UNIXSOCK` | Exchange datagrams between workers using Unix sockets | Yes
`SWOOLE_IPC_MSGQUEUE` | A `$msgqueue_key` of `0` creates a private queue. Values outside the system `key_t` range throw `Swoole\Exception` | No
`SWOOLE_IPC_SOCKET` | Call [listen()](/process/process_pool?id=listen) to accept client connections | No

Enabling coroutines with an incompatible IPC mode in the constructor or `set()` throws `Error`. Once enabled, you can use coroutine APIs in `WorkerStart`. Without a `Message` callback or pending events, the worker exits when `WorkerStart` returns. A running manager will restart it.

The two workers below exchange messages over opposite ends of a socket pair and then shut down the pool.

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

Configure the pool before `start()`. This method also accepts global, coroutine and asynchronous I/O options.

```php
Swoole\Process\Pool->set(array $settings): void
```

Option | Default | Description
---|---|---
`enable_coroutine` | `false` | Inherits the constructor setting. An explicit change revalidates the IPC mode
`enable_message_bus` | `false` | Split and reassemble Unix socket messages with the message bus
`max_package_size` | `2097152` | Receive limit in bytes. Negative values throw `Swoole\Exception`. Zero becomes `1`. The upper bound is `UINT32_MAX`
`max_wait_time` | `3` | Seconds to wait for workers to exit on reload or shutdown. Clamped to `0` through `UINT32_MAX`. Zero disables forced termination on timeout

The effect of `max_package_size` depends on the IPC mode.

* `SWOOLE_IPC_SOCKET` closes the connection if the length header indicates an oversized message.
* `SWOOLE_IPC_UNIXSOCK` truncates oversized messages by default. With the message bus enabled, a reassembled message may exceed this size. See [sendMessage()](/process/process_pool?id=sendmessage).
* `SWOOLE_IPC_MSGQUEUE` uses a separate receive limit and ignores this option.

### on()

```php
Swoole\Process\Pool->on(string $name, callable $callback): bool
```

Event names are case-insensitive. Registration returns `true` on success. An unknown event emits a warning and returns `false`. Registering after startup emits a warning and returns `false`.

Event | Callback arguments | When it runs
---|---|---
`Start` | `$pool` | The manager starts
`WorkerStart` | `$pool, $workerId` | A worker starts. Read its ID and PID from `$pool->workerId` and `$pool->workerPid`
`Message` | `$pool, $data` | A worker receives a message as a string
`WorkerExit` | `$pool, $workerId` | The event loop is draining in coroutine mode. Cleanup must tolerate multiple calls
`WorkerStop` | `$pool, $workerId` | A worker stops normally. Forced termination may skip this callback
`Shutdown` | `$pool` | The manager shuts down the pool

!> Registering `Message` with `SWOOLE_IPC_NONE` immediately throws `Swoole\Exception`. Registering `WorkerExit` without coroutine support causes `start()` to throw `Swoole\Exception`.

In this synchronous example, worker 0 sends a message to worker 1. The manager prints `start` at startup and `shutdown` at shutdown.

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

Only available with `SWOOLE_IPC_SOCKET`. Call it once before `start()`. The `$backlog` argument sets the pending connection queue length. Specify a port for TCP or an absolute path prefixed with `unix:` for a Unix socket.

Returns `true` on success. A second call, a call after startup or an incompatible IPC mode produces a warning and returns `false`. Check the result before starting the pool.

Each connection handles one request. Prefix the payload with its length as a four-byte integer in network byte order. See [write()](/process/process_pool?id=write) for a complete client and server.

```php
$msg = 'hello';
$packet = pack('N', strlen($msg)) . $msg;
```

The snippet assumes `$pool` was created with `SWOOLE_IPC_SOCKET`. For a Unix socket, replace the TCP call with `$pool->listen('unix:/tmp/php.sock')`.

```php
if (!$pool->listen('127.0.0.1', 8089)) {
    throw new RuntimeException('Cannot listen on port 8089');
}
```

### write()

Write data to the other end, it can only be used when `$ipc_mode` is `SWOOLE_IPC_SOCKET`.

```php
Swoole\Process\Pool->write(string $data): bool
```

Returns `true` on success or `false` for an empty string. An incompatible IPC mode emits a warning and returns `false`.

!> This method is a memory operation, with no `IO` consumption. The data sending operation is synchronous and blocking `IO`.

* **Parameters**

  * **`string $data`**
    * **Description**: The data content to be written. Multiple calls to `write` are allowed. The underlying system will write all the data to the `socket` after the `onMessage` function exits, and then `close` the connection.
    * **Default value**: None
    * **Other values**: None

* **Usage examples**

  * **Server side**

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

  * **Client side**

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

Send `$data` to the worker with the zero-based ID `$dst_worker_id`. Use the worker ID rather than its PID. Returns `true` on success or `false` on failure. An inactive pool, an IPC mode other than `SWOOLE_IPC_UNIXSOCK` or an out-of-range ID emits a warning and returns `false`.

Save as `pool.php`. Run `php pool.php` and `php pool.php --bus` separately to compare the received lengths (2048 and 6000 bytes).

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

The manager blocks while it reaps and restarts workers. A normal shutdown returns `null`. Startup can fail with `false`. Starting an already running pool emits a warning and returns `false`. Register `WorkerStart` or `Message` before starting. Missing required callbacks can cause a fatal error.

* The manager reloads workers one at a time on `SIGUSR1`. On `SIGTERM`, it stops spawning workers and asks existing workers to exit.
* In a custom synchronous loop, handle termination with `pcntl_signal()` and `pcntl_signal_dispatch()`. In coroutine mode, use [Process::signal()](/process/process?id=signal).

This example requires the `pcntl` and `redis` extensions and a local Redis server. Run `redis-cli LPUSH pool:jobs hello` in another terminal. The worker prints `hello`. Send `SIGTERM` to the printed manager PID to stop the pool.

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

The one-second `brPop()` timeout lets the worker dispatch signals even when the queue is empty. Allow enough time in `max_wait_time` to finish the current job and clean up.

### stop()

```php
Swoole\Process\Pool->stop(): void
```

Request that the current worker stop. If an event loop is active, the worker's pipe is removed from it. Custom loops must still terminate themselves. Use `shutdown()` to stop the whole pool.

### shutdown()

```php
Swoole\Process\Pool->shutdown(): bool
```

Request shutdown of the entire pool. Returns `true` on success or `false` on failure. Calling it before startup or after shutdown throws `Swoole\Exception`.

### getProcess()

Get the [Swoole\Process](/process/process) object for a worker. Available since `v4.2.0`.

```php
Swoole\Process\Pool->getProcess(int $work_id = -1): Swoole\Process|false
```

In a worker callback, omit the argument or pass a negative value to select the current worker. Objects are cached by worker ID in each process. An inactive pool returns `false`. An ID greater than or equal to the worker count emits a warning and returns `false`.

`exec()` replaces the current worker process image. When the external program exits, the pool starts another worker. Press `Ctrl+C` to stop the pool after testing.

```php
$pool = new Swoole\Process\Pool(1);
$pool->on('WorkerStart', function ($pool, $workerId) {
    $process = $pool->getProcess($workerId);
    $process->exec(PHP_BINARY, ['-r', 'echo PHP_VERSION, PHP_EOL; sleep(30);']);
});
$pool->start();
```
### detach()

Detaches the current Worker process in the process pool from management. The underlying layer will immediately create a new process, and the old process will no longer handle data, leaving the lifecycle management to the application layer.

!> Available in Swoole version >= `v4.7.0`

```php
Swoole\Process\Pool->detach(): bool
```
