# Events

This section will introduce all of Swoole's callback functions. Each callback function is a PHP function corresponding to an event.
## onStart

?> **This function is called in the main thread of the master process after the server starts**

```php
function onStart(Swoole\Server $server);
```

  * **Parameters** 

    * **`Swoole\Server $server`**
      * **Function**: Swoole\Server object
      * **Default value**: None
      * **Other values**: None

* **Before this event, the `Server` has performed the following operations**
   
    * Manager processes are created upon startup
    * Worker processes are created upon startup
    * All TCP/UDP/Unix sockets are being listened to, but not accepting connections and requests yet
    * Timers are being listened to

* **Next steps to be executed**
   
    * The main [Reactor](/learn?id=reactor-thread) starts receiving events, and clients can `connect` to the `Server`

**In the `onStart` callback, only `echo`, log printing, and process name modification are allowed. No other operations should be executed (server-related functions cannot be called at this point as the service is not yet ready). The `onWorkerStart` and `onStart` callbacks are executed in parallel in different processes, with no specific order.**

You can save the values of `$server->master_pid` and `$server->manager_pid` to a file in the `onStart` callback. This allows you to write a script that sends signals to these two `PID`s to implement shutdown and restart operations.

The `onStart` event is called in the main thread of the `Master` process.

!> Global resource objects created in `onStart` cannot be used in the `Worker` process because when `onStart` is called, the `Worker` process has already been created.  
The newly created object is within the main process, and the `Worker` process cannot access this memory area.  
Therefore, the code for creating global objects needs to be placed before `Server::start`; a typical example is [Swoole\Table](/memory/table?id=complete-example).

* **Security warning**

In the `onStart` callback, you can use asynchronous and coroutine APIs, but be aware that this may conflict with `dispatch_func` and `package_length_func`. **Do not use them simultaneously**.

Do not start a timer in `onStart`. If `Swoole\Server::shutdown()` is executed in the code, the program may not exit due to a timer always being in execution.

No client connections will be accepted by the server program until after the `return` statement in the `onStart` callback, so sync blocking functions can be safely used.

* **BASE mode**

In [SWOOLE_BASE](/learn?id=swoole_base) mode, there is no `master` process, so the `onStart` event does not exist. Do not use the `onStart` callback function in `BASE` mode.

```
WARNING swReactorProcess_start: The onStart event with SWOOLE_BASE is deprecated
```
## onBeforeShutdown

?> **This event occurs `before` the `Server` normal shutdown** 

!> Available in Swoole version >= `v4.8.0`. Coroutine API can be used in this event.

```php
function onBeforeShutdown(Swoole\Server $server);
```


* **Parameters**

    * **`Swoole\Server $server`**
        * **Description**：Swoole\Server object
        * **Default value**：N/A
        * **Other values**：N/A
## onShutdown

?> **This event occurs when the `Server` is shutting down normally**

```php
function onShutdown(Swoole\Server $server);
```

  * **Parameters**

    * **`Swoole\Server $server`**
      * **Function**: Swoole\Server object
      * **Default Value**: none
      * **Other values**: none

  * **`Swoole\Server` has performed the following actions before this event**

    * All Reactor threads, `HeartbeatCheck` thread, `UdpRecv` thread have been closed
    * All `Worker` processes, [Task processes](/learn?id=taskworker-process), [User processes](/server/methods?id=addprocess) have been closed
    * All `TCP/UDP/UnixSocket` listening ports have been closed
    * The main Reactor has been closed

  !> Forcibly killing the process will not trigger `onShutdown`, such as `kill -9`  
  Use `kill -15` to send the `SIGTERM` signal to the main process in order to terminate according to the normal process flow  
  Pressing `Ctrl+C` in the command line will immediately stop the program, and `onShutdown` will not be called at the lower level

  * **Notes**

  !> Do not call any asynchronous or coroutine-related `API` in `onShutdown`, as all event loop facilities have been destroyed when `onShutdown` is triggered;  
There is no longer a coroutine environment at this point. If developers need to use coroutine-related `API`, they need to manually call `Co\run` to create a [coroutine container](/coroutine?id=what-is-a-coroutine-container).
## onWorkerStart

Called when each event worker or task worker starts, including replacements after a reload or abnormal exit. Its order relative to `onStart` is unspecified.

```php
function onWorkerStart(Swoole\Server $server, int $workerId);
```

The `$workerId` argument matches [$server->worker_id](/server/properties?id=worker_id). Check `$server->taskworker` to distinguish task workers from event workers and use `getmypid()` for the OS PID. This snippet sets the process title.

```php
$server->on('WorkerStart', function (Swoole\Server $server, int $workerId) {
    $role = $server->taskworker ? 'task' : 'event';
    swoole_set_process_name("php $role worker $workerId");
});
```

* In process mode, load application files here if they must be refreshed by [reload()](/server/methods?id=reload). Files loaded before startup are not refreshed by a worker reload.
* [enable_coroutine](/server/setting?id=enable_coroutine) controls whether this callback runs in a coroutine in event workers. Task workers use [task_enable_coroutine](/server/setting?id=task_enable_coroutine).

## onWorkerStop

?> **This event occurs when the `Worker` process terminates. Resources allocated by the `Worker` process can be reclaimed in this function.**

```php
function onWorkerStop(Swoole\Server $server, int $workerId);
```

  * **Parameters**

    * **`Swoole\Server $server`**
      * **Description**: Swoole\Server object
      * **Default**: None
      * **Other values**: None

    * **`int $workerId`**
      * **Description**: `Worker` process `id` (not the process PID)
      * **Default**: None
      * **Other values**: None

  * **Note**

    !> -Processes that end abnormally, such as being forcefully `killed`, fatal errors, or `core dump`, will not execute the `onWorkerStop` callback function.  
    -Do not call any asynchronous or coroutine related `API` in `onWorkerStop`. The underlying event loop facilities have already been destroyed when `onWorkerStop` is triggered.
## onWorkerExit

?> Only valid when the [reload_async](/server/setting?id=reload_async) feature is enabled. See [How to restart the service correctly](/question/use?id=how-to-properly-restart-the-swoole-service)

```php
function onWorkerExit(Swoole\Server $server, int $workerId);
```

* **Parameters**

  * **`Swoole\Server $server`**
    * **Description**: Swoole\Server object.
    * **Default**: None
    * **Other values**: None

  * **`int $workerId`**
    * **Description**: `Worker` process ID (not PID of the process)
    * **Default**: None
    * **Other values**: None

* **Notes**

  !> - If the `Worker` process does not exit, `onWorkerExit` will continue to trigger.
  - `onWorkerExit` will be triggered within the `Worker` process; if there is an [event loop](/learn?id=what-is-eventloop) in the [Task process](/learn?id=taskworker-process), it will also trigger.
  - In `onWorkerExit`, try to remove/close asynchronous `Socket` connections as much as possible. Once the underlying system detects that the number of event listener handles in the [event loop](/learn?id=what-is-eventloop) is `0`, the process exits.
  - When there are no event handles listening in the process, this function will not be called upon process termination.
  - The `onWorkerStop` event callback will only be executed after the `Worker` process exits.
## onConnect

?> **Callback in the worker process when a new connection is established.**

```php
function onConnect(Swoole\Server $server, int $fd, int $reactorId);
```

  * **Parameters** 

    * **`Swoole\Server $server`**
      * **Description**: Swoole\Server object
      * **Default**: None
      * **Other values**: None

    * **`int $fd`**
      * **Description**: Session ID of the connection
      * **Default**: None
      * **Other values**: None

    * **`int $reactorId`**
      * **Description**: ID of the Reactor thread where the connection is
      * **Default**: None
      * **Other values**: None

  * **Note**

    !> `onConnect/onClose` callbacks occur in the Worker process, not the main process.  
    For the `UDP` protocol, there is only the [onReceive](/server/events?id=onreceive) event, no `onConnect/onClose` events.

    * **[dispatch_mode](/server/setting?id=dispatch_mode) = 1/3**

      * In this mode, `onConnect/onReceive/onClose` may be delivered to different processes. Connection-related `PHP` object data cannot be initialized in the [onConnect](/server/events?id=onconnect) callback, and data cannot be cleaned up in [onClose](/server/events?id=onclose).
      * `onConnect/onReceive/onClose` may execute concurrently, which may lead to exceptions.
## onReceive

?> **This function is called back when data is received, in the `worker` process.**

```php
function onReceive(Swoole\Server $server, int $fd, int $reactorId, string $data);
```

  * **Parameters** 

    * **`Swoole\Server $server`**
      * **Functionality**: Swoole\Server object
      * **Default value**: None
      * **Other values**: None

    * **`int $fd`**
      * **Functionality**: Session ID of the connection
      * **Default value**: None
      * **Other values**: None

    * **`int $reactorId`**
      * **Functionality**: `ID` of the [Reactor](/learn?id=reactor-thread) thread where the TCP connection resides
      * **Default value**: None
      * **Other values**: None

    * **`string $data`**
      * **Functionality**: Data content received, may be text or binary content
      * **Default value**: None
      * **Other values**: None

  * **Regarding packet integrity under the `TCP` protocol, refer to [TCP packet boundary issue](/learn?id=tcp-packet-boundary-issue)**

    * Using configured settings such as `open_eof_check/open_length_check/open_http_protocol` provided by the underlying layer can ensure the integrity of data packets
    * Without using underlying protocol processing, analyze data, merge/split data packets in PHP code after [onReceive](/server/events?id=onreceive) event.

    For example: In the code, you can add a `$buffer = array()`, use `$fd` as a `key` to store context data. Each time data is received, concatenate strings, `$buffer[$fd] .= $data`, and then check if `$buffer[$fd]` string forms a complete data packet.

    By default, the same `fd` will be allocated to the same `Worker`, so data can be concatenated. When using `dispatch_mode = 3`, request data is preemptive, and data from the same `fd` might be assigned to different processes, thus the previously mentioned data packet concatenation method cannot be used.

**Multiple listeners**

An additional port inherits the primary port’s protocol by default. On an HTTP server, registering `Receive` alone does not switch the new port to plain TCP. Disable HTTP parsing explicitly with [Port->set()](/server/port?id=set-network-protocol). Port `9501` below serves HTTP and port `9502` echoes TCP data.

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1]);
$port = $server->listen('127.0.0.1', 9502, SWOOLE_SOCK_TCP);
if ($port === false) {
    throw new RuntimeException('Cannot add TCP port');
}
$port->set(['open_http_protocol' => false]);
$port->on('Receive', function ($server, $fd, $reactorId, $data) {
    $server->send($fd, $data);
});
$server->on('Request', function ($request, $response) {
    $response->end('HTTP');
});
$server->start();
```

Without framing, a read may contain part of a message or several messages. With framing enabled, [package_max_length](/server/setting?id=package_max_length) limits the size of each complete frame.

## onPacket

?> **Callback this function when receiving `UDP` data packets, it occurs in the `worker` process.**

```php
function onPacket(Swoole\Server $server, string $data, array $clientInfo);
```

  * **Parameters**

    * **`Swoole\Server $server`**
      * **Function**: Swoole\Server object
      * **Default value**: none
      * **Other values**: none

    * **`string $data`**
      * **Function**: The received data content, which can be text or binary content
      * **Default value**: none
      * **Other values**: none

    * **`array $clientInfo`**
      * **Function**: Client information including `address/port/server_socket` and other client information data, [see UDP server](/start/start_udp_server)
      * **Default value**: none
      * **Other values**: none

  * **Note**

    !> When the server listens on both `TCP/UDP` ports, receiving data of the `TCP` protocol will trigger [onReceive](/server/events?id=onreceive) callback; receiving `UDP` data packets will trigger the `onPacket` callback. The automatic protocol handling set by the server, such as `EOF` or `Length`, ([see TCP data packet boundary problem](/learn?id=tcp-packet-boundary-issue)), is invalid for the `UDP` port because `UDP` packets themselves have message boundaries and do not require additional protocol processing.
## onClose

The event worker can receive a `Close` notification when a connection closes. The `$fd` argument is the session ID. When PHP code calls `close()`, `$reactorId` is `-1`. With [event_object](/server/setting?id=event_object) enabled, the callback receives an [Event](/server/event_class) instead.

```php
function onClose(Swoole\Server $server, int $fd, int $reactorId);
```

Since `v6.3.0`, after an explicit [close()](/server/methods?id=close), PHP continues until it returns or yields to the event loop. Only then does `onClose` run. For peer disconnects the event loop handles the notification directly. Neither case nests this callback inside `send()` or `close()`.

* On a peer disconnect, connection information is usually still available in the callback. After a server-initiated close the session may already have been retired, so [getClientInfo()](/server/methods?id=getclientinfo) can return `false`. Save any required data beforehand.
* Release application resources in the callback without closing the connection again. Some [dispatch_mode](/server/setting?id=dispatch_mode) strategies disable connection events by default. See [enable_unsafe_event](/server/setting?id=enable_unsafe_event).

This snippet uses the default callback arguments.

```php
$server->on('Close', function (Swoole\Server $server, int $fd, int $reactorId) {
    $info = $server->getClientInfo($fd);
    $address = $info === false ? 'unavailable' : $info['remote_ip'];
    echo "closed $fd $address\n";
});
```

## onTask

Handle a task submitted by [task()](/server/methods?id=task), [taskwait()](/server/methods?id=taskwait) or a batch method in a task worker. The default callback takes four arguments.

```php
function onTask(Swoole\Server $server, int $task_id, int $src_worker_id, mixed $data);
```

* `$task_id` identifies the task. In 6.3.3, workers in a server allocate IDs from a shared counter.
* `$src_worker_id` identifies the submitting worker. Use `$server->worker_id` for the worker executing the task.
* `$data` is the submitted payload.

With [task_use_object](/server/setting?id=task_use_object), [task_enable_coroutine](/server/setting?id=task_enable_coroutine) or [event_object](/server/setting?id=event_object) enabled, the callback receives a [Swoole\Server\Task](/server/task_class) object.

```php
$server->on('Task', function (Swoole\Server $server, Swoole\Server\Task $task) {
    $task->finish(['id' => $task->id, 'data' => $task->data]);
});
```

In a synchronous `onTask` callback, returning a non-null value sends the result automatically. With `task_enable_coroutine` enabled, a return value alone sends no result. Call `$task->finish()`. If a task worker exits abnormally, its current task may be lost.

## onFinish

Runs in the event worker when an asynchronous task returns a result. The `$task_id` matches the return value of `task()` and `$data` contains the result.

```php
function onFinish(Swoole\Server $server, int $task_id, mixed $data)
```

* With `event_object` enabled, the second argument is a [TaskResult](/server/taskresult_class). Neither `task_use_object` nor `task_enable_coroutine` alone changes the arguments of `onFinish`.
* A completion callback supplied to `task()` receives the result with the same arguments as `onFinish`. The methods `taskwait()`, `taskWaitMulti()` and `taskCo()` return results directly. These paths bypass the global `onFinish` callback.

## onPipeMessage

When a working process receives a message sent by `$server->sendMessage()` trigger the `onPipeMessage` event. Both `worker` and `task` processes may trigger the `onPipeMessage` event.

```php
function onPipeMessage(Swoole\Server $server, int $src_worker_id, mixed $message);
```

  * **Parameters** 

    * **`Swoole\Server $server`**
      * **Function**：Swoole\Server object
      * **Default Value**：None
      * **Other values**：None

    * **`int $src_worker_id`**
      * **Function**：From which `Worker` process the message comes
      * **Default Value**：None
      * **Other values**：None

    * **`mixed $message`**
      * **Function**：Message content, can be any PHP type
      * **Default Value**：None
      * **Other values**：None
## onWorkerError

?> **This function will be called in the Manager process when a Worker/Task process encounters an exception.**

!> This function is mainly used for alerting and monitoring. Once an Worker process exits abnormally, it may be due to a fatal error or a process core dump. Record logs or send alert messages to prompt developers to take appropriate actions.

```php
function onWorkerError(Swoole\Server $server, int $worker_id, int $worker_pid, int $exit_code, int $signal);
```

  * **Parameters** 

    * **`Swoole\Server $server`**
      * **Functionality**: Swoole\Server object
      * **Default Value**: None
      * **Other Values**: None

    * **`int $worker_id`**
      * **Functionality**: ID of the exception worker process
      * **Default Value**: None
      * **Other Values**: None

    * **`int $worker_pid`**
      * **Functionality**: PID of the exception worker process
      * **Default Value**: None
      * **Other Values**: None

    * **`int $exit_code`**
      * **Functionality**: Exit status code, ranging from `0` to `255`
      * **Default Value**: None
      * **Other Values**: None

    * **`int $signal`**
      * **Functionality**: Signal of the process exit
      * **Default Value**: None
      * **Other Values**: None

  * **Common Errors**

    * `signal = 11`: Indicates that the Worker process encountered a `segment fault` error, which might trigger a underlying `BUG`. Please collect `core dump` information and `valgrind` memory detection logs, [report this issue to the Swoole development team](/other/issue).
    * `exit_code = 255`: Indicates a `Fatal Error` occurred in the Worker process. Please check the PHP error log, identify the problematic PHP code, and resolve it.
    * `signal = 9`: Indicates the `Worker` was forcefully `Killed` by the system. Check if there was a manual `kill -9` operation. Also, check if there is an `OOM (Out of memory)` in the `dmesg` information.
    * If there is an `OOM`, it may be due to excessive memory allocation. 1. Check the `Server`'s `setting` configuration to see if [socket_buffer_size](/server/setting?id=socket_buffer_size) allocation is too large; 2. Check if a very large [Swoole\Table](/memory/table) memory module was created.
## onManagerStart

?> **This event is triggered when the manager process starts**

```php
function onManagerStart(Swoole\Server $server);
```

  * **Tips**

    * You can modify the manager process's name in this callback function.
    * Before version `4.2.12`, timers could not be added to the `manager` process, tasks could not be dispatched, and coroutines could not be used.
    * Starting from version `4.2.12`, the `manager` process can use timers implemented based on signals for synchronization.
    * The `manager` process can call the [sendMessage](/server/methods?id=sendMessage) interface to send messages to other worker processes.

    * **Startup Sequence**

      * `Task` and `Worker` processes have been created.
      * The status of the `Master` process is unknown because `Manager` and `Master` run in parallel, and the readiness of the `Master` process cannot be confirmed when the `onManagerStart` callback occurs.

    * **BASE Mode**

      * In [SWOOLE_BASE](/learn?id=swoole_base) mode, if the `worker_num`, `max_request`, and `task_worker_num` parameters are set, the underlying system will create a `manager` process to manage worker processes. Consequently, the `onManagerStart` and `onManagerStop` event callbacks will be triggered.
## onManagerStop

?> In `SWOOLE_THREAD` mode since `v6.3.0`, `ManagerStop` waits for event, task and user workers to finish. Set a shared stop flag and wake user workers in [BeforeShutdown](/server/events?id=onbeforeshutdown). Calls to `reload()` from manager callbacks queue work for the manager loop.


?> **Triggered when the manager process ends**

```php
function onManagerStop(Swoole\Server $server);
```

 * **Note**

  * When `onManagerStop` is triggered, it indicates that the `Task` and `Worker` processes have already ended their execution and have been reclaimed by the `Manager` process.
## onBeforeReload

?> This event is triggered before the `Reload` of the Worker process, and the callback is in the Manager process.

```php
function onBeforeReload(Swoole\Server $server);
```

  * **Parameters**

    * **`Swoole\Server $server`**
      * **Description**: Swoole\Server object
      * **Default value**: None
      * **Other values**: None
## onAfterReload

?> This event is triggered after the Worker process `Reload`, and the callback is in the Manager process.

```php
function onAfterReload(Swoole\Server $server);
```

  * **Parameters**

    * **`Swoole\Server $server`**
      * **Description**: Swoole\Server object
      * **Default**: N/A
      * **Other values**: N/A
## Event Execution Order

* All event callbacks occur after `$server->start`.
* The last event when the server shutdown program terminates is `onShutdown`.
* After the server starts successfully, `onStart/onManagerStart/onWorkerStart` will be executed concurrently in different processes.
* `onReceive/onConnect/onClose` are triggered in the `Worker` process.
* When `Worker/Task` processes start/stop, `onWorkerStart/onWorkerStop` is called respectively.
* The `onTask` event only occurs in the [task process](/learn?id=taskworker-process).
* The `onFinish` event only occurs in the `Worker` process.
* The execution order of the `onStart/onManagerStart/onWorkerStart` events is indeterminate.
## Object-oriented Style

Set [event_object](/server/setting?id=event_object) to `true` before `start()`. Each callback below receives `$server` followed by an object containing the event data.

Event | Second argument
---|---
`Connect`, `Receive`, `Close` | [Event](/server/event_class)
`Packet` | [Packet](/server/packet_class)
`PipeMessage` | [PipeMessage](/server/pipemessage_class)
`WorkerError` | [StatusInfo](/server/statusinfo_class)
`Task` | [Task](/server/task_class)
`Finish` | [TaskResult](/server/taskresult_class)

### TCP and asynchronous tasks

Send `hello` to `127.0.0.1:9501`. The worker passes the connection ID and data to a task worker. The completion callback uses the ID from the returned array to send back `HELLO`.

```php
<?php
use Swoole\Server;
use Swoole\Server\Event;
use Swoole\Server\Task;
use Swoole\Server\TaskResult;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 1, 'task_worker_num' => 1, 'event_object' => true]);
$server->on('Connect', function (Server $server, Event $event) {
    echo "connected {$event->fd}\n";
});
$server->on('Receive', function (Server $server, Event $event) {
    $id = $server->task(['fd' => $event->fd, 'body' => $event->data]);
    if ($id === false) {
        $server->close($event->fd);
    }
});
$server->on('Task', function (Server $server, Task $task) {
    $task->finish([$task->data['fd'], strtoupper($task->data['body'])]);
});
$server->on('Finish', function (Server $server, TaskResult $result) {
    [$fd, $body] = $result->data;
    $server->send($fd, $body);
});
$server->on('Close', function (Server $server, Event $event) {
    echo "closed {$event->fd}\n";
});
$server->start();
```

### UDP and inter-process messages

!> On PHP 8.3 with Swoole 6.3.3, populating `Packet::$data` emits a dynamic property deprecation notice. To avoid it, use the default [array form](/server/methods?id=sendto) for UDP.

Send a UDP datagram to `127.0.0.1:9502`. The receiving worker forwards an array of the fields needed for the reply to the other worker, which replies using the original listening socket. The type of `$message->data` depends on the value passed to [sendMessage()](/server/methods?id=sendmessage).

```php
<?php
use Swoole\Server;
use Swoole\Server\Packet;
use Swoole\Server\PipeMessage;

$server = new Server('127.0.0.1', 9502, SWOOLE_PROCESS, SWOOLE_SOCK_UDP);
$server->set(['worker_num' => 2, 'event_object' => true]);
$server->on('Packet', function (Server $server, Packet $packet) {
    $reply = [$packet->address, $packet->port, $packet->data, $packet->server_socket];
    $server->sendMessage($reply, 1 - $server->worker_id);
});
$server->on('PipeMessage', function (Server $server, PipeMessage $message) {
    [$address, $port, $body, $socket] = $message->data;
    echo "from worker {$message->source_worker_id}\n";
    $server->sendto($address, $port, $body, $socket);
});
$server->start();
```

### Abnormal worker exit

Register the following callback before `start()` in the first example to log the failed process’s PID, exit code and terminating signal.

```php
$server->on('WorkerError', function (Swoole\Server $server, Swoole\Server\StatusInfo $info) {
    error_log("worker={$info->worker_id} pid={$info->worker_pid} code={$info->exit_code} signal={$info->signal}");
});
```

## onBufferFull

Triggered at the [high watermark](/server/setting?id=buffer_high_watermark). Since `v6.3.0` the worker event loop defers this callback. Pause writes to that connection until `onBufferEmpty`.

## onBufferEmpty

The worker defers this callback when the output buffer falls to the [low watermark](/server/setting?id=buffer_low_watermark). Since `v6.3.1` reaching that point rearms `onBufferFull` even without an empty callback.
