# 方法

## __construct()

在 CLI 中创建服务器并绑定第一个监听地址。调用 [start()](/server/methods?id=start) 后开始处理事件。

```php
Swoole\Server->__construct(string $host, int $port = 0, int $mode = SWOOLE_BASE, int $sock_type = SWOOLE_SOCK_TCP)
```

* `$host` 必须显式传入。`127.0.0.1` 只监听本机，`0.0.0.0` 监听所有 IPv4 接口。Unix 域套接字使用文件路径
* `$port` 为 `0` 时由系统分配端口，可通过 `$server->port` 读取。Unix 域套接字忽略此参数
* `$mode` 默认为 [SWOOLE_BASE](/learn?id=swoole_base)，也支持 [SWOOLE_PROCESS](/learn?id=swoole_process) 和启用线程支持时的 [SWOOLE_THREAD](/learn?id=swoole_thread)
* `$sock_type` 支持 `SWOOLE_SOCK_TCP`、`SWOOLE_SOCK_TCP6`、`SWOOLE_SOCK_UDP`、`SWOOLE_SOCK_UDP6`、`SWOOLE_UNIX_STREAM`、`SWOOLE_UNIX_DGRAM`。使用 `| SWOOLE_SSL` 时还需配置 [证书和私钥](/server/setting?id=ssl_cert_file)

为同一个服务添加第二个 TCP 端口。`addListener()` 成功时返回监听对象。

```php
$server = new Swoole\Server('127.0.0.1', 9501);
$port = $server->addListener('127.0.0.1', 0, SWOOLE_SOCK_TCP);
if ($port !== false) {
    echo $port->port, PHP_EOL;
}
```

## set()

用于设置运行时的各项参数。服务器启动后通过`$serv->setting`来访问`Server->set`方法设置的参数数组。

```php
Swoole\Server->set(array $settings): bool
```

!> `Server->set` 必须在 `Server->start` 前调用，具体每个配置的意义请参考[此节](/server/setting)

  * **示例**

```php
$server->set(array(
    'reactor_num'   => 2,     // 线程数
    'worker_num'    => 4,     // 进程数
    'backlog'       => 128,   // 设置Listen队列长度
    'max_request'   => 50,    // 每个进程最大接受请求数
    'dispatch_mode' => 1,     // 数据包分发策略
));
```

## on()

注册`Server`的事件回调函数。

```php
Swoole\Server->on(string $event_name, callable $callback): bool
```

!> 重复调用`on`方法时会覆盖上一次的设定

!> 从`PHP 8.2`开始不再支持直接设置动态属性，如果`$event_name`不是`Swoole`规定的事件，会抛出一个的警告

  * **参数**

    * `string $event_name`

      * 功能：回调事件名称
      * 默认值：无
      * 其它值：无

      !> 大小写不敏感，具体有哪些事件回调参考[此节](/server/events)，事件名称字符串不要加`on`

    * `callable $callback`

      * 功能：回调函数
      * 默认值：无
      * 其它值：无

      !> 可以是函数名的字符串，类静态方法，对象方法数组，匿名函数 参考[此节](/learn?id=四种设置回调函数的方式)。
  
  * **返回值**

    * 返回`true`表示操作成功，返回`false`表示操作失败。

  * **示例**

```php
$server = new Swoole\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1]);
$server->on('connect', function ($server, $fd){
    echo "Client:Connect.\n";
});
$server->on('receive', function ($server, $fd, $reactor_id, $data) {
    $server->send($fd, 'Swoole: '.$data);
    $server->close($fd);
});
$server->on('close', function ($server, $fd) {
    echo "Client: Close.\n";
});
$server->start();
```

## addListener()

增加监听的端口。业务代码中可以通过调用 [Swoole\Server->getClientInfo](/server/methods?id=getclientinfo) 来获取某个连接来自于哪个端口。

```php
Swoole\Server->addListener(string $host, int $port, int $sock_type): false|Swoole\Server\Port
```

!> 监听`1024`以下的端口需要`root`权限  
主服务器是`WebSocket`或`HTTP`协议，新监听的`TCP`端口默认会继承主`Server`的协议设置。必须单独调用`set`方法设置新的协议才会启用新协议 [查看详细说明 ](/server/port)。
可以点击[这里](/server/server_port)查看`Swoole\Server\Port`的详细说明。 

  * **参数**

    * `string $host`

      * 功能：与 `__construct()` 的 `$host` 相同
      * 默认值：与 `__construct()` 的 `$host` 相同
      * 其它值：与 `__construct()` 的 `$host` 相同

    * `int $port`

      * 功能：与 `__construct()` 的 `$port` 相同
      * 默认值：与 `__construct()` 的 `$port` 相同
      * 其它值：与 `__construct()` 的 `$port` 相同

    * `int $sock_type`

      * 功能：与 `__construct()` 的 `$sock_type` 相同
      * 默认值：与 `__construct()` 的 `$sock_type` 相同
      * 其它值：与 `__construct()` 的 `$sock_type` 相同
  
  * **返回值**

    * 返回`Swoole\Server\Port`表示操作成功，返回`false`表示操作失败。

!> -`Unix Socket`模式下`$host`参数必须填写可访问的文件路径，`$port`参数忽略  
-`Unix Socket`模式下，客户端`$fd`将不再是数字，而是一个文件路径的字符串  
-`Linux`系统下监听`IPv6`端口后使用`IPv4`地址也可以进行连接

## listen()

此方法是 `addlistener` 的别名。

```php
Swoole\Server->listen(string $host, int $port, int $sock_type): false|Swoole\Server\Port
```

## addProcess()

在 `Server->start()` 之前注册[用户进程](/process/process)。成功返回分配的 Worker ID，失败返回 `false`。服务器负责启动进程，无需调用 `$process->start()`。进程启动后从 `$process->pid` 读取系统 PID。

```php
Swoole\Server->addProcess(Swoole\Process $process): int|false
```

* 在 `SWOOLE_PROCESS` 模式下，Manager 管理用户进程。用户进程退出后通常会重启。需要持续运行时，使用消息循环或定时器。
* [reload()](/server/methods?id=reload) 不重载用户进程。服务器关闭时会发送 `SIGTERM`。用户进程不触发 `onWorkerStop`。
* Worker 和 Task Worker 可以通过进程管道与用户进程通信。用户进程可以调用 `sendMessage()`，不能调用 `task()` 或 `taskwait()`。

以下示例显式选择 `SWOOLE_PROCESS`，由用户进程向所有 TCP 连接广播消息。在默认的 `SWOOLE_BASE` 模式下，连接由各 Worker 持有，用户进程即使能遍历连接编号，也不能依靠这些编号直接向所有客户端发送数据。

```php
<?php
use Swoole\Process;
use Swoole\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 2]);
$process = new Process(function (Process $process) use ($server) {
    $pipe = $process->exportSocket();
    while (($message = $pipe->recv()) !== false && $message !== '') {
        foreach ($server->connections as $fd) {
            $server->send($fd, $message);
        }
    }
}, false, SOCK_DGRAM, true);

$server->addProcess($process);
$server->on('receive', function (Server $server, int $fd, int $reactorId, string $data) use ($process) {
    $process->write($data);
});
$server->start();
```

用两个终端分别运行 `nc 127.0.0.1 9501`。连接建立后，从一个终端发送一行短消息，两个客户端都能收到。

## start()

启动服务器，监听所有`TCP/UDP`端口。

```php
Swoole\Server->start(): bool
```

!> 提示:以下以 [SWOOLE_PROCESS](/learn?id=swoole_process) 模式为例

  * **提示**

    - 启动成功后会创建`worker_num+2`个进程。`Master`进程+`Manager`进程+`serv->worker_num`个`Worker`进程。  
    - 启动失败会立即返回`false`。
    - 启动成功后将进入事件循环，等待客户端连接请求。`start`方法之后的代码不会执行。  
    - 服务器关闭后，`start`函数返回`true`，并继续向下执行。  
    - 设置了`task_worker_num`会增加相应数量的 [Task进程](/learn?id=taskworker进程)。   
    - 方法列表中`start`之前的方法仅可在`start`调用前使用，在`start`之后的方法仅可在[onWorkerStart](/server/events?id=onworkerstart)、[onReceive](/server/events?id=onreceive)等事件回调函数中使用。

  * **扩展**
  
    * Master 主进程

      * 主进程内有多个[Reactor](/learn?id=reactor线程)线程，基于`epoll/kqueue/select`进行网络事件轮询。收到数据后转发到`Worker`进程去处理。
    
    * Manager 进程

      * 对所有`Worker`进程进行管理，`Worker`进程生命周期结束或者发生异常时自动回收，并创建新的`Worker`进程。
    
    * Worker 进程

      * 对收到的数据进行处理，包括协议解析和响应请求。未设置`worker_num`，底层会启动与`CPU`数量一致的`Worker`进程。
      * 启动失败扩展内会抛出致命错误，请检查`php error_log`的相关信息。`errno={number}`是标准的`Linux Errno`，可参考相关文档。
      * 如果开启了`log_file`设置，信息会打印到指定的`Log`文件中。

  * **返回值**

    * 返回`true`表示操作成功，返回`false`表示操作失败

  * **启动失败常见错误**

    * `bind`端口失败，原因是其他进程已占用了此端口。
    * 未设置必选回调函数，启动失败。
    * `PHP`代码存在致命错误，请检查PHP错误信息`php_errors.log`。
    * 执行`ulimit -c unlimited`，打开`core dump`，查看是否有段错误。
    * 关闭`daemonize`，关闭`log`，使错误信息可以打印到屏幕。

## reload()

安全地重启所有Worker/Task进程。

```php
Swoole\Server->reload(bool $only_reload_taskworker = false): bool
```

!> 例如：一台繁忙的后端服务器随时都在处理请求，如果管理员通过`kill`进程方式来终止/重启服务器程序，可能导致刚好代码执行到一半终止。  
这种情况下会产生数据的不一致。如交易系统中，支付逻辑的下一段是发货，假设在支付逻辑之后进程被终止了。会导致用户支付了货币，但并没有发货，后果非常严重。  
`Swoole`提供了柔性终止/重启的机制，管理员只需要向`Server`发送特定的信号，`Server`的`Worker`进程可以安全的结束。参考 [如何正确的重启服务](/question/use?id=swoole如何正确的重启服务)。

  * **参数**
  
    * `bool $only_reload_taskworker`

      * 功能：是否仅重启 [Task进程](/learn?id=taskworker进程)
      * 默认值：false
      * 其它值：true

!> -`reload`有保护机制，当一次`reload`正在进行时，收到新的重启信号会丢弃  。
-如果设置了`user/group`，`Worker`进程可能没有权限向`master`进程发送信息，这种情况下必须使用`root`账户，在`shell`中执行`kill`指令进行重启  。
-`reload`指令对 [addProcess](/server/methods?id=addProcess) 添加的用户进程无效。

  * **返回值**

    * 返回`true`表示操作成功，返回`false`表示操作失败
       
  * **扩展**
  
    * **发送信号**
    
        * `SIGTERM`: 向主进程/管理进程发送此信号服务器将安全终止。
        * 在PHP代码中可以调用`$serv->shutdown()`完成此操作。
        * `SIGUSR1`: 向主进程/管理进程发送`SIGUSR1`信号，将平稳地`restart`所有`Worker`进程和`TaskWorker`进程。
        * `SIGUSR2`: 向主进程/管理进程发送`SIGUSR2`信号，将平稳地重启所有`Task`进程。
        * 在PHP代码中可以调用`$serv->reload()`完成此操作。
        
    ```shell
    # 重启所有worker进程
    kill -USR1 主进程PID
    
    # 仅重启task进程
    kill -USR2 主进程PID
    ```
      
      > [参考：Linux信号列表](/other/signal)

    * **Process模式**
    
        在`Process`启动的进程中，来自客户端的`TCP`连接是在`Master`进程内维持的，`worker`进程的重启和异常退出，不会影响连接本身。

    * **Base模式**
    
        在`Base`模式下，客户端连接直接维持在`Worker`进程中，因此`reload`时会切断所有连接。

    !> `Base`模式不支持 reload [Task进程](/learn?id=taskworker进程)
    
    * **Reload有效范围**

      `Reload`操作只能重新载入`Worker`进程启动后加载的PHP文件，使用`get_included_files`函数来列出哪些文件是在`WorkerStart`之前就加载的PHP文件，在此列表中的PHP文件，即使进行了`reload`操作也无法重新载入。要关闭服务器重新启动才能生效。

    ```php
    $serv->on('WorkerStart', function(Swoole\Server $server, int $workerId) {
        var_dump(get_included_files()); //此数组中的文件表示进程启动前就加载了，所以无法reload
    });
    ```

    * **APC/OPcache**
    
        如果`PHP`开启了`APC/OPcache`，`reload`重载入时会受到影响，有`2`种解决方案。
        
        * 打开`APC/OPcache`的`stat`检测，如果发现文件更新`APC/OPcache`会自动更新`OPCode`。
        * 在`onWorkerStart`中加载文件（require、include等函数）之前执行`apc_clear_cache`或`opcache_reset`刷新`OPCode`缓存。

  * **注意**

    !> -平滑重启只对[onWorkerStart](/server/events?id=onworkerstart)或[onReceive](/server/events?id=onreceive)等在`Worker`进程中`include/require`的PHP文件有效。
    -`Server`启动前就已经`include/require`的PHP文件，不能通过平滑重启重新加载。
    -对于`Server`的配置即`$serv->set()`中传入的参数设置，必须关闭/重启整个`Server`才可以重新加载。
    -`Server`可以监听一个内网端口，然后可以接收远程的控制命令，去重启所有`Worker`进程。

## stop()

向指定的 Worker 发送停止请求。关闭整个服务请使用 [shutdown()](/server/methods?id=shutdown)。

```php
Swoole\Server->stop(int $workerId = -1): bool
```

* `$workerId` 为负数时选择当前 Worker。在其他进程中必须指定有效的 Worker ID
* 发送成功返回 `true`，服务未启动、ID 无效或发送失败时返回 `false`。成功仅表示请求已发出

## shutdown()

关闭服务。

```php
Swoole\Server->shutdown(): bool
```

  * **返回值**

    * 返回`true`表示操作成功，返回`false`表示操作失败

  * **提示**

    * 此函数可以用在`Worker`进程内。
    * 向主进程发送`SIGTERM`也可以实现关闭服务。

```shell
kill -15 主进程PID
```

## tick()

6.3.3 中请使用 [Timer::tick()](/timer?id=tick)。回调的第一个参数是定时器 ID。

```php
$server->on('WorkerStart', function (Swoole\Server $server, int $workerId) {
    if ($workerId === 0) {
        Swoole\Timer::tick(1000, function (int $id) {
            echo $id, PHP_EOL;
            Swoole\Timer::clear($id);
        });
    }
});
```

## after()

使用 [Timer::after()](/timer?id=after) 注册一次性定时器，延迟以毫秒为单位。

## defer()

使用 [Event::defer()](/event?id=defer) 在本轮事件循环结束时执行回调。

## clearTimer()

将定时器 ID 传给 [Timer::clear()](/timer?id=clear)。定时器只能在创建它的进程中清除。

## close()

```php
Swoole\Server->close(int $fd, bool $reset = false): bool
```

关闭指定会话。默认先处理发送队列。`$reset` 为 `true` 时强制关闭并丢弃队列中未发送的数据。成功返回 `true`，失败返回 `false`。在 [onClose](/server/events?id=onclose) 中清理连接相关资源。

在 HTTP 回调中可以通过 `$response->fd` 取得会话 ID。以下片段演示直接断开连接，客户端收不到 HTTP 响应。正常完成请求请使用 `$response->end()`。

```php
$server->on('request', function ($request, $response) use ($server) {
    $server->close($response->fd);
});
```

## send()

```php
Swoole\Server->send(int|string $fd, string $send_data, int $serverSocket = -1): bool
```

* TCP 连接使用事件回调提供的会话 ID。单次发送长度受 [buffer_output_size](/server/setting?id=buffer_output_size) 限制。发送大文件可用 [sendfile()](/server/methods?id=sendfile)。
* Unix 数据报使用对端套接字的绝对路径。`$serverSocket` 选择本地 Unix 数据报套接字，默认 `-1` 使用服务端的默认套接字。向 IP 地址发送 UDP 数据报请使用 [sendto()](/server/methods?id=sendto)。

成功返回 `true`，失败返回 `false`。空字符串会触发警告并返回 `false`。异步发送成功只表示服务端接受了数据。开启 [send_yield](/server/setting?id=send_yield) 时，发送缓冲区已满可能挂起当前协程。

下面的回调用于 `SWOOLE_UNIX_DGRAM` 服务端。客户端也要绑定本地套接字路径，以便接收回复。

```php
$server->on('Packet', function (Swoole\Server $server, string $data, array $peer) {
    $server->send($peer['address'], 'SUCCESS', $peer['server_socket']);
});
```

## sendfile()

向 TCP 连接发送本地文件。`$conn_fd` 为连接标识。`$offset` 和 `$length` 的单位是字节，长度为 `0` 时发送到文件末尾。成功提交返回 `true`，失败返回 `false`。

```php
Swoole\Server->sendfile(int $conn_fd, Swoole\SendFile|string $filename, int $offset = 0, int $length = 0, bool $delete_file = false): bool
```

`v6.3.0` 新增 `$delete_file` 和 [SendFile 对象](/sendfile)。传入对象时其余文件参数必须省略。HTTP 响应请使用 [Response::sendfile()](/http_server?id=sendfile)。

## sendto()

向指定的 UDP 地址或 Unix 数据报套接字发送数据。

```php
Swoole\Server->sendto(string $ip, int $port, string $send_data, int $server_socket = -1): bool
```

* IPv4 使用 `SWOOLE_SOCK_UDP`，IPv6 使用 `SWOOLE_SOCK_UDP6`。`$ip` 为对端 IP，`$port` 为目标端口。
* Unix 数据报使用 `SWOOLE_UNIX_DGRAM`。将对端套接字的绝对路径传给 `$ip`，端口传 `0`。
* `$server_socket` 默认 `-1`，由服务端选择对应类型的监听套接字。监听多个端口时，可传入 `Packet` 回调提供的 `server_socket`，使回复从原端口发出。

发送成功返回 `true`，失败返回 `false`。服务尚未启动、数据为空或缺少对应类型的监听套接字时触发警告并返回 `false`。发送成功不保证对端已收到数据。

向下面的 `127.0.0.1:9502` 发送 UDP 数据报 `hello`，可收到 `Swoole: hello`。

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9502, SWOOLE_BASE, SWOOLE_SOCK_UDP);
$server->set(['worker_num' => 1]);
$server->on('Packet', function (Server $server, string $data, array $peer) {
    $server->sendto($peer['address'], $peer['port'], 'Swoole: ' . $data, $peer['server_socket']);
});
$server->start();
```

## sendwait()

同步写入连接，可能阻塞整个 Worker。仅适用于 `SWOOLE_BASE` 模式的非 Task Worker。

```php
Swoole\Server->sendwait(int $conn_fd, string $send_data): bool
```

成功返回 `true`，失败返回 `false`。从 `v6.3.0` 起，在线程模式下或连接仍有异步数据排队时，返回 `false` 并设置 `SWOOLE_ERROR_OPERATION_NOT_SUPPORT`。请用 [send()](/server/methods?id=send) 按顺序追加数据。

## sendMessage()

向指定的事件 Worker 或 Task Worker 发送消息。目标进程通过 [onPipeMessage](/server/events?id=onpipemessage) 接收。

```php
Swoole\Server->sendMessage(mixed $message, int $dst_worker_id): bool
```

* `$message` 可为字符串或其他可序列化的值。大消息可能通过临时文件传递。
* `$dst_worker_id` 是 [Worker 编号](/server/properties?id=worker_id)。事件 Worker 从 `0` 开始编号，Task Worker 从 `worker_num` 开始编号。

成功返回 `true`，失败返回 `false`。服务尚未启动、未注册 `PipeMessage`、编号越界或 Worker 向自身发送时，触发警告并返回 `false`。避免在循环中无间隔地重试发送。

下面的服务有两个事件 Worker。向 `127.0.0.1:9501` 发送文本，接收请求的 Worker 将数组发给另一个 Worker，由对方回复客户端。

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 2]);
$server->on('PipeMessage', function (Server $server, int $source, array $message) {
    [$fd, $data] = $message;
    $server->send($fd, "worker $source -> {$server->worker_id}: $data");
});
$server->on('Receive', function (Server $server, int $fd, int $reactorId, string $data) {
    if (!$server->sendMessage([$fd, $data], 1 - $server->worker_id)) {
        $server->close($fd);
    }
});
$server->start();
```

## exist()

检测`fd`对应的连接是否存在。

```php
Swoole\Server->exist(int $fd): bool
```

  * **参数**

    * `int $fd`

      * 功能：文件描述符
      * 默认值：无
      * 其它值：无

  * **返回值**

    * 返回`true`表示存在，返回`false`表示不存在

  * **提示**
  
    * 此接口是基于共享内存计算，没有任何`IO`操作

## pause()

停止接收数据。

```php
Swoole\Server->pause(int $fd): bool
```

  * **参数**

    * `int $fd`

      * 功能：指定文件描述符
      * 默认值：无
      * 其它值：无

  * **返回值**

    * 返回`true`表示操作成功，返回`false`表示操作失败

  * **提示**

    * 调用此函数后会将连接从[EventLoop](/learn?id=什么是eventloop)中移除，不再接收客户端数据。
    * 此函数不影响发送队列的处理
    * 只能在`SWOOLE_PROCESS`模式下，调用`pause`后，可能有部分数据已经到达`Worker`进程，因此仍然可能会触发[onReceive](/server/events?id=onreceive)事件

## resume()

恢复数据接收。与`pause`方法成对使用。

```php
Swoole\Server->resume(int $fd): bool
```

  * **参数**

    * `int $fd`

      * 功能：指定文件描述符
      * 默认值：无
      * 其它值：无

  * **返回值**

    * 返回`true`表示操作成功，返回`false`表示操作失败

  * **提示**

    * 调用此函数后会将连接重新加入到[EventLoop](/learn?id=什么是eventloop)中，继续接收客户端数据

## getCallback()

获取 Server 指定名称的回调函数

```php
Swoole\Server->getCallback(string $event_name): \Closure|string|null|array
```

  * **参数**

    * `string $event_name`

      * 功能：事件名称，不需要加`on`，不区分大小写
      * 默认值：无
      * 其它值：参考 [事件](/server/events)

  * **返回值**

    * 对应回调函数存在时，根据不同的[回调函数设置方式](/learn?id=四种设置回调函数的方式)返回 `Closure` / `string` / `array`
    * 对应回调函数不存在时，返回`null`

## getClientInfo()

获取当前连接的快照，别名为 `connection_info()`。

```php
Swoole\Server->getClientInfo(int $fd, int $reactor_id = -1, bool $ignoreError = false): false|array
```

传入事件回调收到的会话 ID。服务未启动时触发警告并返回 `false`。会话无效、已回收或 TLS 握手尚未完成时返回 `false`。6.3.3 保留了 `$reactor_id` 和 `$ignoreError` 参数以兼容旧代码，查询只使用 `$fd`。将 `$ignoreError` 设为 `true` 也无法读取已回收的会话。

在 `Receive` 回调中查看客户端地址。

```php
$info = $server->getClientInfo($fd);
if ($info !== false) {
    echo $info['remote_ip'], ' ', $info['remote_port'], PHP_EOL;
}
```

字段 | 含义
---|---
`server_fd`、`socket_fd` | 监听套接字和已连接套接字的系统描述符。调用 `send()` 时仍使用会话 ID
`server_port`、`socket_type`、`reactor_id` | 本地端口（可获取时）、套接字类型和 Reactor 编号
`remote_ip`、`remote_port` | 对端地址和端口
`connect_time`、`last_time` | 建立连接、最近接收数据的时间戳，整数秒
`last_recv_time`、`last_send_time`、`last_dispatch_time` | 最近接收、发送和分发的时间戳，浮点秒
`recv_queued_bytes`、`send_queued_bytes` | 等待处理的接收和发送字节数
`close_errno` | 关闭连接的错误码
`uid`、`worker_id` | 根据绑定状态和分发模式提供，读取前检查键是否存在
`websocket_status`、`ssl_client_cert` | 按协议和证书可用性提供的 WebSocket 状态和 TLS 客户端证书

## getClientList()

分页读取当前可见的连接会话 ID，别名为 `connection_list()`。也可以使用 [$server->connections](/server/properties?id=connections) 迭代。`SWOOLE_BASE` 模式下只能遍历当前 Worker 管理的连接。UDP 没有连接列表。

```php
Swoole\Server->getClientList(int $start_fd = 0, int $find_count = 10): false|array
```

* 首次调用传入 `0`。下一页传入上一页最后一个会话 ID，结果不包含该连接。底层按系统描述符扫描，不能假定返回的会话 ID 递增。
* `$find_count` 默认 `10`，建议使用 `1` 到 `100`。超过 `100` 或服务尚未启动时触发警告并返回 `false`。
* 没有更多结果时返回空数组。若作为游标的连接已经回收，则返回 `false`。遍历过程中连接可能随时断开。

在 `Receive` 回调中分页广播。

```php
$cursor = 0;
while (true) {
    $ids = $server->getClientList($cursor, 10);
    if ($ids === false) {
        error_log('Cannot continue connection scan');
        break;
    }
    if ($ids === []) {
        break;
    }
    $cursor = end($ids);
    foreach ($ids as $id) {
        $server->send($id, "broadcast\n");
    }
}
```

## bind()

```php
Swoole\Server->bind(int $fd, int $uid): bool
```

为当前连接设置用户标识。成功返回 `true`，连接无效或已绑定非零 UID 时返回 `false`。在 [dispatch_mode](/server/setting?id=dispatch_mode) 为 `SWOOLE_DISPATCH_UIDMOD`（`5`）时，后续数据按 `uid % worker_num` 路由。绑定前已投递的数据不会重新分配。

* `6.3.3` 接受 `-2147483648` 到 `4294967295` 范围内的整数。超出范围会发出警告并返回 `false`。负数以无符号 32 位整数保存，例如 `-10` 读回为 `4294967286`（64 位 PHP）。
* `0` 表示未绑定。对未绑定连接调用 `bind($fd, 0)` 虽然返回 `true`，但仍可再次绑定。建议使用正整数。更换非零 UID 需要重新建立连接。

下例固定使用 UID `42`。客户端发送 `bind` 并收到 `bound` 后，再发送 `who` 查询绑定结果。实际应用应在完成用户身份验证后绑定。

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set([
    'worker_num' => 2,
    'dispatch_mode' => SWOOLE_DISPATCH_UIDMOD,
    'open_eof_split' => true,
    'package_eof' => "\n",
]);
$server->on('receive', function (Server $server, int $fd, int $reactorId, string $data) {
    if (trim($data) === 'bind') {
        $server->send($fd, $server->bind($fd, 42) ? "bound\n" : "bind failed\n");
        return;
    }
    $info = $server->getClientInfo($fd);
    if ($info !== false) {
        $server->send($fd, ($info['uid'] ?? 0) . "\n");
    }
});
$server->start();
```

每条命令以换行符结束。

## stats()

得到当前`Server`的活动`TCP`连接数，启动时间等信息，`accept/close`(建立连接/关闭连接)的总次数等信息。

```php
Swoole\Server->stats(): array
```

  * **示例**

```text
array(25) {
  ["start_time"]=>
  int(1677310656)
  ["connection_num"]=>
  int(1)
  ["abort_count"]=>
  int(0)
  ["accept_count"]=>
  int(1)
  ["close_count"]=>
  int(0)
  ["worker_num"]=>
  int(2)
  ["task_worker_num"]=>
  int(4)
  ["user_worker_num"]=>
  int(0)
  ["idle_worker_num"]=>
  int(1)
  ["dispatch_count"]=>
  int(1)
  ["request_count"]=>
  int(0)
  ["response_count"]=>
  int(1)
  ["total_recv_bytes"]=>
  int(78)
  ["total_send_bytes"]=>
  int(165)
  ["pipe_packet_msg_id"]=>
  int(3)
  ["session_round"]=>
  int(1)
  ["min_fd"]=>
  int(4)
  ["max_fd"]=>
  int(25)
  ["worker_request_count"]=>
  int(0)
  ["worker_response_count"]=>
  int(1)
  ["worker_dispatch_count"]=>
  int(1)
  ["task_idle_worker_num"]=>
  int(4)
  ["tasking_num"]=>
  int(0)
  ["coroutine_num"]=>
  int(1)
  ["coroutine_peek_num"]=>
  int(1)
  ["task_queue_num"]=>
  int(1)
  ["task_queue_bytes"]=>
  int(1)
}
```

参数 | 作用
---|---
start_time | 服务器启动的时间
connection_num | 当前连接的数量
abort_count | 拒绝了多少个连接
accept_count | 接受了多少个连接
close_count | 关闭的连接数量
worker_num  | 开启了多少个worker进程
task_worker_num  | 开启了多少个task_worker进程【`v4.5.7`可用】
user_worker_num  | 开启了多少个task worker进程
idle_worker_num | 空闲的worker进程数
dispatch_count | Server发送到Worker的包数量【`v4.5.7`可用，仅在[SWOOLE_PROCESS](/learn?id=swoole_process)模式下有效】
request_count | Server收到的请求次数【只有onReceive、onMessage、onRequset、onPacket四种数据请求计算request_count】
response_count | Server返回的响应次数
total_recv_bytes| 数据接收总数
total_send_bytes | 数据发送总数
pipe_packet_msg_id | 进程间通信id
session_round | 起始session id
min_fd | 最小的连接fd
max_fd | 最大的连接fd
worker_request_count | 当前Worker进程收到的请求次数【worker_request_count超过max_request时工作进程将退出】
worker_response_count | 当前Worker进程响应次数
worker_dispatch_count | master进程向当前Worker进程投递任务的计数，在[master进程](/learn?id=reactor线程)进行dispatch时增加计数
task_idle_worker_num | 空闲的task进程数
tasking_num | 正在工作的task进程数
coroutine_num | 当前协程数量【用于Coroutine】，想获取更多信息参考[此节](/coroutine/gdb)
coroutine_peek_num | 全部协程数量
task_queue_num | 消息队列中的 task 数量【用于 Task】
task_queue_bytes | 消息队列的内存占用字节数【用于 Task】

## task()

异步投递任务。先设置 [task_worker_num](/server/setting?id=task_worker_num) 并注册 [onTask](/server/events?id=ontask)。

```php
Swoole\Server->task(mixed $data, int $taskWorkerIndex = -1, ?callable $finishCallback = null): int|false
```

* `$data` 为任务数据。字符串以外的值需要能够序列化。大数据可能通过临时文件传递。
* `$taskWorkerIndex` 默认为 `-1`，由服务端调度。指定目标时，使用 `0` 到 `task_worker_num - 1` 的索引。此索引与 `$server->worker_id` 的编号范围不同。
* `$finishCallback` 仅接收当前任务的结果，优先于 [onFinish](/server/events?id=onfinish)。两者的参数格式相同。只有事件 Worker 投递的任务可接收结果，Master、Manager 和自定义进程投递的任务为单向任务。

成功返回任务编号。6.3.3 的各 Worker 共享任务计数器，`0` 也是有效编号。使用 `=== false` 检查失败。未启动服务、未配置 Task Worker、指定的索引超出上限或在 Task Worker 中再次投递时会触发警告并返回 `false`。

下面的服务只注册独立完成回调。向 `127.0.0.1:9501` 发送 `hello`，客户端收到 `HELLO`，服务端打印任务编号。

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 1, 'task_worker_num' => 1]);
$server->on('Receive', function (Server $server, int $fd, int $reactorId, string $data) {
    $id = $server->task($data, -1, function (Server $server, int $taskId, string $result) use ($fd) {
        echo "finished $taskId\n";
        $server->send($fd, $result);
    });
    if ($id === false) {
        $server->close($fd);
    }
});
$server->on('Task', function (Server $server, int $taskId, int $sourceWorkerId, string $data) {
    return strtoupper($data);
});
$server->start();
```

## taskwait()

```php
Swoole\Server->taskwait(mixed $data, float $timeout = 0.5, int $taskWorkerIndex = -1): mixed
```

仅在事件 Worker 中调用。参数 `$data` 和 `$taskWorkerIndex` 与 [task()](/server/methods?id=task) 相同。`$timeout` 的单位为秒，默认 `0.5`。在协程中等待只挂起当前协程，协程外等待会阻塞当前 Worker。

直接返回任务结果，不触发 `onFinish`。超时或失败返回 `false`。等待超时不会取消已投递的任务。若业务结果也可能为 `false`，可将结果封装为数组。参见[完整示例](/server/setting?id=task_use_object)。

## taskWaitMulti()

!> 每批任务数量必须小于 `1024`。

从事件 Worker 向 Task Worker 批量投递任务，等待结果。需要配置 `task_worker_num` 并注册 `onTask`。

```php
Swoole\Server->taskWaitMulti(array $tasks, float $timeout = 0.5): false|array
```

?> 从 `v6.3.0` 起，此方法与 [taskCo()](/server/methods?id=taskco) 行为相同。在协程内只挂起当前协程，协程外阻塞当前 Worker。`$timeout` 是整批等待时间，单位为秒。

| 情况 | 返回值 |
| --- | --- |
| 至少一个任务投递成功 | 按输入顺序保留全部键，包含字符串键和不连续的整数键。投递失败、解包失败或未完成的项为 `false` |
| 部分或全部超时 | 超时项为 `false`，`swoole_last_error()` 为 `SWOOLE_ERROR_TASK_TIMEOUT`。迟到结果不会修改已返回的数组 |
| 空数组或全部投递失败 | 整体返回 `false`，错误码为 `SWOOLE_ERROR_TASK_DISPATCH_FAIL` |
| 批次初始化或结果文件读取失败 | 整体返回 `false` |

旧代码依赖连续数字下标时，先调用 `array_values($tasks)`。若业务结果也可能是 `false`，建议在 `onTask` 中将结果包装成数组。

!> 6.3.3 中，若上一批超时任务的结果在当前协程等待下一批时到达，`swoole_last_error()` 可能仍为 `SWOOLE_ERROR_TASK_TIMEOUT`（`2003`），即使新一批已完整返回。请先检查本次调用的返回值和各项结果，再结合错误码判断。

## taskCo()

`v6.3.0` 起也可在非协程 Worker 中调用。参数、调度方式和错误处理见 [taskWaitMulti()](/server/methods?id=taskwaitmulti)。

```php
Swoole\Server->taskCo(array $tasks, float $timeout = 0.5): array|false
```

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9502);
$server->set(['worker_num' => 1, 'task_worker_num' => 2]);
$server->on('Task', function ($server, $taskId, $workerId, $data) {
    return strtoupper($data);
});
$server->on('Request', function ($request, $response) use ($server) {
    $results = $server->taskCo(['name' => 'ada', 7 => 'php'], 1.0);
    if ($results === false) {
        $response->status(503);
        $response->end('Batch failed');
        return;
    }
    if (in_array(false, $results, true)) {
        $response->status(503);
    }
    $response->header('Content-Type', 'application/json');
    $response->end(json_encode($results));
});
$server->start();
```

执行 `curl http://127.0.0.1:9502/`。两个任务均成功时返回 `{"name":"ADA","7":"PHP"}`。

## finish()

```php
Swoole\Server->finish(mixed $data): bool
```

在同步 `onTask` 回调中向投递方发送结果。成功返回 `true`，失败返回 `false`。如果只需一个结果，调用后直接结束回调，或省略此调用并返回非 `null` 值。两种方式一起使用会尝试发送两次结果。

!> 开启 [task_enable_coroutine](/server/setting?id=task_enable_coroutine) 后，调用此方法会触发致命错误。请改用 [Task->finish()](/server/task_class?id=finish)。

## heartbeat()

主动检查超过空闲时间限制的连接。请先配置 [heartbeat_check_interval](/server/setting?id=heartbeat_check_interval)。

```php
Swoole\Server->heartbeat(bool $ifCloseConnection = false): false|array
```

6.3.3 的反射声明将默认值列为 `true`，但省略参数时实现只列出超时连接。建议显式传入布尔值。成功时返回连接 ID 数组，服务未启动或未配置心跳检测时返回 `false`。

```php
$idle = $server->heartbeat(false);
if ($idle !== false) {
    echo count($idle), PHP_EOL;
}
```

传入 `true` 会同时关闭这些连接。

## getLastError()

获取最近一次操作错误的错误码。业务代码中可以根据错误码类型执行不同的逻辑。

```php
Swoole\Server->getLastError(): int
```

  * **返回值**

错误码 | 解释
---|---
1001 | 连接已经被`Server`端关闭了，出现这个错误一般是代码中已经执行了`$server->close()`关闭了某个连接，但仍然调用`$server->send()`向这个连接发送数据
1002 | 连接已被`Client`端关闭了，`Socket`已关闭无法发送数据到对端
1003 | 正在执行`close`，[onClose](/server/events?id=onclose)回调函数中不得使用`$server->send()`
1004 | 连接已关闭
1005 | 连接不存在，传入`$fd` 可能是错误的
1007 | 接收到了超时的数据，`TCP`关闭连接后，可能会有部分数据残留在[unixSocket](/learn?id=什么是IPC)缓存区内，这部分数据会被丢弃
1008 | 发送缓存区已满无法执行`send`操作，出现这个错误表示这个连接的对端无法及时收数据导致发送缓存区已塞满
1202 | 发送的数据超过了 [server->buffer_output_size](/server/setting?id=buffer_output_size) 设置
9007 | 仅在使用[dispatch_mode](/server/setting?id=dispatch_mode)=3时出现，表示当前没有可用的进程，可以调大`worker_num`进程数量

## getSocket()

成功返回 PHP `sockets` 扩展的 `\Socket` 对象，失败返回 `false`。

```php
Swoole\Server->getSocket(int $port = 0): false|\Socket
```

!> 此方法需要依赖PHP的`sockets`扩展，并且编译`Swoole`时需要开启`--enable-sockets`选项

  * **监听端口**

    * 使用`listen`方法增加的端口，可以使用`Swoole\Server\Port`对象提供的`getSocket`方法。

    ```php
    $port = $server->listen('127.0.0.1', 9502, SWOOLE_SOCK_TCP);
    $socket = $port->getSocket();
    ```

    * 使用`socket_set_option`函数可以设置更底层的一些`socket`参数。

    ```php
    $socket = $server->getSocket();
    if (!socket_set_option($socket, SOL_SOCKET, SO_REUSEADDR, 1)) {
        echo 'Unable to set option on socket: '. socket_strerror(socket_last_error()) . PHP_EOL;
    }
    ```

**本机组播**

在 Linux 上，将 UDP 套接字绑定到组播地址，使用 `MCAST_JOIN_GROUP` 在回环接口 `lo` 上加入组。仅绑定 `127.0.0.1` 时，发到组播地址的数据报无法匹配该监听地址。先运行接收端，再从另一个终端运行发送端。

```php
<?php
use Swoole\Server;

$group = '224.10.20.30';
$server = new Server($group, 9905, SWOOLE_BASE, SWOOLE_SOCK_UDP);
$server->set(['worker_num' => 1]);
$socket = $server->getSocket();
if (!$socket || !socket_set_option($socket, IPPROTO_IP, MCAST_JOIN_GROUP, [
    'group' => $group,
    'interface' => 'lo',
])) {
    throw new RuntimeException('Unable to join multicast group');
}
$server->on('Packet', function (Server $server, string $data, array $peer) {
    $server->sendto($peer['address'], $peer['port'], "Swoole: $data");
});
$server->start();
```

发送端使用回环接口并将组播 TTL 设为 `0`。预期输出为 `Swoole: local`。

```php
<?php
$socket = socket_create(AF_INET, SOCK_DGRAM, SOL_UDP);
if (!$socket ||
    !socket_set_option($socket, IPPROTO_IP, IP_MULTICAST_IF, 'lo') ||
    !socket_set_option($socket, IPPROTO_IP, IP_MULTICAST_TTL, 0) ||
    !socket_set_option($socket, IPPROTO_IP, IP_MULTICAST_LOOP, 1)) {
    throw new RuntimeException('Cannot configure loopback multicast');
}
socket_set_option($socket, SOL_SOCKET, SO_RCVTIMEO, ['sec' => 2, 'usec' => 0]);
socket_sendto($socket, 'local', 5, 0, '224.10.20.30', 9905);
if (socket_recvfrom($socket, $reply, 1024, 0, $address, $port) === false) {
    throw new RuntimeException('No multicast reply');
}
echo $reply, PHP_EOL;
socket_close($socket);
```

## protect()

设置客户端连接为保护状态，不被心跳线程切断。

```php
Swoole\Server->protect(int $fd, bool $is_protected = true): bool
```

  * **参数**

    * `int $fd`

      * 功能：指定客户端连接`fd`
      * 默认值：无
      * 其它值：无

    * `bool $is_protected`

      * 功能：设置的状态
      * 默认值：true 【表示保护状态】
      * 其它值：false 【表示不保护】

  * **返回值**

    * 返回`true`表示操作成功，返回`false`表示操作失败

## confirm()

确认连接，与[enable_delay_receive](/server/setting?id=enable_delay_receive)配合使用。当客户端建立连接后，并不监听可读事件，仅触发[onConnect](/server/events?id=onconnect)事件回调，在[onConnect](/server/events?id=onconnect)回调中执行`confirm`确认连接，这时服务器才会监听可读事件，接收来自客户端连接的数据。

!> Swoole版本 >= `v4.5.0` 可用

```php
Swoole\Server->confirm(int $fd): bool
```

  * **参数**

    * `int $fd`

      * 功能：连接的唯一标识符
      * 默认值：无
      * 其它值：无

  * **返回值**
  
    * 确认成功返回`true`
    * `$fd`对应的连接不存在、已关闭或已经处于监听状态时，返回`false`，确认失败

  * **用途**
  
    此方法一般用于保护服务器，避免收到流量过载攻击。当收到客户端连接时[onConnect](/server/events?id=onconnect)函数触发，可判断来源`IP`，是否允许向服务器发送数据。

  * **示例**
    
```php
<?php
//创建Server对象，监听 127.0.0.1:9501端口
$serv = new Swoole\Server("127.0.0.1", 9501);
$serv->set([
    'worker_num' => 1,
    'enable_delay_receive' => true,
]);

//监听连接进入事件
$serv->on('Connect', function ($serv, $fd) {
    //在这里检测这个$fd，没问题再confirm
    $serv->confirm($fd);
});

//监听数据接收事件
$serv->on('Receive', function ($serv, $fd, $reactor_id, $data) {
    $serv->send($fd, "Server: " . $data);
});

//监听连接关闭事件
$serv->on('Close', function ($serv, $fd) {
    echo "Client: Close.\n";
});

//启动服务器
$serv->start();
```

## getWorkerId()

获取当前`Worker`进程`id`（非进程的`PID`），和[onWorkerStart](/server/events?id=onworkerstart)时的`$workerId`一致

```php
Swoole\Server->getWorkerId(): int|false
```

!> Swoole版本 >= `v4.5.0RC1` 可用

## getWorkerPid()

获取指定`Worker`进程的`PID`

```php
Swoole\Server->getWorkerPid(int $worker_id = -1): int|false
```

  * **参数**

    * `int $worker_id`

      * 功能：获取指定进程的pid
      * 默认值：-1，【-1表示当前进程】
      * 其它值：无

!> Swoole版本 >= `v4.5.0RC1` 可用

## getWorkerStatus()

获取`Worker`进程状态

```php
Swoole\Server->getWorkerStatus(int $worker_id = -1): int|false
```

!> Swoole版本 >= `v4.5.0RC1` 可用

  * **参数**

    * `int $worker_id`

      * 功能：获取进程状态
      * 默认值：-1，【-1表示当前进程】
      * 其它值：无

  * **返回值**
  
    * 返回`Worker`进程状态，参考进程状态值
    * 不是`Worker`进程或者进程不存在返回`false`

  * **进程状态值**

    常量 | 值 | 说明 | 版本依赖
    ---|---|---|---
    SWOOLE_WORKER_BUSY | 1 | 忙碌 | v4.5.0RC1
    SWOOLE_WORKER_IDLE | 2 | 空闲 | v4.5.0RC1
    SWOOLE_WORKER_EXIT | 3 | [reload_async](/server/setting?id=reload_async)启用的情况下，同一个worker_id可能有2个进程，一个新的一个老的，老进程读取到的状态码是 EXIT。 | v4.5.5

## getManagerPid()

获取当前服务的`Manager`进程`PID`

```php
Swoole\Server->getManagerPid(): int
```

!> Swoole版本 >= `v4.5.0RC1` 可用

## getMasterPid()

获取当前服务的`Master`进程`PID`

```php
Swoole\Server->getMasterPid(): int
```

!> Swoole版本 >= `v4.5.0RC1` 可用

## addCommand()

添加一个自定义命令`command`

```php
Swoole\Server->addCommand(string $name, int $accepted_process_types, callable $callback): bool
```

!> -Swoole版本 >= `v4.8.0` 可用         
  -该函数只能在服务未启动前调用，存在同名命令的话会直接返回`false`

* **参数**

    * `string $name`

        * 功能：`command` 名称
        * 默认值：无
        * 其它值：无

    * `int $accepted_process_types`

      * 功能：接受请求的进程类型，想支持多个进程类型的可以通过`|`连接，例如`SWOOLE_SERVER_COMMAND_MASTER | SWOOLE_SERVER_COMMAND_MANAGER`
      * 默认值：无
      * 其它值：
        * `SWOOLE_SERVER_COMMAND_MASTER` master进程
        * `SWOOLE_SERVER_COMMAND_MANAGER` manager进程
        * `SWOOLE_SERVER_COMMAND_EVENT_WORKER` worker进程
        * `SWOOLE_SERVER_COMMAND_TASK_WORKER` task进程

    * `callable $callback`

        * 功能：回调函数，它拥有两个入参，一个是`Swoole\Server`的类，另一个是用户自定义的变量，该变量就是通过`Swoole\Server::command()`的第4个参数传递的。
        * 默认值：无
        * 其它值：无

* **返回值**

    * 返回`true`表示添加自定义命令成功，返回`false`表示失败

## command()

!> `v6.3.0` 的 `SWOOLE_THREAD` 模式仅支持主线程在启动前注册 `SWOOLE_SERVER_COMMAND_MASTER` 目标，并从主线程调用 `command()`。其他线程调用返回 `false`，错误码为 `SWOOLE_ERROR_SERVER_UNRELATED_THREAD`。主线程调用其他目标会得到 `SWOOLE_ERROR_OPERATION_NOT_SUPPORT`。


调用定义的自定义命令`command`

```php
Swoole\Server->command(string $name, int $process_id, int $process_type, mixed $data, bool $json_decode = true): false|string|array
```

!>Swoole版本 >= `v4.8.0` 可用，`SWOOLE_PROCESS`和`SWOOLE_BASE`模式下，该函数只能用于`master`进程。  


* **参数**

    * `string $name`

        * 功能：`command` 名称
        * 默认值：无
        * 其它值：无

    * `int $process_id`

        * 功能：进程ID
        * 默认值：无
        * 其它值：无

    * `int $process_type`

        * 功能：进程请求类型，下面的其他值只能选择一个。
        * 默认值：无
        * 其它值：
          * `SWOOLE_SERVER_COMMAND_MASTER` master进程
          * `SWOOLE_SERVER_COMMAND_MANAGER` manager进程
          * `SWOOLE_SERVER_COMMAND_EVENT_WORKER` worker进程
          * `SWOOLE_SERVER_COMMAND_TASK_WORKER` task进程

    * `mixed $data`

        * 功能：请求的数据，该数据必须可以序列化
        * 默认值：无
        * 其它值：无

    * `bool $json_decode`

        * 功能：是否使用`json_decode`解析
        * 默认值：true
        * 其它值：false
  
  * **使用示例**
```php
<?php
use Swoole\Http\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 2]);
$server->addCommand('get_pid', SWOOLE_SERVER_COMMAND_MASTER | SWOOLE_SERVER_COMMAND_EVENT_WORKER,
    function ($server, $data) {
        return json_encode(['pid' => getmypid()]);
    }
);
$server->on('start', function (Server $server) {
    try {
        $master = $server->command('get_pid', 0, SWOOLE_SERVER_COMMAND_MASTER, []);
        $worker = $server->command('get_pid', 1, SWOOLE_SERVER_COMMAND_EVENT_WORKER, []);
        var_dump($master['pid'] === $server->getMasterPid());
        var_dump($worker['pid'] === $server->getWorkerPid(1));
    } finally {
        $server->shutdown();
    }
});
$server->on('request', function ($request, $response) {
    $response->end('ok');
});
$server->start();
```
