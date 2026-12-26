# Event

`Swoole`扩展还提供了直接操作底层`epoll/kqueue/poll/select`事件循环的接口。可将其他扩展创建的`socket`，`PHP`代码中`stream/socket`扩展创建的`socket`等加入到`Swoole`的[EventLoop](/learn?id=什么是eventloop)中，
否则第三方的$fd如果是同步IO会导致Swoole的EventLoop得不到执行，[参考案例](/learn?id=同步io转换成异步io)。

!> `Event`模块比较底层，是`epoll`的初级封装，使用者最好有IO多路复用编程经验。

## 事件优先级

1. 通过`Process::signal`设置的信号处理回调函数
2. 通过`Timer::tick`和`Timer::after`设置的定时器回调函数
3. 通过`Event::defer`设置的延迟执行函数
4. 通过`Event::cycle`设置的周期回调函数

## 方法

以下全局函数与对应的静态方法使用相同的参数和返回值。

| 静态方法 | 全局函数 |
| --- | --- |
| `Swoole\Event::add()` | `swoole_event_add()` |
| `Swoole\Event::set()` | `swoole_event_set()` |
| `Swoole\Event::isset()` | `swoole_event_isset()` |
| `Swoole\Event::write()` | `swoole_event_write()` |
| `Swoole\Event::del()` | `swoole_event_del()` |
| `Swoole\Event::exit()` | `swoole_event_exit()` |
| `Swoole\Event::defer()` | `swoole_event_defer()` |
| `Swoole\Event::cycle()` | `swoole_event_cycle()` |
| `Swoole\Event::wait()` | `swoole_event_wait()` |
| `Swoole\Event::dispatch()` | `swoole_event_dispatch()` |

即使以 `php -d swoole.use_shortname=Off` 运行，也可以使用完整函数名创建协程并注册清理回调。

```php
<?php
swoole_event_defer(function () {
    swoole_coroutine_create(function () {
        swoole_coroutine_defer(function () {
            echo "finished\n";
        });
        echo "hello\n";
    });
});
swoole_event_wait();
```

### add()

将一个`socket`加入到底层的`reactor`事件监听中。此函数可以用在`Server`或`Client`模式下。
```php
Swoole\Event::add(mixed $fd, ?callable $read_callback = null, ?callable $write_callback = null, int $events = SWOOLE_EVENT_READ): false|int
```

!> 在 `Server` 程序中使用时，必须在 `Worker` 进程启动后使用。在 `Server::start` 之前不得调用任何异步 `IO` 接口

* **参数** 

  * **`mixed $fd`**
    * **功能**：文件描述符、`stream`资源、`Socket` 对象、`object`
    * **默认值**：无
    * **其它值**：无

  * **`callable $read_callback`**
    * **功能**：可读事件回调函数
    * **默认值**：`null`
    * **其它值**：无

  * **`callable $write_callback`**
    * **功能**：为可写事件回调函数【此参数可以是字符串函数名、对象+方法、类静态方法或匿名函数，当此`socket`可读或者可写时回调指定的函数。】
    * **默认值**：`null`
    * **其它值**：无

  * **`int $events`**
    * **功能**：事件类型的掩码
    * **默认值**：`SWOOLE_EVENT_READ`
    * **其它值**：`SWOOLE_EVENT_READ`监听可读事件，`SWOOLE_EVENT_WRITE`监听可写事件，`SWOOLE_EVENT_READ|SWOOLE_EVENT_WRITE`同时监听可读可写事件

* **$fd 4种类型**

类型 | 说明
---|---
int | 文件描述符，包括`Swoole\Client->$fd`、`Swoole\Process->$pipe`或者其他`fd`
stream资源 | `stream_socket_client`/`fsockopen`创建的资源
Socket 对象 | `sockets`扩展中`socket_create`创建的对象，需要在编译时加入 [./configure --enable-sockets](/environment?id=编译选项)
object | `Swoole\Process`或`Swoole\Client`，底层自动转换为[UnixSocket](/learn?id=什么是IPC)（`Process`）或客户端连接的`socket`（`Swoole\Client`）

* **返回值**

  * 成功返回文件描述符（整数），请用 `=== false` 判断失败
  * 添加失败返回`false`，请使用`swoole_last_error`获取错误码
  * 已添加过的`socket`不能重复添加，重复添加同一个`socket`会抛出错误。可以使用`swoole_event_set`修改`socket`对应的回调函数和事件类型

  !> 使用`Swoole\Event::add`将`socket`加入到事件监听后，底层会自动将该`socket`设置为非阻塞模式

* **使用示例**

```php
<?php
use Swoole\Event;

[$reader, $writer] = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, 0);
Event::add($reader, function ($reader) {
    echo fread($reader, 8192);
    Event::del($reader);
    fclose($reader);
});
fwrite($writer, "hello\n");
echo "Finish\n";
Event::wait();
fclose($writer);
```

* **回调函数**

  * 在可读`($read_callback)`事件回调函数中必须使用`fread`、`recv`等函数读取`socket`缓存区中的数据，否则事件会持续触发，如果不希望继续读取必须使用`Swoole\Event::del`移除事件监听
  * 在可写`($write_callback)`事件回调函数中，写入`socket`之后必须调用`Swoole\Event::del`移除事件监听，否则可写事件会持续触发
  * 执行`fread`、`socket_recv`、`socket_read`、`Swoole\Client::recv`返回`false`，并且错误码为`EAGAIN`时表示当前`socket`接收缓存区内没有任何数据，这时需要加入可读监听等待[EventLoop](/learn?id=什么是eventloop)通知
  * 执行`fwrite`、`socket_write`、`socket_send`、`Swoole\Client::send`操作返回`false`，并且错误码为`EAGAIN`时表示当前`socket`发送缓存区已满，暂时不能发送数据。需要监听可写事件等待[EventLoop](/learn?id=什么是eventloop)通知

### set()

修改事件监听的回调函数和掩码。

```php
Swoole\Event::set(mixed $fd, ?callable $read_callback = null, ?callable $write_callback = null, int $events = 0): bool
```

* **参数** 

  * `$fd` 必须已注册，否则返回 `false`。`$events` 默认值为 `0`，修改监听方向时请显式传入事件掩码
  * 当`$read_callback`不为`null`时，将修改可读事件回调函数为指定的函数。
  * 当`$write_callback`不为`null`时，将修改可写事件回调函数为指定的函数。
  * 如果`$events`为`SWOOLE_EVENT_READ`，意味着只监听可读事件，停止监听可写事件。
  * 如果`$events`为`SWOOLE_EVENT_WRITE`，意味着只监听可写事件，停止监听可读事件。

  !> 注意如果监听了`SWOOLE_EVENT_READ`事件，而当前并未设置`read_callback`，底层会直接返回`false`，添加失败。`SWOOLE_EVENT_WRITE`同理。

* **状态变更**

  * 使用`Event::add`或`Event::set`设置了可读事件回调，但并未监听`SWOOLE_EVENT_READ`可读事件，这时底层仅保存回调函数的信息，并不会产生任何事件回调。
  * 可以使用`Event::set($fd, null, null, SWOOLE_EVENT_READ | SWOOLE_EVENT_WRITE)`，修改监听的事件类型，这时底层会触发可读事件。

* **释放回调函数**

!> 注意`Event::set`只能替换回调函数，但并不能释放事件回调函数。如：`Event::set($fd, null, null, SWOOLE_EVENT_READ | SWOOLE_EVENT_WRITE)`，参数中传入的`read_callback`和`write_callback`为`null`，表示不对`Event::add`设置的回调函数进行修改，而不是将事件回调函数设为`null`。

只有调用`Event::del`清除事件监听时，底层才会释放`read_callback`和`write_callback`事件回调函数。

### isset()

检测传入的`$fd`是否已加入了事件监听。

```php
Swoole\Event::isset(mixed $fd, int $events = SWOOLE_EVENT_READ | SWOOLE_EVENT_WRITE): bool
```

* **参数** 

  * **`mixed $fd`**
    * **功能**：任意的socket文件描述符【参考 [Event::add](/event?id=add) 文档】
    * **默认值**：无
    * **其它值**：无

  * **`int $events`**
    * **功能**：检测的事件类型
    * **默认值**：`SWOOLE_EVENT_READ | SWOOLE_EVENT_WRITE`
    * **其它值**：无

* **$events**

事件类型 | 说明
---|---
`SWOOLE_EVENT_READ` | 是否监听了可读事件
`SWOOLE_EVENT_WRITE` | 是否监听了可写事件
`SWOOLE_EVENT_READ \| SWOOLE_EVENT_WRITE` | 监听可读或可写事件

* **使用示例**

```php
<?php
use Swoole\Event;

[$reader, $writer] = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, 0);
Event::add($reader, function ($reader) {
    echo fread($reader, 8192);
    Event::del($reader);
    fclose($reader);
});
var_dump(Event::isset($reader, SWOOLE_EVENT_READ));
var_dump(Event::isset($reader, SWOOLE_EVENT_WRITE));
fwrite($writer, "hello\n");
Event::wait();
fclose($writer);
```

### write()

用于PHP自带`stream/sockets`扩展创建的socket，使用`fwrite/socket_send`等函数向对端发送数据。当发送的数据量较大，socket写缓存区已满，就会发送阻塞等待或者返回[EAGAIN](/other/errno?id=linux)错误。

`Event::write`函数可以将`stream/sockets`资源的数据发送变成**异步**的，当缓冲区满了或者返回[EAGAIN](/other/errno?id=linux)，Swoole底层会将数据加入到发送队列，并监听可写。socket可写时Swoole底层会自动写入

```php
Swoole\Event::write(mixed $fd, string $data): bool
```

* **参数** 

  * **`mixed $fd`**
    * **功能**：任意的socket文件描述符【参考 [Event::add](/event?id=add) 文档】
    * **默认值**：无
    * **其它值**：无

  * **`string $data`**
    * **功能**：要发送的数据 【发送数据的长度不得超过`Socket`缓存区尺寸】
    * **默认值**：无
    * **其它值**：无

!> `Event::write`不能用于`SSL/TLS`等有隧道加密的`stream/sockets`资源  
`Event::write`操作成功后，会自动将该`$socket`设置为非阻塞模式

* **使用示例**

先用 `Event::add()` 注册写入端。示例使用本地套接字对，读取完成后移除两端的监听。

```php
<?php
use Swoole\Event;

[$reader, $writer] = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, 0);
Event::add($writer, function ($writer) {
    Event::del($writer);
});
Event::add($reader, function ($reader) use ($writer) {
    echo fread($reader, 8192);
    Event::del($reader);
    Event::del($writer);
});
Event::write($writer, "hello\n");
Event::wait();
fclose($reader);
fclose($writer);
```

#### socket缓存区已满后，Swoole的底层逻辑

持续写入`socket`如果对端读取不够快，那`socket`缓存区会塞满。`Swoole`底层会将数据存到内存缓存区中，直到可写事件触发再写入`socket`。

如果内存缓存区也被写满了，此时`Swoole`底层会抛出`pipe buffer overflow, reactor will block.`错误，并进入阻塞等待。

!> 缓存塞满返回`false`是原子操作，只会出现全部写入成功或者全部失败

### del()

从`reactor`中移除监听的`socket`。 `Event::del`应当与`Event::add`成对使用。

```php
Swoole\Event::del(mixed $fd): bool
```

!> 必须在`socket`的`close`操作前使用`Event::del`移除事件监听，否则可能会产生内存泄漏

* **参数** 

  * **`mixed $fd`**
    * **功能**：`socket`的文件描述符
    * **默认值**：无
    * **其它值**：无

### exit()

退出事件轮询。

!> 此函数仅在`Client`程序中有效

```php
Swoole\Event::exit(): void
```

### defer()

在下一个事件循环开始时执行函数。 

```php
Swoole\Event::defer(callable $callback): bool
```

!> `Event::defer`的回调函数会在当前`EventLoop`的事件循环结束、下一次事件循环开始前执行。

* **参数** 

  * **`mixed $callback`**
    * **功能**：时间到期后所执行的函数 【必须是可以调用的。回调函数不接受任何参数，可以使用匿名函数的`use`语法传递参数到回调函数中；在`$callback`函数执行过程中添加新的`defer`任务，仍然会在本轮事件循环内执行完成】
    * **默认值**：无
    * **其它值**：无

* **使用示例**

```php
Swoole\Event::defer(function(){
    echo "After EventLoop\n";
});
Swoole\Event::wait();
```

### cycle()

定义事件循环周期执行函数。此函数会在每一轮事件循环结束时调用。 

```php
Swoole\Event::cycle(?callable $callback, bool $before = false): bool
```

* **参数** 

  * **`?callable $callback`**
    * **功能**：要设置的回调函数 【`$callback`为`null`时表示清除`cycle`函数，已设置cycle函数，重新设置时会覆盖上一次的设定】
    * **默认值**：`null`
    * **其它值**：无

  * **`bool $before`**
    * **功能**：在[EventLoop](/learn?id=什么是eventloop)之前调用该函数
    * **默认值**：`false`
    * **其它值**：无

!> 可以同时存在`before=true`和`before=false`两个回调函数。

  * **使用示例**

```php
Swoole\Timer::after(10, function () {});
Swoole\Timer::after(30, function () {});
Swoole\Event::cycle(function () {
    echo "hello [1]\n";
    Swoole\Event::cycle(function () {
        echo "hello [2]\n";
        Swoole\Event::cycle(null);
    });
});
Swoole\Event::wait();
```

### wait()

启动事件监听。

!> 请将此函数放置于PHP程序末尾

```php
Swoole\Event::wait();
```

* **使用示例**

```php
Swoole\Timer::after(10, function () {
    echo "hello\n";
});
Swoole\Event::wait();
```

### dispatch()

启动事件监听。

!> 仅执行一次`reactor->wait`操作，在`Linux`平台下相当手动调用一次`epoll_wait`。与`Event::dispatch`不同的是，`Event::wait`在底层内部维持了循环。

```php
Swoole\Event::dispatch(): bool
```

* **使用示例**

```php
use Swoole\Event;

$done = false;
Swoole\Timer::after(10, function () use (&$done) {
    $done = true;
});
while (!$done) {
    Event::dispatch();
}
Event::wait();
```

此函数的目的是兼容一些框架，如`amp`，它在框架内部自行控制`reactor`的循环，而使用`Event::wait`，Swoole底层维持了控制权，就无法让出给框架方。
