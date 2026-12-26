# 线程同步执行屏障 Barrier

`Thread\Barrier` 是一种线程同步的机制。它允许多个线程在特定的点上进行同步，确保所有线程在某个临界点（障碍）之前都完成了自己的任务。只有当所有参与的线程都到达这个障碍时，它们才能继续执行后续的代码。

例如我们创建了`4`个线程，希望这些线程全部就绪后一起执行任务，就像跑步比赛中裁判的发令枪，在发出信号之后同时起跑。这就可以用`Thread\Barrier`实现。


## 示例

将以下代码保存为 PHP 文件。主线程和两个子线程都调用 `wait()`，因此计数为 `3`。屏障解除后，主线程还需用 `join()` 等待两个子线程退出。

```php
<?php
use Swoole\Thread;
use Swoole\Thread\Barrier;

$args = Thread::getArguments();
if ($args !== null) {
    [$barrier] = $args;
    $barrier->wait();
    return;
}

$barrier = new Barrier(3);
$workers = [new Thread(__FILE__, $barrier), new Thread(__FILE__, $barrier)];
$barrier->wait();
foreach ($workers as $worker) {
    $worker->join();
}
echo "done\n";
```

## 方法

### __construct()
构造方法

```php
Swoole\Thread\Barrier->__construct(int $count)
```

  * **参数**
      * `int $count`
          * 功能：线程数量，必须大于`1`。
          * 默认值：无。
          * 其它值：无。
  
执行`wait`操作的线程数量必须与设置的计数一致，否则所有线程均会阻塞。

### wait()

阻塞等待其他线程，直到所有线程均处于`wait`状态时，会同时唤醒所有等待的线程，继续向下执行。

```php
Swoole\Thread\Barrier->wait(): void
```
