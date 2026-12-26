# Swoole\Server\Task

开启 [task_use_object](/server/setting?id=task_use_object)、[task_enable_coroutine](/server/setting?id=task_enable_coroutine) 或 [event_object](/server/setting?id=event_object) 后，[onTask](/server/events?id=ontask) 的第二个参数为此对象。使用回调收到的实例。自行创建的实例没有关联任务，不能调用 `finish()`。

## 属性

### $data

`mixed`。投递的任务数据。字符串按原样传递，数组等其他值经序列化后传递。

```php
Swoole\Server\Task->data
```

### $dispatch_time

`float`。任务分发时间戳，单位为秒。

```php
Swoole\Server\Task->dispatch_time
```

### $id

`int`。任务编号，与 [task()](/server/methods?id=task) 的成功返回值对应。`0` 是有效编号。6.3.3 在同一服务的 Worker 间共享计数器，不要假定编号连续或跨服务重启保持唯一。

```php
Swoole\Server\Task->id
```

### $worker_id

`int`。投递任务的源 Worker 编号。执行任务的 Worker 编号可在 `onTask` 中通过 `$server->worker_id` 获取。

```php
Swoole\Server\Task->worker_id
```

### $flags

`int`。多个标志可以组合。用 `($task->flags & SWOOLE_TASK_CALLBACK) !== 0` 判断是否指定了独立完成回调。

```php
Swoole\Server\Task->flags
```

常用标志 | 含义
---|---
`SWOOLE_TASK_NONBLOCK` | 使用非阻塞投递
`SWOOLE_TASK_CALLBACK` | 结果交给 `task()` 指定的回调
`SWOOLE_TASK_NOREPLY` | 发送方不接收结果，不应调用 `finish()`
`SWOOLE_TASK_COROUTINE` | 结果用于恢复等待的协程，与 Task Worker 是否启用协程是两个独立设置
`SWOOLE_TASK_SERIALIZE` | 传输前对数据进行了序列化
`SWOOLE_TASK_TMPFILE` | 大数据通过临时文件传递

## 方法

### finish()

```php
Swoole\Server\Task->finish(mixed $data): bool
```

在 `onTask` 中向投递方发送结果。成功返回 `true`，失败返回 `false`。开启 `task_enable_coroutine` 时，必须显式调用 `$task->finish()` 才能发送结果，调用 `$server->finish()` 会触发致命错误。

!> 同步执行 `onTask` 时，若只需发送一次结果，调用 `$task->finish($data)` 后应直接结束回调。写成 `return $task->finish($data)` 会把布尔返回值也作为结果发送。`task()` 指定的独立回调只处理第一个结果。

### pack()

```php
Swoole\Server\Task::pack(mixed $data): string|false
```

将数据封装为 Swoole 二进制任务包。成功返回字符串，打包失败返回 `false`。大数据包可能引用本地临时文件。

### unpack()

```php
Swoole\Server\Task::unpack(string $data): mixed
```

解包 `pack()` 生成的字符串并还原原始值。空包或截断的包会触发警告并返回 `false`。原始值本身也可以是 `false`。

```php
<?php
use Swoole\Server\Task;

$data = ['id' => 7, 'body' => "a\0b"];
$packet = Task::pack($data);
if ($packet === false) {
    throw new RuntimeException('Cannot pack task');
}
var_dump(Task::unpack($packet) === $data); // bool(true)
```

## 使用示例
```php
<?php
$server = new Swoole\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1, 'task_worker_num' => 1, 'task_use_object' => true]);
$server->on('receive', function ($server, $fd, $reactorId, $data) {
    $server->task(['fd' => $fd, 'data' => $data]);
});
$server->on('task', function ($server, Swoole\Server\Task $task) {
    $task->finish([$task->data['fd'], strtoupper($task->data['data'])]);
});
$server->on('finish', function ($server, $taskId, $result) {
    [$fd, $data] = $result;
    $server->send($fd, $data);
});
$server->start();
```
