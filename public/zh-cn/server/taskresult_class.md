# Swoole\Server\TaskResult

开启 [event_object](/server/setting?id=event_object) 后，此对象表示[onFinish](/server/events?id=onfinish) 或 [task()](/server/methods?id=task) 的独立完成回调收到的异步任务结果。

## 属性

### $task_id

`int`。投递时 `$server->task()` 返回的任务编号，对应 [Task::$id](/server/task_class?id=id)。

```php
Swoole\Server\TaskResult->task_id
```

### $task_worker_id

`int`。返回结果的 Task Worker 编号。该编号包含前面的事件 Worker。例如，有一个事件 Worker 时，第一个 Task Worker 的编号为 `1`，投递给它使用的 `$taskWorkerIndex` 为 `0`。

```php
Swoole\Server\TaskResult->task_worker_id
```

### $dispatch_time

`float`。分发结果的时间戳，单位为秒。任务投递时间见 [Task::$dispatch_time](/server/task_class?id=dispatch_time)。

```php
Swoole\Server\TaskResult->dispatch_time
```

### $data

`mixed`。任务返回的值或传给 `finish()` 的数据，类型由任务决定。

```php
Swoole\Server\TaskResult->data
```
