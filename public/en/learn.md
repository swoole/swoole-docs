# Basic knowledge
## Four ways to set callback functions

These examples use `Swoole\Http\Server`. Create `$server`, choose one of the four ways to register the `Request` callback, then call `$server->start()`. Visit `http://127.0.0.1:9501/` to see `hello world`.

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1]);
// Register one Request callback here.
$server->start();
```

* **Closure**. Use `use` to capture variables from the surrounding scope.

```php
$message = 'hello world';
$server->on('Request', function ($request, $response) use ($message) {
    $response->end($message);
});
```

* **Static method**. You can also use `'Handler::handle'`.

```php
class Handler
{
    public static function handle($request, $response)
    {
        $response->end('hello world');
    }
}
$server->on('Request', [Handler::class, 'handle']);
```

* **Named function**

```php
function handleRequest($request, $response)
{
    $response->end('hello world');
}
$server->on('Request', 'handleRequest');
```

* **Instance method**

```php
class Handler
{
    public function handle($request, $response)
    {
        $response->end('hello world');
    }
}
$server->on('Request', [new Handler(), 'handle']);
```

## Synchronous IO/Asynchronous IO

Sequential PHP code can handle requests concurrently. What matters is whether the current thread can run other tasks while waiting for I/O.

* A blocking call stalls the entire thread. For example, using a synchronous database client without a hook in a worker can delay other requests.
* A coroutine client suspends the current coroutine while waiting for network data. The event loop can schedule other coroutines and resume the caller when data arrives.

[enable_coroutine](/server/setting?id=enable_coroutine) controls whether the server creates coroutines for the relevant callbacks. [Runtime hooks](/runtime) control which supported PHP operations can yield inside a coroutine. Check the build options and hook flags. For example, `SWOOLE_HOOK_ALL` excludes `SWOOLE_HOOK_MONGODB` by default.

### Convert synchronous IO to asynchronous IO

With [runtime hooks](/runtime) enabled, a coroutine yields while waiting for supported I/O operations. For pollable streams, use [Event](/event) to run a callback when the descriptor becomes ready.

**Watch a file**

This example requires Linux and the PHP `inotify` extension. Use `inotify_add_watch()` to select the file and `Event::add()` to monitor the notification stream. After the temporary file is written and closed, the callback prints `file updated` and removes the listener.

```php
<?php
use Swoole\Event;

$file = tempnam(sys_get_temp_dir(), 'watch-');
$fd = inotify_init();
try {
    if (inotify_add_watch($fd, $file, IN_CLOSE_WRITE) === false) {
        throw new RuntimeException('Cannot watch file');
    }
    stream_set_blocking($fd, false);
    Event::add($fd, function ($fd) {
        foreach (inotify_read($fd) ?: [] as $event) {
            if ($event['mask'] & IN_CLOSE_WRITE) {
                echo "file updated\n";
                Event::del($fd);
                break;
            }
        }
    });
    file_put_contents($file, 'hello');
    Event::wait();
} finally {
    fclose($fd);
    unlink($file);
}
```

**Send a message from a user process**

A user process added with [addProcess()](/server/methods?id=addprocess) can send data to a worker with [sendMessage()](/server/methods?id=sendmessage). Here a timer sends a single message. The worker prints `hello` in `PipeMessage` and shuts down the server.

```php
<?php
use Swoole\Process;
use Swoole\Server;
use Swoole\Timer;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 1]);
$server->on('Receive', function (Server $server, int $fd) {
    $server->close($fd);
});
$server->on('PipeMessage', function (Server $server, int $source, string $data) {
    echo $data, PHP_EOL;
    $server->shutdown();
});
$server->addProcess(new Process(function () use ($server) {
    Timer::after(100, function () use ($server) {
        if (!$server->sendMessage('hello', 0)) {
            $server->shutdown();
        }
    });
    Timer::after(3000, function () use ($server) {
        $server->shutdown();
    });
    Swoole\Event::wait();
}));
$server->start();
```

Avoid a tight send loop. The pipe buffer can fill if the receiver falls behind. Check the send result and limit retries. For task workers, [task_enable_coroutine](/server/setting?id=task_enable_coroutine) controls coroutine support.

## What is EventLoop

The so-called `EventLoop`, also known as event loop, can be simply understood as `epoll_wait`, which adds all handles (fds) of events to `epoll_wait`, including events like readable, writable, error, etc.

The corresponding process is blocked on the `epoll_wait` kernel function. When an event occurs (or times out), the `epoll_wait` function will end the blocking and return the result, triggering the corresponding PHP function callback, for example, when receiving data from a client, it calls back the `onReceive` callback function.

When a large number of fds are placed in `epoll_wait` and many events occur simultaneously, the `epoll_wait` function will sequentially call the corresponding callback functions when it returns, which is called a round of event loop, namely IO multiplexing. Then it will block again to call `epoll_wait` for the next round of event loop.
## TCP Packet Boundary Issue

TCP provides an ordered byte stream. One write may take several reads, and one read may contain multiple writes, even with a single client. Both peers need a framing convention. Swoole has built-in parsers for HTTP, WebSocket and MQTT. Custom protocols commonly use one of the following approaches.

**Delimiter-based framing**

In the following snippets, `$server` and `$client` are instances of `Swoole\Server` and `Swoole\Client` respectively. Apply the settings before starting the server and connecting the client. Terminate each message with `\r\n` and keep this sequence out of the payload.

```php
$settings = ['open_eof_split' => true, 'package_eof' => "\r\n"];
$server->set($settings);
$client->set($settings);
```

`open_eof_split` searches for each delimiter. Writing `"hello\r\nworld\r\n"` produces two messages. Each received message includes the delimiter.

```php
$settings = ['open_eof_check' => true, 'package_eof' => "\r\n"];
$server->set($settings);
$client->set($settings);
```

`open_eof_check` checks only the end of the buffer. A single `Receive` callback may contain several messages. This works for protocols that wait for a response before sending another request. Choose one of the two settings.

**Fixed header and variable payload**

The next example uses an unsigned two-byte big-endian payload length at offset `0`. The payload begins at offset `2`. The maximum payload is `65535` bytes and the maximum frame is `65537` bytes.

```php
$server->set([
    'open_length_check' => true,
    'package_max_length' => 65537,
    'package_length_type' => 'n',
    'package_length_offset' => 0,
    'package_body_offset' => 2,
]);
```

When the client sends `pack('n', 5) . 'hello'`, the `Receive` callback receives seven bytes including the header. Check the payload length before packing to avoid truncating out-of-range values. See [open_length_check](/server/setting?id=open_length_check).

## What is IPC

There are many ways for inter-process communication (IPC) between two processes on the same host. Swoole uses 2 methods: `Unix Socket` and `sysvmsg`. Below are the introductions for each:

- **Unix Socket**  

    Also known as UNIX Domain Socket, abbreviated as `UDS`, it uses socket API (socket, bind, listen, connect, read, write, close, etc.). Unlike TCP/IP, it does not require specifying an IP and port; instead, it is represented by a filename (e.g., `/tmp/php-fcgi.sock` between FPM and Nginx). UDS is a Linux kernel implementation for full in-memory communication without any IO overhead. In a test of 1 process writing and 1 process reading, each transferring 1024 bytes of data, 1 million communications only take 1.02 seconds. It is very powerful and the default IPC method used in Swoole.

    * **`SOCK_STREAM` and `SOCK_DGRAM`**  

        - There are two types of UDS communication in Swoole: `SOCK_STREAM` and `SOCK_DGRAM`, which can be simplified as the difference between TCP and UDP. When using `SOCK_STREAM`, the [TCP packet boundary problem](/learn?id=tcp-packet-boundary-issue) still needs to be considered.
        - When using `SOCK_DGRAM`, the TCP packet boundary problem is not a concern. Each data sent via `send()` is boundary-preserving, meaning the size of data sent is the size received, with no issues of packet loss or disorder during transmission. The order of `send` writes and `recv` reads is completely consistent. Successful `send` guarantees successful `recv`.

    For IPC with small data transmissions, `SOCK_DGRAM` is very suitable. Due to the maximum 64k limit of each IP packet, when using `SOCK_DGRAM` for IPC, single data transmission cannot exceed 64k. Also, if the receiving speed is too slow and the OS buffer becomes full, packets may be dropped since UDP allows packet loss. Adjusting the buffer size accordingly is essential.

- **sysvmsg**
     
    This refers to the `message queue` provided by Linux. This IPC method uses a filename as a key for communication. It is not very flexible and is not widely used in practical projects.

    * **This IPC method is only useful in two scenarios:**

        - Preventing data loss: If the entire service crashes, the messages in the queue remain intact and can be consumed upon restarting. However, there is still a risk of dirty data.
        - External message delivery: For example, in Swoole, Worker processes can deliver tasks to Task processes via message queues, third-party processes can also deliver tasks to the queue for the Task to process, and even manually adding messages to the queue from the command line is possible.

## Server processes and threads :id=diff-process

### Master Process

* The Master process is a multi-threaded process, refer to [Process/Thread Structure Diagram](/server/init?id=process-structure)
### Reactor Thread

* The Reactor thread is a thread created in the Master process.
* It is responsible for maintaining client TCP connections, handling network IO, managing protocols, and sending/receiving data.
* It does not execute any PHP code.
* It buffers, concatenates, and splits the data sent by TCP clients into complete request data packets.
### Worker Process

* Receive request data packets delivered by the `Reactor` thread and execute `PHP` callback functions to process the data
* Generate response data and send it to the `Reactor` thread, which in turn sends it to the `TCP` client
* Can operate in asynchronous non-blocking mode or synchronous blocking mode
* The `Worker` runs as multiple processes
### TaskWorker Process

* Receives tasks delivered by the `Worker` process via Swoole\Server->task/taskwait/taskCo/taskWaitMulti methods.
* Processes tasks and returns the result data to the `Worker` process (using Swoole\Server->finish).
* Operates in **synchronous blocking** mode.
* The `TaskWorker` runs in multiple processes. [Task full example](/start/start_task)
### Manager Process

* Responsible for creating/recycling `worker`/`task` processes

The relationship between them can be understood as `Reactor` being `nginx`, and `Worker` being `PHP-FPM`. The `Reactor` thread asynchronously processes network requests in parallel, and then forwards them to the `Worker` process for handling. Communication between `Reactor` and `Worker` is done through [unixSocket](/learn?id=what-is-ipc).

In applications using `PHP-FPM`, tasks are often asynchronously dispatched to queues like `Redis`, and some `PHP` processes are started in the background to handle these tasks asynchronously. The `TaskWorker` provided by `Swoole` is a more complete solution that integrates task dispatching, queues, and management of `PHP` task processing processes into one. By using the provided low-level `API`, asynchronous task processing can be easily implemented. Additionally, `TaskWorker` can return a result feedback to the `Worker` after the task is completed.

The `Reactor`, `Worker`, and `TaskWorker` of `Swoole` can be closely combined to provide more advanced usage.

A more colloquial analogy would be, if a `Server` is a factory, then `Reactor` is sales, receiving customer orders. `Worker` is the worker, who, when receiving an order from sales, works to produce what the customer wants. And `TaskWorker` can be understood as administrative staff, who can help `Worker` with miscellaneous tasks, allowing `Worker` to focus on their work.

As shown in the diagram:

![process_demo](_images/server/process_demo.png)
## Server operation modes :id=introduction-to-the-two-operation-modes-of-server

The third argument to the `Swoole\Server` constructor selects [SWOOLE_BASE](/learn?id=swoole_base), [SWOOLE_PROCESS](/learn?id=swoole_process) or, in a thread-enabled build, [SWOOLE_THREAD](/learn?id=swoole_thread).

### SWOOLE_PROCESS

In SWOOLE_PROCESS mode, all client TCP connections of the `Server` are established with the main process, which has a complex internal implementation involving a lot of inter-process communication and process management mechanisms. This mode is suitable for scenarios with very complex business logic. Swoole provides comprehensive process management and memory protection mechanisms in this mode. Even in cases of very complex business logic, it can operate stably for long periods.

Swoole provides `Buffer` functionality in the Reactor thread to handle a large number of slow connections and malicious clients sending data byte by byte.
#### Advantages of process mode:

* The connection and data request transmission are separate, which prevents imbalance in the `Worker` process due to varying data volumes in different connections.
* When a fatal error occurs in a `Worker` process, the connection will not be disconnected.
* Single connection concurrency can be implemented, maintaining only a few `TCP` connections, and requests can be processed concurrently in multiple `Worker` processes.
#### Disadvantages of Process Mode:

* There is an overhead of `2` times IPC. `Master` process and `Worker` process need to communicate using [unixSocket](/learn?id=what-is-ipc)
* `SWOOLE_PROCESS` does not support PHP ZTS. In this case, you can only use `SWOOLE_BASE` or set [single_thread](/server/setting?id=single_thread) to true
### SWOOLE_BASE

The SWOOLE_BASE mode is a traditional asynchronous non-blocking `Server`. It is completely identical to programs like `Nginx` and `Node.js`.

The [worker_num](/server/setting?id=worker_num) parameter is still valid for the `BASE` mode, and will start multiple `Worker` processes.

When a TCP connection request comes in, all worker processes compete for this connection, and eventually one worker process successfully establishes a TCP connection with the client, and all data transmission and reception of this connection are directly communicated with this worker, bypassing the main process's Reactor thread forwarding.

- In `BASE` mode, there is no `Master` process role, only a [Manager](/learn?id=manager-process) process role.
- Each `Worker` process simultaneously assumes responsibilities of both the [Reactor](/learn?id=reactor-thread) thread in SWOOLE_PROCESS mode and the `Worker` process.
- In `BASE` mode, the `Manager` process is optional. When `worker_num=1` is set and neither the `Task` nor `MaxRequest` features are used, a single `Worker` process will be created directly at the bottom layer without creating a `Manager` process.
#### Advantages of BASE mode:

* BASE mode has no IPC overhead, hence better performance
* BASE mode code is simpler and less prone to errors
#### Disadvantages of the BASE mode:

* TCP connections are maintained in the Worker process, so when a Worker process fails, all connections within that Worker will be closed.
* A small number of TCP long connections cannot utilize all Worker processes.
* TCP connections are bound to Workers. In applications with long connections where some connections have large data volume, the Worker process where these connections exist will have a very high load. However, connections with small data volume will lead to low load on the Worker process, resulting in an imbalance across different Worker processes.
* If there are blocking operations in callback functions, the server will degrade to synchronous mode, which can lead to the TCP backlog queue being filled up.
#### Applicable scenarios of BASE mode:

If there is no need for interaction between client connections, the `BASE` mode can be used. Examples include `Memcache`, `HTTP` servers, etc.
#### Restrictions of the BASE mode:

In the `BASE` mode, [Server methods](/server/methods) other than [send](/server/methods?id=send) and [close](/server/methods?id=close) **do not support** cross-process execution.

!> In the v4.5.x version, only the `send` method supports cross-process execution in the `BASE` mode; in the v4.6.x version, only the `send` and `close` methods support it.
### SWOOLE_THREAD

Since `v6.0`, multiple worker threads can run in one process. This mode requires PHP built with `--enable-zts` and Swoole built with `--enable-swoole-thread`. Use `defined('SWOOLE_THREAD')` to check whether the extension provides the constant.

* [worker_num](/server/setting?id=worker_num) sets the number of worker threads. Each thread has its own PHP execution environment and must load code and initialize variables independently.
* Threads can run in parallel and each thread can use coroutines. Use objects that support thread transfer to share data. See [Swoole\Thread](/thread/thread).
* All threads share one process. A native crash affects the whole service. Plan for process monitoring and restarts.

## What are the differences between Process, Process Pool, and UserProcess :id=process-diff

### Process

[Process](/process/process) is the process management module provided by Swoole, used to replace PHP's `pcntl`.

* It can easily achieve inter-process communication.
* Supports redirecting standard input and output, so that in the child process, `echo` will not print to the screen but will write to the pipe. Reading keyboard input can be redirected to read data from the pipe.
* Provides the [exec](/process/process?id=exec) interface, the created process can execute other programs, and it can easily communicate with the original `PHP` parent process.

!> The `Process` module cannot be used in coroutine environment. You can use `runtime hook`+`proc_open` to achieve it. Refer to [Coroutine Process Management](/coroutine/proc_open).
### Process\Pool

[Process\Pool](/process/process_pool) encapsulates the process management module of the server into a PHP class, supporting the use of Swoole's process manager in PHP code.

In practical projects, it is often necessary to write long-running scripts, such as multi-process queue consumers based on `Redis`, `Kafka`, `RabbitMQ`, multi-process crawlers, and so on. Developers need to use the `pcntl` and `posix` related extension libraries to implement multi-process programming. However, developers also need to have a deep understanding of Linux system programming, otherwise problems are likely to occur. Using the process manager provided by Swoole can greatly simplify the work of programming multi-process scripts.

- Ensure the stability of working processes;
- Support signal processing;
- Support message queue and `TCP-Socket` message delivery functions;
### UserProcess

`UserProcess` is a user-defined working process added using [addProcess](/server/methods?id=addprocess). It is typically used to create a special working process for monitoring, reporting, or other specific tasks.

Although `UserProcess` is managed by the [Manager process](/learn?id=manager-process), it is relatively independent compared to the [Worker process](/learn?id=worker-process) and is designed for executing custom functions.
