# Swoole\Server\StatusInfo

开启 [event_object](/server/setting?id=event_object) 后，[onWorkerError](/server/events?id=onworkererror) 报告异常退出的 Worker 或 Task Worker。

## 属性

### $worker_id

`int`。异常退出的 Worker 编号。

```php
Swoole\Server\StatusInfo->worker_id
```

### $worker_pid

`int`。退出进程的操作系统 PID。重新启动的进程可以沿用相同的 Worker 编号，但 PID 会改变。

```php
Swoole\Server\StatusInfo->worker_pid
```

### $status

`int`。回收子进程时取得的原始等待状态。判断退出原因时可直接读取下列两个字段。

```php
Swoole\Server\StatusInfo->status
```

### $exit_code

`int`。进程的退出码。因信号终止时为 `0`，此时应检查 `signal`。

```php
Swoole\Server\StatusInfo->exit_code
```

### $signal

`int`。导致进程终止的信号编号。正常调用退出函数时为 `0`。

```php
Swoole\Server\StatusInfo->signal
```
