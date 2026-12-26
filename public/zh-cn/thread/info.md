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

脚本入口通过此方法读取构造时传入的参数。主线程和没有传入参数的子线程都可能得到 `null`。同一脚本兼作主线程和子线程入口时，使用 `Thread::getInfo()['is_main_thread']` 区分它们，避免子线程再次创建线程。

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

第一个子线程输出 `NULL`，第二个输出只含 `'child'` 的数组。

### getInfo()

```php
Swoole\Thread::getInfo(): array
```

| 键 | 含义 |
| --- | --- |
| `is_main_thread` | 调用者是否为主线程 |
| `is_shutdown` | PHP 线程资源管理器是否已关闭 |
| `thread_num` | 当前活跃线程数，包括主线程 |

检查某个子线程是否还在运行时使用 [isAlive()](/thread/info?id=isalive)。

### activeCount()
静态方法，获取当前活跃的线程数量

```php
Swoole\Thread::activeCount(): int
```
* **返回值**
    * 返回`int`类型的整数，表示当前活跃的线程数量，此方法返回值始终为大于或等于`1`的整数

### yield()

```php
Swoole\Thread::yield(): void
```

提示操作系统调度其他可运行的线程。当前线程可能立即继续执行。需要等待子线程退出时请调用 [join()](/thread/info?id=join)。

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

```php
Swoole\Thread::getAffinity(): array
```

返回当前线程允许使用的 CPU 编号列表。编号可能不连续，也不一定从 `0` 开始。仅在支持 CPU 亲和性的构建中提供 `getAffinity()` 和 `setAffinity()`。

### setAffinity()

```php
Swoole\Thread::setAffinity(array $cpu_settings): bool
```

为当前线程设置允许使用的 CPU，成功返回 `true`。空数组返回 `false`。编号无效、列表过长或系统调用失败时，会发出警告并返回 `false`。

下面的示例临时绑定到列表中的第一个 CPU，并在退出时恢复原来的设置。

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

```php
Swoole\Thread::getNativeId(): int
```

返回操作系统分配给当前线程的 ID。在 Linux 上，该值来自 `gettid()`，可用于定位 `/proc/<pid>/task/<tid>`。线程结束后，系统可以复用此编号。参见 [getId()](/thread/info?id=getid)。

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
