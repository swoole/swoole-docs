# 方法与属性

## 方法

### __construct()

创建并立即启动线程。需要 PHP ZTS 和 `--enable-swoole-thread`。

```php
Swoole\Thread->__construct(string $entry, mixed ...$args)
```

自 `v6.3.0` 起，`$entry` 可以是脚本路径、已注册的内置函数名，或内置类的公开静态方法名。查找时不触发自动加载，也不接受用户定义函数作为函数入口。若与内置函数重名，请用 `./` 或绝对路径指定脚本。命名参数使用 `entry:`。

函数入口按位置接收 `$args`，脚本使用 `Thread::getArguments()` 读取。内置函数入口的数组参数通过序列化传递。共享容器请作为单独的参数传入。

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

示例输出 `int(6)`。线程清理完成前调用 `getResult()` 会抛出 `Error`。可在 `join()` 成功后重复读取，每次从序列化结果重建值。结果中的对象必须可序列化。没有返回值或异常退出时可能得到 `null`，请同时检查退出状态。

!> 脚本入口在 PHP 8.2 和 8.3 上返回 `null`。在 PHP 8.4 和 8.5 上可读取脚本的 `return` 值，正常执行到末尾时默认为 `1`。

### join()
主线程等待子线程退出。若子线程仍在运行，`join()` 会阻塞，直到子线程退出。

```php
Swoole\Thread->join(): bool
```
* **返回值**
    * 返回`true`表示操作成功，返回`false`表示操作失败。

### joinable()
检查子线程是否可被`join()`，有两种情况此方法返回`false`：
1. 线程执行了`detach()`，无法使用`join()`等待线程退出
2. 线程已退出，并且执行了`join()`回收了线程

```php
Swoole\Thread->joinable(): bool
```

### isAlive()
检查是否存活，无论线程是否执行了`detach()`或`join()`，始终可以调用此函数。

> 此方法不会引起阻塞

```php
Swoole\Thread->isAlive(): bool
```

* **返回值**
    * 返回`true`表示线程存活，返回`false`表示线程已退出。

### detach()
使子线程脱离主线程的掌控，不再需要 `join()` 等待线程退出。

```php
Swoole\Thread->detach(): bool
```
* **返回值**
    * 返回`true`表示操作成功，返回`false`表示操作失败。

### getId()
静态方法，获取当前线程的 `ID`。

```php
Swoole\Thread::getId(): int
```
* **返回值**
    * 返回int类型的整数，表示当前线程的id。

### getArguments()

```php
Swoole\Thread::getArguments(): ?array
```

主线程返回 `null`。以脚本为入口的子线程可通过此方法取得构造时传入的参数。以下示例将同一文件用作主线程和子线程的入口。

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
静态方法，获取当前多线程环境的信息。

```php
Swoole\Thread::getInfo(): array
```
返回数组信息如下：

- `is_main_thread`：当前的线程是否为主线程
- `is_shutdown`：线程是否已关闭
- `thread_num`：当前活跃的线程数量

### activeCount()
静态方法，获取当前活跃的线程数量

```php
Swoole\Thread::activeCount(): int
```
* **返回值**
    * 返回`int`类型的整数，表示当前活跃的线程数量，此方法返回值始终为大于或等于`1`的整数

### yield()
静态方法，让出当前线程的执行时间片。调用后当前线程会被挂起，等待操作系统调度器会优先执行其他线程，
等待下一个周期时重新分配时间片给当前线程。

```php
Swoole\Thread::yield(): void
```


### getPriority()
静态方法，获取当前线程调度的信息

```php
Swoole\Thread::getPriority(): array
```
返回数组信息如下：

- `policy`：线程调度策略
- `priority`：线程的调度优先级

### setPriority()

设置当前线程的调度优先级和策略。成功返回 `true`，失败返回 `false`。

```php
Swoole\Thread::setPriority(int $priority, int $policy = -1): bool
```

在 Linux 上，`$policy` 默认为 `-1`，保留当前策略。`SCHED_OTHER` 的优先级为 `0`，使用 `SCHED_FIFO` 或 `SCHED_RR` 需具备相应的实时调度权限。优先级超出当前策略允许的范围或权限不足时，调用会失败。

以下示例读取并重新应用当前策略和优先级。

```php
<?php
use Swoole\Thread;

$current = Thread::getPriority();
var_dump(Thread::setPriority($current['priority'], $current['policy']));
```

### getAffinity()
静态方法，获取当前线程`CPU`亲缘性

```php
Swoole\Thread::getAffinity(): array
```
返回值为数组，元素为`CPU`核数，例如：`[0, 1, 3, 4]` 表示此线程将被调度到`CPU`的`0/1/3/4`核心运行

### setAffinity()
静态方法，设置当前线程`CPU`亲缘性

```php
Swoole\Thread::setAffinity(array $cpu_settings): bool
```

* **参数**
    * `array $cpu_settings`
        * 功能：`CPU`核心的列表，例如`[0, 1, 3, 4]`
        * 默认值：无。
        * 其它值：无。

* **返回值**
    * 成功返回`true`
    * 失败返回`false`，使用`swoole_last_error()`获取错误信息

### setName()
静态方法，设置当前线程的名称。在使用`ps`和`gdb`等工具查看和调试时，提供更友好的显示方式。

```php
Swoole\Thread::setName(string $name): bool
```

* **参数**
    * `string $name`
        * 功能：线程名称
        * 默认值：无。
        * 其它值：无。

* **返回值**
    * 成功返回`true`
    * 失败返回`false`，使用`swoole_last_error()`获取错误信息

```shell
$ ps aux|grep -v grep|grep pool.php
swoole   2226813  0.1  0.1 423860 49024 pts/6    Sl+  17:38   0:00 php pool.php

$ ps -T -p 2226813
    PID    SPID TTY          TIME CMD
2226813 2226813 pts/6    00:00:00 Master Thread
2226813 2226814 pts/6    00:00:00 Worker Thread 0
2226813 2226815 pts/6    00:00:00 Worker Thread 1
2226813 2226816 pts/6    00:00:00 Worker Thread 2
2226813 2226817 pts/6    00:00:00 Worker Thread 3
```

### getNativeId()
获取线程线程的系统 `ID`，将返回一个整数，类似于进程的 `PID`。

```php
Swoole\Thread::getNativeId(): int
```

此函数在`Linux`系统会调用`gettid()`系统调用，获取一个类似于操作系统线程`ID`，是一个短整数。当进程线程销毁时可能会被操作系统服用。

此`ID`可以用于`gdb`、`strace`调试，例如`gdb -p $tid`。另外还可以读取`/proc/{PID}/task/{ThreadNativeId}`获取线程的执行信息。

## 属性

### id

主线程通过 `$thread->id` 读取子线程 ID，子线程可用 `Thread::getId()` 取得自己的 ID。以下示例使用内置函数入口，无需创建额外的脚本文件。

```php
<?php
$thread = new Swoole\Thread('strlen', 'hello');
var_dump(is_int($thread->id));
$thread->join();
```

## 常量

名称 | 作用
---|---
`Thread::HARDWARE_CONCURRENCY` | 硬件并发线程数量，一般为`CPU`核数
`Thread::API_NAME` | 线程 `API` 名称，例如 `POSIX Threads`
`Thread::SCHED_OTHER` | 线程调度策略 `SCHED_OTHER`
`Thread::SCHED_FIFO` | 线程调度策略 `SCHED_FIFO`
`Thread::SCHED_RR` | 线程调度策略 `SCHED_RR`
`Thread::SCHED_BATCH` | 线程调度策略 `SCHED_BATCH`
`Thread::SCHED_ISO` | 线程调度策略 `SCHED_ISO`
`Thread::SCHED_IDLE` | 线程调度策略 `SCHED_IDLE`
`Thread::SCHED_DEADLINE` | 线程调度策略 `SCHED_DEADLINE`
