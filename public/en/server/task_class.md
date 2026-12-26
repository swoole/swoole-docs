# Swoole\Server\Task

When [task_use_object](/server/setting?id=task_use_object), [task_enable_coroutine](/server/setting?id=task_enable_coroutine) or [event_object](/server/setting?id=event_object) is enabled, [onTask](/server/events?id=ontask) receives this object as its second argument. Use the instance supplied to the callback. A manually created instance has no associated task and cannot call `finish()`.

## Properties

### $data

`mixed`. The submitted payload. Strings are passed as bytes. Other values such as arrays are serialized for transport.

```php
Swoole\Server\Task->data
```

### $dispatch_time

`float`. Task dispatch timestamp in seconds.

```php
Swoole\Server\Task->dispatch_time
```

### $id

`int`. Task ID corresponding to a successful [task()](/server/methods?id=task) call. Zero is valid. In 6.3.3, workers in the same server share a counter. IDs can have gaps and may repeat after a server restart.

```php
Swoole\Server\Task->id
```

### $worker_id

`int`. ID of the worker that submitted the task. In `onTask`, use `$server->worker_id` for the worker executing it.

```php
Swoole\Server\Task->worker_id
```

### $flags

`int`. Flags can be combined. Test `($task->flags & SWOOLE_TASK_CALLBACK) !== 0` to check for a per-task completion callback.

```php
Swoole\Server\Task->flags
```

Common flag | Meaning
---|---
`SWOOLE_TASK_NONBLOCK` | Nonblocking dispatch
`SWOOLE_TASK_CALLBACK` | Deliver the result to the callback supplied to `task()`
`SWOOLE_TASK_NOREPLY` | The sender expects no reply. Do not call `finish()`
`SWOOLE_TASK_COROUTINE` | Resume a waiting coroutine with the result. This is independent of coroutine support in the task worker
`SWOOLE_TASK_SERIALIZE` | The payload was serialized for transport
`SWOOLE_TASK_TMPFILE` | A temporary file carries a large payload

## Methods

### finish()

```php
Swoole\Server\Task->finish(mixed $data): bool
```

Send a result to the caller from `onTask`. Returns `true` on success or `false` on failure. With `task_enable_coroutine` enabled, call `$task->finish()` explicitly to send a result. Calling `$server->finish()` in this mode causes a fatal error.

!> For a single reply from a synchronous `onTask` handler, end the callback after calling `$task->finish($data)`. Writing `return $task->finish($data)` also sends the boolean return value as a result. A per-task callback supplied to `task()` handles only the first result.

### pack()

```php
Swoole\Server\Task::pack(mixed $data): string|false
```

Encode a value as a Swoole binary task packet. Returns a string on success or `false` on packing failure. A large packet can refer to a local temporary file.

### unpack()

```php
Swoole\Server\Task::unpack(string $data): mixed
```

Decode a string from `pack()` to recover the original value. An empty or truncated packet emits a warning and returns `false`. A valid payload can itself be `false`.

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

## Usage Example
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
