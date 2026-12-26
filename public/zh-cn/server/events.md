# 事件

此节将介绍所有的Swoole的回调函数，每个回调函数都是一个PHP函数，对应一个事件。

## onStart

?> **启动后在主进程（master）的主线程回调此函数**

```php
function onStart(Swoole\Server $server);
```

  * **参数** 

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

* **在此事件之前`Server`已进行了如下操作**

    * 启动创建完成[Manager 进程](/learn?id=manager进程)
    * 启动创建完成[Worker 子进程](/learn?id=worker进程)
    * 监听所有TCP/UDP/[unixSocket](/learn?id=什么是IPC)端口，但未开始Accept连接和请求
    * 监听了定时器

* **接下来要执行**

    * 主[Reactor](/learn?id=reactor线程)开始接收事件，客户端可以`connect`到`Server`

**`onStart`回调中，仅允许`echo`、打印`Log`、修改进程名称。不得执行其他操作(不能调用`server`相关函数等操作，因为服务尚未就绪)。`onWorkerStart`和`onStart`回调是在不同进程中并行执行的，不存在先后顺序。**

可以在`onStart`回调中，将`$server->master_pid`和`$server->manager_pid`的值保存到一个文件中。这样可以编写脚本，向这两个`PID`发送信号来实现关闭和重启的操作。

`onStart`事件在`Master`进程的主线程中被调用。

!> 在`onStart`中创建的全局资源对象不能在`Worker`进程中被使用，因为发生`onStart`调用时，`worker`进程已经创建好了  
新创建的对象在主进程内，`Worker`进程无法访问到此内存区域  
因此全局对象创建的代码需要放置在`Server::start`之前，典型的例子是[Swoole\Table](/memory/table?id=完整示例)

* **安全提示**

在`onStart`回调中可以使用异步和协程的API，但需要注意这可能会与`dispatch_func`和`package_length_func`存在冲突，**请勿同时使用**。

请不要在`onStart`中启动定时器，如果在代码中执行了`Swoole\Server::shutdown()`操作，会因为始终有一个定时器在执行导致程序无法退出。

`onStart`回调在`return`之前服务器程序不会接受任何客户端连接，因此可以安全地使用同步阻塞的函数。

* **BASE 模式**

[SWOOLE_BASE](/learn?id=swoole_base)模式下没有`master`进程，因此不存在`onStart`事件，请不要在`BASE`模式中使用`onStart`回调函数。

```
WARNING swReactorProcess_start: The onStart event with SWOOLE_BASE is deprecated
```

## onBeforeShutdown

?> **此事件在`Server`正常结束前发生** 

!> Swoole版本 >= `v4.8.0` 可用。在此事件中可以使用协程API。

```php
function onBeforeShutdown(Swoole\Server $server);
```


* **参数**

    * **`Swoole\Server $server`**
        * **功能**：Swoole\Server对象
        * **默认值**：无
        * **其它值**：无

## onShutdown

?> **此事件在`Server`正常结束时发生**

```php
function onShutdown(Swoole\Server $server);
```

  * **参数**

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

  * **在此之前`Swoole\Server`已进行了如下操作**

    * 已关闭所有[Reactor](/learn?id=reactor线程)线程、`HeartbeatCheck`线程、`UdpRecv`线程
    * 已关闭所有`Worker`进程、 [Task进程](/learn?id=taskworker进程)、[User进程](/server/methods?id=addprocess)
    * 已`close`所有`TCP/UDP/UnixSocket`监听端口
    * 已关闭主[Reactor](/learn?id=reactor线程)

  !> 强制`kill`进程不会回调`onShutdown`，如`kill -9`  
  需要使用`kill -15`来发送`SIGTERM`信号到主进程才能按照正常的流程终止  
  在命令行中使用`Ctrl+C`中断程序会立即停止，底层不会回调`onShutdown`

  * **注意事项**

  !> 请勿在`onShutdown`中调用任何异步或协程相关`API`，触发`onShutdown`时底层已销毁了所有事件循环设施；  
此时已经不存在协程环境，如果开发者需要使用协程相关`API`需要手动调用`Co\run`来创建[协程容器](/coroutine?id=什么是协程容器)。

## onWorkerStart

每个事件 Worker 和 Task Worker 启动时调用，包括重载或异常退出后启动的新 Worker。它与 `onStart` 的执行顺序不确定。

```php
function onWorkerStart(Swoole\Server $server, int $workerId);
```

`$workerId` 与 [$server->worker_id](/server/properties?id=worker_id) 相同。用 `$server->taskworker` 区分两类 Worker，用 `getmypid()` 获取操作系统 PID。下面的片段设置进程名称。

```php
$server->on('WorkerStart', function (Swoole\Server $server, int $workerId) {
    $role = $server->taskworker ? 'task' : 'event';
    swoole_set_process_name("php $role worker $workerId");
});
```

* 进程模式下，需通过 [reload()](/server/methods?id=reload) 更新的业务文件可在此处加载。启动前已经加载的文件不会随 Worker 重载。
* 事件 Worker 是否在协程中执行此回调由 [enable_coroutine](/server/setting?id=enable_coroutine) 控制，Task Worker 则由 [task_enable_coroutine](/server/setting?id=task_enable_coroutine) 控制。

## onWorkerStop

?> **此事件在`Worker`进程终止时发生。在此函数中可以回收`Worker`进程申请的各类资源。**

```php
function onWorkerStop(Swoole\Server $server, int $workerId);
```

  * **参数** 

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

    * **`int $workerId`**
      * **功能**：`Worker` 进程 `id`（非进程的 PID）
      * **默认值**：无
      * **其它值**：无

  * **注意**

    !> -进程异常结束，如被强制`kill`、致命错误、`core dump`时无法执行`onWorkerStop`回调函数。  
    -请勿在`onWorkerStop`中调用任何异步或协程相关`API`，触发`onWorkerStop`时底层已销毁了所有[事件循环](/learn?id=什么是eventloop)设施。

## onWorkerExit

?> **仅在开启[reload_async](/server/setting?id=reload_async)特性后有效。参见 [如何正确的重启服务](/question/use?id=swoole如何正确的重启服务)**

```php
function onWorkerExit(Swoole\Server $server, int $workerId);
```

  * **参数** 

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

    * **`int $workerId`**
      * **功能**：`Worker` 进程 `id`（非进程的 PID）
      * **默认值**：无
      * **其它值**：无

  * **注意**

    !> -`Worker`进程未退出，`onWorkerExit`会持续触发  
    -`onWorkerExit`会在`Worker`进程内触发， [Task进程](/learn?id=taskworker进程)中如果存在[事件循环](/learn?id=什么是eventloop)也会触发  
    -在`onWorkerExit`中尽可能地移除/关闭异步的`Socket`连接，最终底层检测到[事件循环](/learn?id=什么是eventloop)中事件监听的句柄数量为`0`时退出进程  
    -当进程没有事件句柄在监听时，进程结束时将不会回调此函数  
    -等待`Worker`进程退出后才会执行`onWorkerStop`事件回调

## onConnect

?> **有新的连接进入时，在worker进程中回调。**

```php
function onConnect(Swoole\Server $server, int $fd, int $reactorId);
```

  * **参数** 

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

    * **`int $fd`**
      * **功能**：连接的会话 ID
      * **默认值**：无
      * **其它值**：无

    * **`int $reactorId`**
      * **功能**：连接所在的[Reactor](/learn?id=reactor线程)线程`ID`
      * **默认值**：无
      * **其它值**：无

  * **注意**

    !> `onConnect/onClose`这`2`个回调发生在`Worker`进程内，而不是主进程。  
    `UDP`协议下只有[onReceive](/server/events?id=onreceive)事件，没有`onConnect/onClose`事件

    * **[dispatch_mode](/server/setting?id=dispatch_mode) = 1/3**

      * 在此模式下`onConnect/onReceive/onClose`可能会被投递到不同的进程。连接相关的`PHP`对象数据，无法实现在[onConnect](/server/events?id=onconnect)回调初始化数据，[onClose](/server/events?id=onclose)清理数据
      * `onConnect/onReceive/onClose`这3种事件可能会并发执行，可能会带来异常

## onReceive

?> **接收到数据时回调此函数，发生在`worker`进程中。**

```php
function onReceive(Swoole\Server $server, int $fd, int $reactorId, string $data);
```

  * **参数** 

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

    * **`int $fd`**
      * **功能**：连接的会话 ID
      * **默认值**：无
      * **其它值**：无

    * **`int $reactorId`**
      * **功能**：`TCP`连接所在的[Reactor](/learn?id=reactor线程)线程`ID`
      * **默认值**：无
      * **其它值**：无

    * **`string $data`**
      * **功能**：收到的数据内容，可能是文本或者二进制内容
      * **默认值**：无
      * **其它值**：无

  * **关于`TCP`协议下包完整性，参考[TCP数据包边界问题](/learn?id=tcp数据包边界问题)**

    * 使用底层提供的`open_eof_check/open_length_check/open_http_protocol`等配置可以保证数据包的完整性
    * 不使用底层的协议处理，在[onReceive](/server/events?id=onreceive)后PHP代码中自行对数据分析，合并/拆分数据包。

    例如：代码中可以增加一个 `$buffer = array()`，使用`$fd`作为`key`，来保存上下文数据。 每次收到数据进行字符串拼接，`$buffer[$fd] .= $data`，然后在判断`$buffer[$fd]`字符串是否为一个完整的数据包。

    默认情况下，同一个`fd`会被分配到同一个`Worker`中，所以数据可以拼接起来。使用[dispatch_mode](/server/setting?id=dispatch_mode) = 3时，请求数据是抢占式的，同一个`fd`发来的数据可能会被分到不同的进程，所以无法使用上述的数据包拼接方法。

**多端口监听**

新增端口默认继承主端口的协议。在 HTTP 服务中，仅注册 `Receive` 回调无法把新端口改成普通 TCP 端口。使用 [Port->set()](/server/port?id=设置网络协议) 显式关闭 HTTP 解析。下面的 `9501` 端口响应 HTTP 请求，`9502` 端口原样返回 TCP 数据。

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

未启用分包协议时，一次读取可能只包含消息的一部分，也可能包含多条消息。启用分包后，每次回调收到的完整包受 [package_max_length](/server/setting?id=package_max_length) 限制。

## onPacket

?> **接收到`UDP`数据包时回调此函数，发生在`worker`进程中。**

```php
function onPacket(Swoole\Server $server, string $data, array $clientInfo);
```

  * **参数** 

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

    * **`string $data`**
      * **功能**：收到的数据内容，可能是文本或者二进制内容
      * **默认值**：无
      * **其它值**：无

    * **`array $clientInfo`**
      * **功能**：客户端信息包括`address/port/server_socket`等多项客户端信息数据，[参考 UDP 服务器](/start/start_udp_server)
      * **默认值**：无
      * **其它值**：无

  * **注意**

    !> 服务器同时监听`TCP/UDP`端口时，收到`TCP`协议的数据会回调[onReceive](/server/events?id=onreceive)，收到`UDP`数据包回调`onPacket`。 服务器设置的`EOF`或`Length`等自动协议处理([参考TCP数据包边界问题](/learn?id=tcp数据包边界问题))，对`UDP`端口是无效的，因为`UDP`包本身存在消息边界，不需要额外的协议处理。

## onClose

连接关闭时，事件 Worker 可收到 `Close` 通知。`$fd` 为会话 ID。PHP 代码主动调用 `close()` 时，`$reactorId` 为 `-1`。启用 [event_object](/server/setting?id=event_object) 后改为接收 [Event](/server/event_class)。

```php
function onClose(Swoole\Server $server, int $fd, int $reactorId);
```

从 `v6.3.0` 起，主动调用 [close()](/server/methods?id=close) 后，当前 PHP 代码会继续执行，直到返回或让出事件循环，随后才执行 `onClose`。对端断开时，事件循环直接处理通知。两种情况都不会在 `send()` 或 `close()` 内嵌套执行回调。

* 对端断开时，回调中通常仍可读取连接信息。服务端主动关闭时，会话可能在回调执行前已被回收，[getClientInfo()](/server/methods?id=getclientinfo) 此时返回 `false`。需要保留的数据应提前保存。
* 在回调中释放应用持有的资源，无需再次关闭连接。部分 [dispatch_mode](/server/setting?id=dispatch_mode) 策略默认禁用连接事件，参见 [enable_unsafe_event](/server/setting?id=enable_unsafe_event)。

以下片段适用于默认参数形式。

```php
$server->on('Close', function (Swoole\Server $server, int $fd, int $reactorId) {
    $info = $server->getClientInfo($fd);
    $address = $info === false ? 'unavailable' : $info['remote_ip'];
    echo "closed $fd $address\n";
});
```

## onTask

在 Task Worker 中处理 [task()](/server/methods?id=task)、[taskwait()](/server/methods?id=taskwait) 或批量接口投递的任务。默认回调有四个参数。

```php
function onTask(Swoole\Server $server, int $task_id, int $src_worker_id, mixed $data);
```

* `$task_id` 是任务编号。在 6.3.3 中，同一服务的各个 Worker 通过共享计数器分配编号。
* `$src_worker_id` 是投递任务的 Worker 编号。用 `$server->worker_id` 获取执行任务的 Worker 编号。
* `$data` 是投递时传入的数据。

启用 [task_use_object](/server/setting?id=task_use_object)、[task_enable_coroutine](/server/setting?id=task_enable_coroutine) 或 [event_object](/server/setting?id=event_object) 后，回调接收 [Swoole\Server\Task](/server/task_class) 对象。

```php
$server->on('Task', function (Swoole\Server $server, Swoole\Server\Task $task) {
    $task->finish(['id' => $task->id, 'data' => $task->data]);
});
```

同步执行 `onTask` 时，返回非 `null` 值会自动发送结果。开启 `task_enable_coroutine` 时，单独 `return` 不会发送结果，应调用 `$task->finish()`。Task Worker 异常退出时，正在执行的任务可能丢失。

## onFinish

事件 Worker 收到异步任务的结果时触发。`$task_id` 对应 `task()` 的返回值，`$data` 是任务结果。

```php
function onFinish(Swoole\Server $server, int $task_id, mixed $data)
```

* 开启 `event_object` 后，回调的第二个参数是 [TaskResult](/server/taskresult_class)。单独开启 `task_use_object` 或 `task_enable_coroutine` 不会改变 `onFinish` 的参数。
* `task()` 指定独立完成回调时，结果交给该回调，参数格式与 `onFinish` 一致。`taskwait()`、`taskWaitMulti()` 和 `taskCo()` 直接返回结果。上述情况均不触发全局 `onFinish`。

## onPipeMessage

?> **当工作进程收到由 `$server->sendMessage()` 发送的[unixSocket](/learn?id=什么是IPC)消息时会触发 `onPipeMessage` 事件。`worker/task` 进程都可能会触发 `onPipeMessage` 事件**

```php
function onPipeMessage(Swoole\Server $server, int $src_worker_id, mixed $message);
```

  * **参数** 

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

    * **`int $src_worker_id`**
      * **功能**：消息来自哪个`Worker`进程
      * **默认值**：无
      * **其它值**：无

    * **`mixed $message`**
      * **功能**：消息内容，可以是任意PHP类型
      * **默认值**：无
      * **其它值**：无

## onWorkerError

?> **当`Worker/Task`进程发生异常后会在`Manager`进程内回调此函数。**

!> 此函数主要用于报警和监控，一旦发现Worker进程异常退出，那么很有可能是遇到了致命错误或者进程Core Dump。通过记录日志或者发送报警的信息来提示开发者进行相应的处理。

```php
function onWorkerError(Swoole\Server $server, int $worker_id, int $worker_pid, int $exit_code, int $signal);
```

  * **参数** 

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

    * **`int $worker_id`**
      * **功能**：异常 `worker` 进程的 `id`
      * **默认值**：无
      * **其它值**：无

    * **`int $worker_pid`**
      * **功能**：异常 `worker` 进程的 `pid`
      * **默认值**：无
      * **其它值**：无

    * **`int $exit_code`**
      * **功能**：退出的状态码，范围是 `0～255`
      * **默认值**：无
      * **其它值**：无

    * **`int $signal`**
      * **功能**：进程退出的信号
      * **默认值**：无
      * **其它值**：无

  * **常见错误**

    * `signal = 11`：说明`Worker`进程发生了`segment fault`段错误，可能触发了底层的`BUG`，请收集`core dump`信息和`valgrind`内存检测日志，[向Swoole开发组反馈此问题](/other/issue)
    * `exit_code = 255`：说明Worker进程发生了`Fatal Error`致命错误，请检查PHP的错误日志，找到存在问题的PHP代码，进行解决
    * `signal = 9`：说明`Worker`被系统强行`Kill`，请检查是否有人为的`kill -9`操作，检查`dmesg`信息中是否存在`OOM（Out of memory）`
    * 如果存在`OOM`，分配了过大的内存。1.检查`Server`的`setting`配置，是否[socket_buffer_size](/server/setting?id=socket_buffer_size)等分配过大；2.是否创建了非常大的[Swoole\Table](/memory/table)内存模块。

## onManagerStart

?> **当管理进程启动时触发此事件**

```php
function onManagerStart(Swoole\Server $server);
```

  * **提示**

    * 在这个回调函数中可以修改管理进程的名称。
    * 在`4.2.12`以前的版本中`manager`进程中不能添加定时器，不能投递task任务、不能用协程。
    * 在`4.2.12`或更高版本中`manager`进程可以使用基于信号实现的同步模式定时器
    * `manager`进程中可以调用[sendMessage](/server/methods?id=sendMessage)接口向其他工作进程发送消息

    * **启动顺序**

      * `Task`和`Worker`进程已创建
      * `Master`进程状态不明，因为`Manager`与`Master`是并行的，`onManagerStart`回调发生是不能确定`Master`进程是否已就绪

    * **BASE 模式**

      * 在[SWOOLE_BASE](/learn?id=swoole_base) 模式下，如果设置了`worker_num`、`max_request`、`task_worker_num`参数，底层将创建`manager`进程来管理工作进程。因此会触发`onManagerStart`和`onManagerStop`事件回调。

## onManagerStop

?> 在 `SWOOLE_THREAD` 模式下，`v6.3.0` 起会等事件、任务和用户线程全部结束后再执行 `ManagerStop`。请在 [BeforeShutdown](/server/events?id=onbeforeshutdown) 设置共享退出标志并唤醒用户线程。管理线程中的 `reload()` 会排队，由管理线程的事件循环执行重载回调。


?> **当管理进程结束时触发**

```php
function onManagerStop(Swoole\Server $server);
```

 * **提示**

  * `onManagerStop`触发时，说明`Task`和`Worker`进程已结束运行，已被`Manager`进程回收。

## onBeforeReload

?> **Worker进程`Reload`之前触发此事件，在Manager进程中回调**

```php
function onBeforeReload(Swoole\Server $server);
```

  * **参数**

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

## onAfterReload

?> **Worker进程`Reload`之后触发此事件，在Manager进程中回调**

```php
function onAfterReload(Swoole\Server $server);
```

  * **参数**

    * **`Swoole\Server $server`**
      * **功能**：Swoole\Server对象
      * **默认值**：无
      * **其它值**：无

## 事件执行顺序

* 所有事件回调均在`$server->start`后发生
* 服务器关闭程序终止时最后一次事件是`onShutdown`
* 服务器启动成功后，`onStart/onManagerStart/onWorkerStart`会在不同的进程内并发执行
* `onReceive/onConnect/onClose`在`Worker`进程中触发
* `Worker/Task`进程启动/结束时会分别调用一次`onWorkerStart/onWorkerStop`
* [onTask](/server/events?id=ontask)事件仅在 [task进程](/learn?id=taskworker进程)中发生
* [onFinish](/server/events?id=onfinish)事件仅在`worker`进程中发生
* `onStart/onManagerStart/onWorkerStart` `3`个事件的执行顺序是不确定的

## 面向对象风格

在 `start()` 前设置 [event_object](/server/setting?id=event_object) 为 `true`。下列回调的第一个参数仍是 `$server`，第二个参数包含事件数据。

事件 | 第二个参数
---|---
`Connect`、`Receive`、`Close` | [Event](/server/event_class)
`Packet` | [Packet](/server/packet_class)
`PipeMessage` | [PipeMessage](/server/pipemessage_class)
`WorkerError` | [StatusInfo](/server/statusinfo_class)
`Task` | [Task](/server/task_class)
`Finish` | [TaskResult](/server/taskresult_class)

### TCP 和异步任务

向 `127.0.0.1:9501` 发送 `hello`。Worker 将连接 ID 和数据一同投递给 Task Worker。完成回调收到数组后，用其中的连接 ID 发回 `HELLO`。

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

### UDP 和进程间消息

!> 在 PHP 8.3 和 Swoole 6.3.3 上，扩展填充 `Packet::$data` 时会出现动态属性弃用提示。若需避免该提示，使用默认的[数组形式](/server/methods?id=sendto)接收 UDP 数据。

向 `127.0.0.1:9502` 发送 UDP 数据报。收到数据报的 Worker 把回复所需的字段组成数组转发给另一个 Worker，后者使用原监听套接字回复。`$message->data` 的类型取决于 [sendMessage()](/server/methods?id=sendmessage) 传入的值。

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

### Worker 异常退出

在第一个示例的 `start()` 之前注册以下回调，记录退出进程的 PID、退出码和终止信号。

```php
$server->on('WorkerError', function (Swoole\Server $server, Swoole\Server\StatusInfo $info) {
    error_log("worker={$info->worker_id} pid={$info->worker_pid} code={$info->exit_code} signal={$info->signal}");
});
```

## onBufferFull

达到[高水位](/server/setting?id=buffer_high_watermark)时触发。自 `v6.3.0` 起回调推迟到 Worker 事件循环执行。可暂停向该连接写入，等待 `onBufferEmpty` 后继续。

## onBufferEmpty

输出缓冲区降至[低水位](/server/setting?id=buffer_low_watermark)时触发，回调也会延后执行。自 `v6.3.1` 起，即使没有注册此回调，降到低水位后仍可再次触发 `onBufferFull`。
