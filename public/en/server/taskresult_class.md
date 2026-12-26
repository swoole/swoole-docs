# Swoole\Server\TaskResult

With [event_object](/server/setting?id=event_object) enabled, this object represents the asynchronous task result passed to [onFinish](/server/events?id=onfinish) or the completion callback supplied to [task()](/server/methods?id=task).

## Properties

### $task_id

`int`. Task ID returned by `$server->task()`, matching [Task::$id](/server/task_class?id=id).

```php
Swoole\Server\TaskResult->task_id
```

### $task_worker_id

`int`. ID of the task worker that returned the result. IDs include the event workers. With one event worker, the first task worker has ID `1` and is selected with `$taskWorkerIndex` set to `0`.

```php
Swoole\Server\TaskResult->task_worker_id
```

### $dispatch_time

`float`. Result dispatch timestamp in seconds. See [Task::$dispatch_time](/server/task_class?id=dispatch_time) for the original task dispatch time.

```php
Swoole\Server\TaskResult->dispatch_time
```

### $data

`mixed`. Value returned by the task or passed to `finish()`. Its type depends on the task.

```php
Swoole\Server\TaskResult->data
```
