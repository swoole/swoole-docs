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

Returns `null` in the main thread. A worker running a script can retrieve the arguments passed to its constructor. The example uses the same file as the entry point for both threads.

```php
<?php
use Swoole\Thread;

$args = Thread::getArguments();
if ($args !== null) {
    echo $args[0], PHP_EOL;
    return;
}
$worker = new Thread(__FILE__, 'child');
$worker->join();
echo "main\n";
```

### getInfo()
Static method to get information about the current multi-threaded environment.

```php
Swoole\Thread::getInfo(): array
```
The returned array contains the following information:



- `is_main_thread`: Whether the current thread is the main thread

- `is_shutdown`: Whether the thread has been shut down
- `thread_num`: The number of active threads


### activeCount()

```php
Swoole\Thread::activeCount(): int
```

Returns the number of active threads, including the main thread.

### yield()

```php
Swoole\Thread::yield(): void
```

Yield the current thread to the operating system scheduler.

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
Static method to get the CPU affinity of the current thread

```php
Swoole\Thread::getAffinity(): array
```
The returned value is an array with elements representing the number of CPU cores, for example: `[0, 1, 3, 4]` indicates that this thread will be scheduled to run on CPU cores `0/1/3/4`.


### setAffinity()
Static method to set the CPU affinity of the current thread

```php
Swoole\Thread::setAffinity(array $cpu_settings): bool
```

* **Parameters**
    * `array $cpu_settings`
        * Function: List of CPU cores, for example `[0, 1, 3, 4]`
        * Default value: None.
        * Other values: None.

* **Return value**
    * Returns `true` on success
    * Returns `false` on failure, use `swoole_last_error()` to get error information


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
Get the system `ID` of the thread, returning an integer similar to the process's `PID`.

```php
Swoole\Thread::getNativeId(): int
```

This function calls the `gettid()` system call on `Linux` systems to obtain a system thread `ID`, which is a short integer. It may be reclaimed by the operating system when the process thread is destroyed.

This `ID` can be used for debugging with `gdb` and `strace`, for example `gdb -p $tid`. Additionally, you can read `/proc/{PID}/task/{ThreadNativeId}` to get information about the thread's execution.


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
