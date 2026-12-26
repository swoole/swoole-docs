# Methods and Properties


## Methods


### __construct()

Create and immediately start a thread. Requires PHP ZTS and `--enable-swoole-thread`.

```php
Swoole\Thread->__construct(string $entry, mixed ...$args)
```

Since `v6.3.0`, `$entry` accepts a script path, a registered internal function or a public static method of an internal class. Lookup skips autoloading and user-defined functions. Use `./` or an absolute path to select a script named after an internal function. Use `entry:` for named arguments.

Function entries receive positional arguments. Scripts read `Thread::getArguments()`. Arrays passed to internal functions are serialized. Pass shared containers as separate arguments.

### getResult()

?> Swoole >= `v6.3.0`

```php
Swoole\Thread->getResult(): mixed
Swoole\Thread->getExitStatus(): int
```

```php
<?php
$thread = new Swoole\Thread('strlen', 'Swoole');
if ($thread->join() && $thread->getExitStatus() === 0) {
    var_dump($thread->getResult());
}
```

This prints `int(6)`. Calling `getResult()` before worker cleanup finishes throws `Error`. After a successful `join()` each read reconstructs the serialized result. Objects must support serialization. A missing return value or abnormal exit can produce `null`, so check the exit status too.

!> Script entries return `null` on PHP 8.2 and 8.3. On PHP 8.4 and 8.5 the script result is its `return` value, or `1` on normal completion without an explicit return.

### join()
The main thread waits for the child thread to exit. If the child thread is still running, `join()` will block until the child thread exits.

```php
Swoole\Thread->join(): bool
```
* **Return value**
    * Returns `true` if the operation is successful, returns `false` if the operation fails.


### joinable()

```php
Swoole\Thread->joinable(): bool
```

Returns whether the thread can still be joined. A finished thread can remain joinable until joined or detached.

### isAlive()

```php
Swoole\Thread->isAlive(): bool
```

Returns whether the thread is still running.

### detach()
Detach the child thread from the main thread's control, no longer needing `join()` to wait for the thread to exit.

```php
Swoole\Thread->detach(): bool
```
* **Return value**
    * Returns `true` if the operation is successful, returns `false` if the operation fails.


### getId()
Static method to get the current thread's `ID`.

```php
Swoole\Thread::getId(): int
```
* **Return value**
    * Returns an integer representing the current thread's ID.


### getArguments()

```php
Swoole\Thread::getArguments(): ?array
```

A script entry can read its constructor arguments here. Both the main thread and a child started without arguments can get `null`. When the same script runs in both threads, use `Thread::getInfo()['is_main_thread']` to prevent the child from starting another thread.

```php
<?php
use Swoole\Thread;

if (!Thread::getInfo()['is_main_thread']) {
    var_dump(Thread::getArguments());
    return;
}
(new Thread(__FILE__))->join();
(new Thread(__FILE__, 'child'))->join();
```

The first child prints `NULL`. The second prints an array containing only `'child'`.

### getInfo()

```php
Swoole\Thread::getInfo(): array
```

| Key | Meaning |
| --- | --- |
| `is_main_thread` | Whether the caller is the main thread |
| `is_shutdown` | Whether PHP's thread-safe resource manager has shut down |
| `thread_num` | Active thread count, including the main thread |

Use [isAlive()](/thread/info?id=isalive) to check whether a specific child is still running.

### activeCount()

```php
Swoole\Thread::activeCount(): int
```

Returns the number of active threads, including the main thread.

### yield()

```php
Swoole\Thread::yield(): void
```

Hints to the operating system that another runnable thread may run. The calling thread may resume immediately. Use [join()](/thread/info?id=join) to wait for a child thread to exit.

### getPriority()
Static method to get the scheduling information of the current thread

```php
Swoole\Thread::getPriority(): array
```
The returned array contains the following information:



- `policy`: Thread scheduling policy
- `priority`: Thread scheduling priority


### setPriority()

Set the scheduling priority and policy of the calling thread. Returns `true` on success or `false` on failure.

```php
Swoole\Thread::setPriority(int $priority, int $policy = -1): bool
```

On Linux, `$policy` defaults to `-1` to retain the current policy. `SCHED_OTHER` uses priority `0`. `SCHED_FIFO` and `SCHED_RR` require appropriate real-time scheduling privileges. An out-of-range priority or insufficient permissions cause the call to fail.

This example reads and reapplies the current policy and priority.

```php
<?php
use Swoole\Thread;

$current = Thread::getPriority();
var_dump(Thread::setPriority($current['priority'], $current['policy']));
```

### getAffinity()

```php
Swoole\Thread::getAffinity(): array
```

Returns the CPU IDs on which the current thread may run. IDs can have gaps and need not start at `0`. Both `getAffinity()` and `setAffinity()` require a build with CPU affinity support.

### setAffinity()

```php
Swoole\Thread::setAffinity(array $cpu_settings): bool
```

Sets the allowed CPUs for the calling thread and returns `true` on success. An empty array returns `false`. An invalid CPU ID, an oversized list or a failed system call raises a warning and returns `false`.

This example binds the thread to the first allowed CPU and restores the original list afterwards.

```php
<?php
use Swoole\Thread;

if (!method_exists(Thread::class, 'getAffinity')) {
    exit("CPU affinity unavailable\n");
}
$cpus = Thread::getAffinity();
if ($cpus && Thread::setAffinity([$cpus[0]])) {
    try {
        var_dump(Thread::getAffinity() === [$cpus[0]]);
    } finally {
        Thread::setAffinity($cpus);
    }
}
```

### setName()
Static method to set the name of the current thread. This provides a more friendly display when using tools like `ps` and `gdb` for viewing and debugging.

```php
Swoole\Thread::setName(string $name): bool
```

* **Parameters**
    * `string $name`
        * Function: Thread name
        * Default value: None.
        * Other values: None.

* **Return value**
    * Returns `true` on success
    * Returns `false` on failure, use `swoole_last_error()` to get error information

```shell
$ ps aux | grep -v grep | grep pool.php
swoole   2226813   0.1   0.1 423860 49024 pts/6    Sl+  17:38   0:00 php pool.php

$ ps -T -p 2226813
    PID    SPID TTY          TIME CMD
2226813 2226813 pts/6    00:00:00 Master Thread
2226813 2226814 pts/6    00:00:00 Worker Thread 0
2226813 2226815 pts/6    00:00:00 Worker Thread 1
2226813 2226816 pts/6    00:00:00 Worker Thread 2
2226813 2226817 pts/6    00:00:00 Worker Thread 3
```


### getNativeId()

```php
Swoole\Thread::getNativeId(): int
```

Returns the current thread ID assigned by the operating system. On Linux this is the result of `gettid()` and identifies the thread in `/proc/<pid>/task/<tid>`. The system may reuse the ID after the thread exits. See [getId()](/thread/info?id=getid).

## Properties


### id

The parent reads the worker ID from `$thread->id`. A worker can call `Thread::getId()` to retrieve its own ID. This example uses a built-in function and requires no separate worker script.

```php
<?php
$thread = new Swoole\Thread('strlen', 'hello');
var_dump(is_int($thread->id));
$thread->join();
```

## Constants

Name | Function
---|---
`Thread::HARDWARE_CONCURRENCY` | The number of hardware concurrency threads, typically equal to the number of CPU cores
`Thread::API_NAME` | The name of the thread API, such as `POSIX Threads`
`Thread::SCHED_OTHER` | Thread scheduling policy `SCHED_OTHER`
`Thread::SCHED_FIFO` | Thread scheduling policy `SCHED_FIFO`
`Thread::SCHED_RR` | Thread scheduling policy `SCHED_RR`
`Thread::SCHED_BATCH` | Thread scheduling policy `SCHED_BATCH`
`Thread::SCHED_ISO` | Thread scheduling policy `SCHED_ISO`
`Thread::SCHED_IDLE` | Thread scheduling policy `SCHED_IDLE`
`Thread::SCHED_DEADLINE` | Thread scheduling policy `SCHED_DEADLINE`
