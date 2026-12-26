# 进程和线程间的原子计数器

使用原子计数器在多个进程或线程间共享整数。每次加减或比较并更新都作为一个原子操作执行。

| 使用场景 | 32 位无符号 | 64 位有符号 |
| --- | --- | --- |
| 进程 | `Swoole\Atomic` | `Swoole\Atomic\Long` |
| 线程 | `Swoole\Thread\Atomic` | `Swoole\Thread\Atomic\Long` |

四种计数器都支持构造、加减、读写和比较更新。只有 32 位计数器支持 [wait()](/memory/atomic?id=wait) 和 [wakeup()](/memory/atomic?id=wakeup)。

进程间共享的计数器在 `Server->start()` 前创建。底层计数值从全局共享内存池分配，请勿在每次请求中反复创建。线程间共享时，将[线程资源对象](/thread/transfer)作为参数传入。

## 完整示例

在创建子进程之前分配计数器。两个子进程各加 `1000` 次，父进程等待它们退出后输出 `2000`。

```php
<?php
use Swoole\Atomic;
use Swoole\Process;

$counter = new Atomic(0);
$workers = [];
for ($i = 0; $i < 2; $i++) {
    $worker = new Process(function () use ($counter) {
        for ($j = 0; $j < 1000; $j++) {
            $counter->add();
        }
    });
    $worker->start();
    $workers[] = $worker;
}
foreach ($workers as $worker) {
    Process::wait();
}
echo $counter->get(), PHP_EOL;
```

## 方法

### __construct()

```php
Swoole\Atomic->__construct(int $value = 0)
```

初始值默认为 `0`。`Atomic` 将输入转换为 32 位无符号整数，取值范围为 `0` 至 `4294967295`。超出范围时只保留低 32 位。需要负数或更大计数时，在 64 位 PHP 上使用 `Atomic\Long`。

### add()

```php
Swoole\Atomic->add(int $add_value = 1): int
```

原子地增加计数，返回增加后的值。默认加 `1`。

### sub()

```php
Swoole\Atomic->sub(int $sub_value = 1): int
```

原子地减少计数，返回减少后的值。默认减 `1`。以下示例在 64 位 PHP 上展示两种计数器的边界行为。

```php
<?php
$counter = new Swoole\Atomic();
var_dump($counter->sub()); // int(4294967295)
var_dump($counter->add()); // int(0)

$signed = new Swoole\Atomic\Long();
var_dump($signed->sub()); // int(-1)
```

### get()

```php
Swoole\Atomic->get(): int
```

读取当前值。其他进程或线程可能在读取后立即修改计数器。

### set()

```php
Swoole\Atomic->set(int $value): void
```

写入新值。并发计数时使用 `add()` 或 `sub()`。分别调用 `get()` 和 `set()` 可能覆盖其他执行者的更新。

### cmpset()

```php
Swoole\Atomic->cmpset(int $cmp_value, int $new_value): bool
```

原子地比较并更新。当前值等于 `$cmp_value` 时写入 `$new_value` 并返回 `true`，否则保留原值并返回 `false`。对于 32 位计数器，两个参数都按无符号 32 位整数转换。

### wait()

```php
Swoole\Atomic->wait(float $timeout = 1.0): bool
Swoole\Thread\Atomic->wait(float $timeout = 1.0): bool
```

将初始值为 `0` 的独立计数器用于通知。`wait()` 等待值变为 `1`，成功时将它改回 `0` 并返回 `true`。`$timeout` 的单位为秒，默认等待 `1` 秒。传入 `0` 或负数会一直等待，直到收到通知或发生错误。

在 Linux 上，返回 `false` 后可立即调用 `swoole_errno()` 区分以下情况。

| 条件 | 错误码 |
| --- | --- |
| 等待超时 | `ETIMEDOUT` |
| 值大于 `1`，立即失败 | `EAGAIN` |

!> `wait()` 会阻塞调用线程，包括该线程中的其他协程。协程之间可使用 [Channel](/coroutine/channel)。

### wakeup()

```php
Swoole\Atomic->wakeup(int $count = 1): bool
Swoole\Thread\Atomic->wakeup(int $count = 1): bool
```

在 Linux 上，`wakeup()` 将 `0` 改为 `1` 并尝试唤醒最多 `$count` 个等待者，默认唤醒一个。成功返回 `true`，失败返回 `false`。即使当前没有等待者，下次 `wait()` 也能立即成功。值已为 `1` 时，重复调用不会累积通知。

一次通知只能被一个等待者消费。即使 `$count` 大于 `1`，其他被唤醒的等待者也可能返回 `false`。所有线程都要到达同一同步点时，请使用 [Thread\Barrier](/thread/barrier)。

以下示例将同一个文件作为主线程和子线程的入口。即使子线程先发出通知，主线程也能收到。

```php
<?php
use Swoole\Thread;
use Swoole\Thread\Atomic;

$args = Thread::getArguments();
if ($args !== null) {
    $args[0]->wakeup();
    return;
}

$ready = new Atomic(0);
$worker = new Thread(__FILE__, $ready);
try {
    var_dump($ready->wait(2));
    var_dump($ready->get());
} finally {
    $worker->join();
}
```

收到通知时，依次输出 `bool(true)` 和 `int(0)`。
