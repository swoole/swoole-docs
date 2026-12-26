# Swoole\Server\StatusInfo

With [event_object](/server/setting?id=event_object) enabled, [onWorkerError](/server/events?id=onworkererror) reports a worker or task worker that exited abnormally.

## Properties

### $worker_id

`int`. Worker ID of the failed worker.

```php
Swoole\Server\StatusInfo->worker_id
```

### $worker_pid

`int`. OS PID of the process that exited. A replacement can reuse the worker ID with a different PID.

```php
Swoole\Server\StatusInfo->worker_pid
```

### $status

`int`. Raw wait status of the child process. Use the following two fields to identify the cause.

```php
Swoole\Server\StatusInfo->status
```

### $exit_code

`int`. Process exit code. This is `0` when a signal terminated the process, so also check `signal`.

```php
Swoole\Server\StatusInfo->exit_code
```

### $signal

`int`. Number of the terminating signal. This is `0` when the process exited without a signal.

```php
Swoole\Server\StatusInfo->signal
```
