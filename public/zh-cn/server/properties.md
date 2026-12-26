# 属性

### $setting

[Server->set()](/server/methods?id=set)函数所设置的参数会保存到`Server->$setting`属性上。在回调函数中可以访问运行参数的值。该属性是一个`array`类型的数组。

```php
Swoole\Server->setting
```

  * **示例**

```php
$server = new Swoole\Server('127.0.0.1', 9501);
$server->set(array('worker_num' => 4));

echo $server->setting['worker_num'];
```

### $connections

当前服务端的连接迭代器。`foreach` 返回连接的会话 ID。`SWOOLE_BASE` 模式下只能遍历当前进程管理的连接。分页遍历见 [getClientList()](/server/methods?id=getclientlist)。

```php
Swoole\Server->connections
```

迭代器支持 `count()`、`isset($server->connections[$fd])` 和按会话 ID 读取连接信息。下标读取调用 [getClientInfo()](/server/methods?id=getclientinfo)，若连接已经回收会返回 `false`。写入或删除下标不会创建或关闭连接。

在 `Receive` 回调中打印连接总数和对端地址。

```php
echo count($server->connections), PHP_EOL;
foreach ($server->connections as $fd) {
    $info = $server->connections[$fd];
    if ($info !== false) {
        echo $fd, ' ', $info['remote_ip'], PHP_EOL;
    }
}
```

### $host

返回当前服务器监听的主机地址的`host`，该属性是一个`string`类型的字符串。

```php
Swoole\Server->host
```

### $port

返回当前服务器监听的端口的`port`，该属性是一个`int`类型的整数。

```php
Swoole\Server->port
```

### $type

返回当前Server 的类型`type`，该属性是一个`int`类型的整数。

```php
Swoole\Server->type
```
!> 该属性返回会返回下列的值的其中一个
- `SWOOLE_SOCK_TCP` tcp ipv4 socket
- `SWOOLE_SOCK_TCP6` tcp ipv6 socket
- `SWOOLE_SOCK_UDP` udp ipv4 socket
- `SWOOLE_SOCK_UDP6` udp ipv6 socket
- `SWOOLE_SOCK_UNIX_DGRAM` unix socket dgram
- `SWOOLE_SOCK_UNIX_STREAM` unix socket stream 

### $ssl

返回当前服务器是否启动`ssl`，该属性是一个`bool`类型。

```php
Swoole\Server->ssl
```

### $mode

`int`。当前服务的[运行模式](/server/methods?id=__construct)。默认 `SWOOLE_BASE`，也可使用 `SWOOLE_PROCESS`。编译了多线程支持时还可以选择 `SWOOLE_THREAD`。`SWOOLE_BASE` 也可配置多个 Worker。

```php
Swoole\Server->mode
```

### $ports

按监听顺序排列的 [Swoole\Server\Port](/server/port) 对象数组。下标 `0` 对应构造函数创建的主端口。下面的服务在两个端口分别回复 `main` 和 `extra`。

```php
<?php
$server = new Swoole\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1]);
if ($server->listen('127.0.0.1', 9502, SWOOLE_SOCK_TCP) === false) {
    throw new RuntimeException('Cannot add port');
}
$server->on('Receive', function ($server, $fd) {
    $server->send($fd, 'main');
});
$server->ports[1]->on('Receive', function ($server, $fd) {
    $server->send($fd, 'extra');
});
$server->start();
```

### $master_pid

返回当前服务器主进程的`PID`。

```php
Swoole\Server->master_pid
```

!> 只能在`onStart/onWorkerStart`之后获取到

  * **示例**

```php
$server = new Swoole\Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 1]);
$server->on('start', function ($server){
    echo $server->master_pid;
});
$server->on('receive', function ($server, $fd, $reactor_id, $data) {
    $server->send($fd, 'Swoole: '.$data);
    $server->close($fd);
});
$server->start();
```

### $manager_pid

返回当前服务器管理进程的`PID`，该属性是一个`int`类型的整数。

```php
Swoole\Server->manager_pid
```

!> 只能在`onStart/onWorkerStart`之后获取到

  * **示例**

```php
$server = new Swoole\Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 1]);
$server->on('start', function ($server){
    echo $server->manager_pid;
});
$server->on('receive', function ($server, $fd, $reactor_id, $data) {
    $server->send($fd, 'Swoole: '.$data);
    $server->close($fd);
});
$server->start();
```
    
### $worker_id

得到当前`Worker`进程的编号，包括 [Task进程](/learn?id=taskworker进程)，该属性是一个`int`类型的整数。

```php
Swoole\Server->worker_id
```
  * **示例**

```php
$server = new Swoole\Server('127.0.0.1', 9501);
$server->set([
    'worker_num' => 8,
    'task_worker_num' => 4,
]);
$server->on('WorkerStart', function ($server, int $workerId) {
    if ($server->taskworker) {
        echo "task workerId：{$workerId}\n";
        echo "task worker_id：{$server->worker_id}\n";
    } else {
        echo "workerId：{$workerId}\n";
        echo "worker_id：{$server->worker_id}\n";
    }
});
$server->on('Receive', function ($server, $fd, $reactor_id, $data) {
});
$server->on('Task', function ($serv, $task_id, $reactor_id, $data) {
});
$server->start();
```

  * **提示**

    * 这个属性与[onWorkerStart](/server/events?id=onworkerstart)时的`$workerId`是相同的。
    * `Worker`进程编号范围是`[0, $server->setting['worker_num'] - 1]`
    * [Task进程](/learn?id=taskworker进程)编号范围是 `[$server->setting['worker_num'], $server->setting['worker_num'] + $server->setting['task_worker_num'] - 1]`

!> 工作进程重启后`worker_id`的值是不变的

### $taskworker

当前进程是否是 `Task` 进程，该属性是一个`bool`类型。

```php
Swoole\Server->taskworker
```

  * **返回值**

    * `true`表示当前的进程是`Task`工作进程
    * `false`表示当前的进程是`Worker`进程


### $worker_pid

得到当前`Worker`进程的操作系统进程`ID`。与`posix_getpid()`的返回值相同，该属性是一个`int`类型的整数。

```php
Swoole\Server->worker_pid
```

### $stats_timer

`int|null`。启用 [stats_file](/server/setting?id=stats_file) 后，Worker 0 保存统计写入定时器的 ID。未创建定时器时为 `null`。由内置库管理。

### $admin_server

`Swoole\Coroutine\Http\Server|null`。内置库在管理服务启动时保存的 HTTP 服务对象。默认 `null`。通过 [admin_server](/server/setting?id=admin_server) 配置监听地址。

### $bootstrap

`string`。仅编译了多线程支持时提供。`SWOOLE_THREAD` 模式下用于加载 Worker 的入口文件，参见 [bootstrap](/server/setting?id=bootstrap)。
