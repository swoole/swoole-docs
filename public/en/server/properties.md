# Properties


### $setting

The parameters set by the [Server->set()](/server/methods?id=set) function are saved to the `Server->$setting` property. The value of the running parameters can be accessed within the callback function. This property is an array of `array` type.

```php
Swoole\Server->setting
```

* **Example**

```php
$server = new Swoole\Server('127.0.0.1', 9501);
$server->set(array('worker_num' => 4));

echo $server->setting['worker_num'];
```


### $connections

Connection iterator for the server. A `foreach` loop yields session IDs. In `SWOOLE_BASE` mode the iterator sees only the current process’s connections. For pagination, see [getClientList()](/server/methods?id=getclientlist).

```php
Swoole\Server->connections
```

Use `count()`, `isset($server->connections[$fd])` or a session ID as an offset. Reading an offset calls [getClientInfo()](/server/methods?id=getclientinfo) and returns `false` if the session has been retired. Assigning or unsetting an offset does not create or close connections.

Print the connection count and peer addresses inside a `Receive` callback.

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

Returns the `host` of the current server's listening address. This property is a string of type `string`.

```php
Swoole\Server->host
```


### $port

Returns the `port` of the current server's listening port. This property is an integer of type `int`.

```php
Swoole\Server->port
```


### $type

Returns the type of the current Server. This property is an integer of type `int`.

```php
Swoole\Server->type
```

> This property returns one of the following values:

- `SWOOLE_SOCK_TCP` tcp ipv4 socket

- `SWOOLE_SOCK_TCP6` tcp ipv6 socket

- `SWOOLE_SOCK_UDP` udp ipv4 socket

- `SWOOLE_SOCK_UDP6` udp ipv6 socket

- `SWOOLE_SOCK_UNIX_DGRAM` unix socket dgram
- `SWOOLE_SOCK_UNIX_STREAM` unix socket stream 


### $ssl

Returns whether the current server has `ssl` enabled. This property is a boolean of type `bool`.

```php
Swoole\Server->ssl
```


### $mode

`int`. The server’s [operating mode](/server/methods?id=__construct). Defaults to `SWOOLE_BASE`. Other choices are `SWOOLE_PROCESS` and, when built with thread support, `SWOOLE_THREAD`. A `SWOOLE_BASE` server can also run multiple workers.

```php
Swoole\Server->mode
```

### $ports

An array of [Swoole\Server\Port](/server/port) objects in listener order. Index `0` is the primary port created by the constructor. The two ports below reply with `main` and `extra` respectively.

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

Returns the `PID` of the current server's master process.

```php
Swoole\Server->master_pid
```

> This can only be obtained after `onStart/onWorkerStart`.

* **Example**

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

Returns the `PID` of the current server's manager process. This property is an integer of type `int`.

```php
Swoole\Server->manager_pid
```

> This can only be obtained after `onStart/onWorkerStart`.

* **Example**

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

Gets the number of the current `Worker` process, including [Task processes](/learn?id=taskworker-process). This property is an integer of type `int`.

```php
Swoole\Server->worker_id
```
 * **Example**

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

 * **Note**

    * This property is the same as `$workerId` during [onWorkerStart](/server/events?id=onworkerstart).
    * The range of `Worker` process numbers is `[0, $server->setting['worker_num'] - 1]`.
    * The range of [Task processes](/learn?id=taskworker-process) numbers is `[$server->setting['worker_num'], $server->setting['worker_num'] + $server->setting['task_worker_num'] - 1]`.

!> The value of `worker_id` remains unchanged after a worker process restarts.


### $taskworker

Indicates whether the current process is a `Task` process. This property is a boolean of type `bool`.

```php
Swoole\Server->taskworker
```

* **Return Value**

    * `true` indicates that the current process is a `Task` worker process.
    * `false` indicates that the current process is a `Worker` process.


### $worker_pid

Gets the operating system process ID of the current `Worker` process. It is the same as the return value of `posix_getpid()`. This property is an integer of type `int`.

```php
Swoole\Server->worker_pid
```

### $stats_timer

`int|null`. With [stats_file](/server/setting?id=stats_file) enabled, worker 0 stores the statistics timer ID here. The value is `null` when no timer exists. The built-in library manages this timer.

### $admin_server

`Swoole\Coroutine\Http\Server|null`. The built-in library stores the HTTP server object here when starting the management service. Defaults to `null`. Set its listening address with [admin_server](/server/setting?id=admin_server).

### $bootstrap

`string`. Available only in builds with thread support. The entry script loaded by workers in `SWOOLE_THREAD` mode. See [bootstrap](/server/setting?id=bootstrap).
