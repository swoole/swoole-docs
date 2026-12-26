# 基础知识

## 四种设置回调函数的方式

以下示例均使用 `Swoole\Http\Server`。先创建 `$server`，选择一种方式注册 `Request` 回调，最后调用 `$server->start()`。访问 `http://127.0.0.1:9501/` 可看到 `hello world`。

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1]);
// Register one Request callback here.
$server->start();
```

* **匿名函数**。使用 `use` 引入外部变量。

```php
$message = 'hello world';
$server->on('Request', function ($request, $response) use ($message) {
    $response->end($message);
});
```

* **类静态方法**。也可以写成 `'Handler::handle'`。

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

* **具名函数**

```php
function handleRequest($request, $response)
{
    $response->end('hello world');
}
$server->on('Request', 'handleRequest');
```

* **对象方法**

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

## 同步IO/异步IO

顺序执行的 PHP 代码也可以并发处理请求。关键在于等待 I/O 时，当前线程能否继续执行其他任务。

* 阻塞调用会让整个线程等待。例如，在 Worker 中使用未启用 Hook 的同步数据库客户端时，其他请求也可能被延迟。
* 协程客户端等待网络数据时会挂起当前协程。事件循环可以调度其他协程，数据就绪后再恢复执行。

[enable_coroutine](/server/setting?id=enable_coroutine) 控制是否为相应的服务端回调创建协程。[Runtime Hook](/runtime) 控制哪些受支持的 PHP 操作可以在协程中让出执行权。使用前请检查编译选项和 Hook 标志，例如 `SWOOLE_HOOK_ALL` 默认不包含 `SWOOLE_HOOK_MONGODB`。

### 同步IO转换成异步IO

启用 [Runtime Hook](/runtime) 后，协程在等待受支持的 I/O 操作时会让出执行权。对于可监听的流，也可以使用 [Event](/event) 在文件描述符就绪时执行回调。

**监听文件变化**

下面的示例需要 Linux 和 PHP 的 `inotify` 扩展。先用 `inotify_add_watch()` 指定监控目标，再用 `Event::add()` 监听通知流。写入并关闭临时文件后，回调输出 `file updated` 并移除监听。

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

**在自定义进程中发送消息**

[addProcess()](/server/methods?id=addprocess) 创建的自定义进程可以通过 [sendMessage()](/server/methods?id=sendmessage) 向 Worker 发送数据。下面的进程用定时器发送一次消息，Worker 在 `PipeMessage` 回调中打印 `hello` 并关闭服务。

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

不要在死循环中连续发送消息。接收方处理不及时，管道缓冲区可能写满。检查发送结果并限制重试次数。Task Worker 的协程支持由 [task_enable_coroutine](/server/setting?id=task_enable_coroutine) 控制。

## 什么是EventLoop

所谓`EventLoop`，即事件循环，可以简单的理解为epoll_wait，会把所有要发生事件的句柄（fd）加入到`epoll_wait`中，这些事件包括可读，可写，出错等。

对应的进程就阻塞在`epoll_wait`这个内核函数上，当发生了事件(或超时)后`epoll_wait`这个函数就会结束阻塞返回结果，就可以回调相应的PHP函数，例如，收到客户端发来的数据，回调`onReceive`回调函数。

当有大量的fd放入到了`epoll_wait`中，并且同时产生了大量的事件，`epoll_wait`函数返回的时候就会挨个调用相应的回调函数，叫做一轮事件循环，即IO多路复用，然后再次阻塞调用`epoll_wait`进行下一轮事件循环。

## TCP数据包边界问题

TCP 提供有序的字节流。一次发送可能被拆成多次读取，多次发送也可能合并为一次读取，即使只有一个客户端也不例外。双方必须约定消息边界。HTTP、WebSocket 和 MQTT 可以使用 Swoole 内置的协议解析器。自定义协议常用以下两种方式。

**EOF 结束符**

以下配置片段中的 `$server` 和 `$client` 分别为 `Swoole\Server` 和 `Swoole\Client` 对象。应在启动服务端和连接客户端之前分别设置。每条消息末尾加上 `\r\n`，正文中不能出现该序列。

```php
$settings = ['open_eof_split' => true, 'package_eof' => "\r\n"];
$server->set($settings);
$client->set($settings);
```

`open_eof_split` 搜索每个结束符。一次写入 `"hello\r\nworld\r\n"` 会产生两条消息，收到的数据仍包含结束符。

```php
$settings = ['open_eof_check' => true, 'package_eof' => "\r\n"];
$server->set($settings);
$client->set($settings);
```

`open_eof_check` 只检查缓冲区末尾。一次 `Receive` 回调可能收到多条消息，适用于发出一个请求并等待响应后再发送下一个请求的协议。两种设置任选其一。

**固定包头和包体**

下面使用 2 字节无符号大端整数保存正文长度。长度字段从偏移量 `0` 开始，正文从偏移量 `2` 开始。正文最多 `65535` 字节，完整消息最多 `65537` 字节。

```php
$server->set([
    'open_length_check' => true,
    'package_max_length' => 65537,
    'package_length_type' => 'n',
    'package_length_offset' => 0,
    'package_body_offset' => 2,
]);
```

客户端发送 `pack('n', 5) . 'hello'` 时，`Receive` 回调收到包含包头的 7 字节数据。发送前检查正文长度，避免 `pack('n', ...)` 截断超出范围的值。参见 [open_length_check](/server/setting?id=open_length_check)。

## 什么是IPC

同一台主机上两个进程间通信(简称IPC)的方式有很多种，在Swoole下使用了2种方式`Unix Socket`和`sysvmsg`，下面分别介绍：

- **Unix Socket**  

    全名 UNIX Domain Socket, 简称`UDS`, 使用套接字的API(socket，bind，listen，connect，read，write，close等)，和TCP/IP不同的是不需要指定ip和port，而是通过一个文件名来表示(例如FPM和Nginx之间的`/tmp/php-fcgi.sock`)，UDS是Linux内核实现的全内存通信，无任何`IO`消耗。在`1`进程`write`，`1`进程`read`，每次读写`1024`字节数据的测试中，`100`万次通信仅需`1.02`秒，而且功能非常的强大，`Swoole`下默认用的就是这种IPC方式。  
      
    * **`SOCK_STREAM` 和 `SOCK_DGRAM`**  

        - `Swoole`下面使用`UDS`通讯有两种类型，`SOCK_STREAM` 和 `SOCK_DGRAM`，可以简单的理解为TCP和UDP的区别，当使用`SOCK_STREAM`类型的时候同样需要考虑[TCP数据包边界问题](/learn?id=tcp数据包边界问题)。   
        - 当使用`SOCK_DGRAM`类型的时候不需要考虑TCP数据包边界问题，每个`send()`的数据都是有边界的，发送多大的数据接收的时候就收到多大的数据，没有传输过程中的丢包、乱序问题，`send`写入和`recv`读取的顺序是完全一致的。`send`返回成功后一定是可以`recv`到。 

    在IPC传输的数据比较小时非常适合用`SOCK_DGRAM`这种方式，**由于`IP`包每个最大有64k的限制，所以用`SOCK_DGRAM`进行IPC时候单次发送数据不能大于64k，同时要注意收包速度太慢操作系统缓冲区满了会丢弃包，因为UDP是允许丢包的，可以适当调大缓冲区**。

- **sysvmsg**
     
    即Linux提供的`消息队列`，这种`IPC`方式通过一个文件名来作为`key`进行通讯，这种方式非常的不灵活，实际项目使用的并不多，不做过多介绍。

    * **此种IPC方式只有两个场景下有用:**

        - 防止丢数据，如果整个服务都挂掉，再次启动队列中的消息也在，可以继续消费，**但同样有脏数据的问题**。
        - 可以外部投递数据，比如Swoole下的`Worker进程`通过消息队列给`Task进程`投递任务，第三方的进程也可以投递任务到队列里面让Task消费，甚至可以在命令行手动添加消息到队列。

## Master进程、Reactor线程、Worker进程、Task进程、Manager进程的区别与联系 :id=diff-process

### Master进程

* Master进程是一个多线程进程，参考[进程/线程结构图](/server/init?id=process-structure)

### Reactor线程

* Reactor线程是在Master进程中创建的线程
* 负责维护客户端`TCP`连接、处理网络`IO`、处理协议、收发数据
* 不执行任何PHP代码
* 将`TCP`客户端发来的数据缓冲、拼接、拆分成完整的一个请求数据包

### Worker进程

* 接受由`Reactor`线程投递的请求数据包，并执行`PHP`回调函数处理数据
* 生成响应数据并发给`Reactor`线程，由`Reactor`线程发送给`TCP`客户端
* 可以是异步非阻塞模式，也可以是同步阻塞模式
* `Worker`以多进程的方式运行

### TaskWorker进程

* 接受由`Worker`进程通过 Swoole\Server->[task](/server/methods?id=task)/[taskwait](/server/methods?id=taskwait)/[taskCo](/server/methods?id=taskCo)/[taskWaitMulti](/server/methods?id=taskWaitMulti) 方法投递的任务
* 处理任务，并将结果数据返回（使用 [Swoole\Server->finish](/server/methods?id=finish)）给`Worker`进程
* 完全是**同步阻塞**模式
* `TaskWorker`以多进程的方式运行，[task完整示例](/start/start_task)

### Manager进程

* 负责创建/回收`worker`/`task`进程

他们之间的关系可以理解为`Reactor`就是`nginx`，`Worker`就是`PHP-FPM`。`Reactor`线程异步并行地处理网络请求，然后再转发给`Worker`进程中去处理。`Reactor`和`Worker`间通过[unixSocket](/learn?id=什么是IPC)进行通信。

在`PHP-FPM`的应用中，经常会将一个任务异步投递到`Redis`等队列中，并在后台启动一些`PHP`进程异步地处理这些任务。`Swoole`提供的`TaskWorker`是一套更完整的方案，将任务的投递、队列、`PHP`任务处理进程管理合为一体。通过底层提供的`API`可以非常简单地实现异步任务的处理。另外`TaskWorker`还可以在任务执行完成后，再返回一个结果反馈到`Worker`。

`Swoole`的`Reactor`、`Worker`、`TaskWorker`之间可以紧密的结合起来，提供更高级的使用方式。

一个更通俗的比喻，假设`Server`就是一个工厂，那`Reactor`就是销售，接受客户订单。而`Worker`就是工人，当销售接到订单后，`Worker`去工作生产出客户要的东西。而`TaskWorker`可以理解为行政人员，可以帮助`Worker`干些杂事，让`Worker`专心工作。

如图：

![process_demo](_images/server/process_demo.png)

## Server的三种运行模式介绍

在`Swoole\Server`构造函数的第三个参数，可以填3个常量值 -- [SWOOLE_BASE](/learn?id=swoole_base)，[SWOOLE_PROCESS](/learn?id=swoole_process)和启用线程支持后可用的 [SWOOLE_THREAD](/learn?id=swoole_thread)，下面将分别介绍这三个模式的区别以及优缺点

### SWOOLE_PROCESS

SWOOLE_PROCESS模式的`Server`所有客户端的TCP连接都是和[主进程](/learn?id=reactor线程)建立的，内部实现比较复杂，用了大量的进程间通信、进程管理机制。适合业务逻辑非常复杂的场景。`Swoole`提供了完善的进程管理、内存保护机制。
在业务逻辑非常复杂的情况下，也可以长期稳定运行。

`Swoole`在[Reactor](/learn?id=reactor线程)线程中提供了`Buffer`的功能，可以应对大量慢速连接和逐字节的恶意客户端。

#### 进程模式的优点：

* 连接与数据请求发送是分离的，不会因为某些连接数据量大某些连接数据量小导致`Worker`进程不均衡
* `Worker`进程发生致命错误时，连接并不会被切断
* 可实现单连接并发，仅保持少量`TCP`连接，请求可以并发地在多个`Worker`进程中处理

#### 进程模式的缺点：

* 存在`2`次`IPC`的开销，`master`进程与`worker`进程需要使用[unixSocket](/learn?id=什么是IPC)进行通信
* `SWOOLE_PROCESS`不支持PHP ZTS，在这种情况下只能使用`SWOOLE_BASE`或者设置[single_thread](/server/setting?id=single_thread)为true

### SWOOLE_BASE

SWOOLE_BASE这种模式就是传统的异步非阻塞`Server`。与`Nginx`和`Node.js`等程序是完全一致的。

[worker_num](/server/setting?id=worker_num)参数对于`BASE`模式仍然有效，会启动多个`Worker`进程。

当有TCP连接请求进来的时候，所有的Worker进程去争抢这一个连接，并最终会有一个worker进程成功直接和客户端建立TCP连接，之后这个连接的所有数据收发直接和这个worker通讯，不经过主进程的Reactor线程转发。

* `BASE`模式下没有`Master`进程的角色，只有[Manager](/learn?id=manager进程)进程的角色。
* 每个`Worker`进程同时承担了[SWOOLE_PROCESS](/learn?id=swoole_process)模式下[Reactor](/learn?id=reactor线程)线程和`Worker`进程两部分职责。
* `BASE`模式下`Manager`进程是可选的，当设置了`worker_num=1`，并且没有使用`Task`和`MaxRequest`特性时，底层将直接创建一个单独的`Worker`进程，不创建`Manager`进程

#### BASE模式的优点：

* `BASE`模式没有`IPC`开销，性能更好
* `BASE`模式代码更简单，不容易出错

#### BASE模式的缺点：

* `TCP`连接是在`Worker`进程中维持的，所以当某个`Worker`进程挂掉时，此`Worker`内的所有连接都将被关闭
* 少量`TCP`长连接无法利用到所有`Worker`进程
* `TCP`连接与`Worker`是绑定的，长连接应用中某些连接的数据量大，这些连接所在的`Worker`进程负载会非常高。但某些连接数据量小，所以在`Worker`进程的负载会非常低，不同的`Worker`进程无法实现均衡。
*  如果回调函数中有阻塞操作会导致`Server`退化为同步模式，此时容易导致TCP的[backlog](/server/setting?id=backlog)队列塞满问题。

#### BASE模式的适用场景：

如果客户端连接之间不需要交互，可以使用`BASE`模式。如`Memcache`、`HTTP`服务器等。

#### BASE模式的限制 :id=base-limits

在 `BASE` 模式下，[Server 方法](/server/methods)除了 [send](/server/methods?id=send) 和 [close](/server/methods?id=close)以外，其他的方法都**不支持**跨进程执行。

!> v4.5.x 版本的 `BASE` 模式下仅`send`方法支持跨进程执行；v4.6.x 版本中只有`send`和`close`方法支持。

### SWOOLE_THREAD

从 `v6.0` 起，可以在同一进程中运行多个 Worker 线程。只有 PHP 使用 `--enable-zts` 编译且 Swoole 启用了 `--enable-swoole-thread` 时才能使用此模式。使用 `defined('SWOOLE_THREAD')` 检查当前扩展是否提供该常量。

* [worker_num](/server/setting?id=worker_num) 设置 Worker 线程数。每个线程有独立的 PHP 执行环境，需要分别加载代码和初始化变量。
* 线程可并行工作，各线程内也可以使用协程。跨线程共享数据时，使用支持线程间传递的对象，参见 [Swoole\Thread](/thread/thread)。
* 所有线程位于同一进程中。原生代码崩溃会影响整个服务，需要安排进程监控和重启。

## Process、Process\Pool、UserProcess的区别是什么 :id=process-diff

### Process

[Process](/process/process)是 Swoole 提供的进程管理模块，用来替代 PHP 的 `pcntl`。
 
* 可以方便的实现进程间通讯；
* 支持重定向标准输入和输出，在子进程内`echo`不会打印屏幕，而是写入管道，读键盘输入可以重定向为管道读取数据；
* 提供了[exec](/process/process?id=exec)接口，创建的进程可以执行其他程序，与原`PHP`父进程之间可以方便的通信；

!> 在协程环境中无法使用`Process`模块，可以使用`runtime hook`+`proc_open`实现，参考[协程进程管理](/coroutine/proc_open)

### Process\Pool

[Process\Pool](/process/process_pool)是将Server的进程管理模块封装成了PHP类，支持在PHP代码中使用Swoole的进程管理器。

在实际项目中经常需要写一些长期运行的脚本，如基于`Redis`、`Kafka`、`RabbitMQ`实现的多进程队列消费者，多进程爬虫等等，开发者需要使用`pcntl`和`posix`相关的扩展库实现多进程编程，但也需要开发者具备深厚的`Linux`系统编程功底，否则很容易出现问题，使用Swoole提供的进程管理器可大大简化多进程脚本编程工作。

* 保证工作进程的稳定性；
* 支持信号处理；
* 支持消息队列和`TCP-Socket`消息投递功能；

### UserProcess

`UserProcess`是使用[addProcess](/server/methods?id=addprocess)添加的一个用户自定义的工作进程，通常用于创建一个特殊的工作进程，用于监控、上报或者其他特殊的任务。

`UserProcess`虽然会托管到 [Manager进程](/learn?id=manager进程)，但是和 [Worker进程](/learn?id=worker进程) 相比是较为独立的进程，用于执行自定义功能。
