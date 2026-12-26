# 协程、进程与线程同步

先确定哪些执行单元共享数据，再选择传递消息、等待完成或保护共享状态。

| 范围 | 需求 | 工具及示例 |
| --- | --- | --- |
| 同一线程的协程 | 传递数据、限制排队数量 | [Channel](/coroutine/channel)、[固定数量的消费者](/concurrency) |
| 协程 | 明确记录剩余任务数 | [WaitGroup](/coroutine/wait_group) |
| 协程 | 等待持有屏障引用的协程退出 | [Coroutine\Barrier](/coroutine/barrier) |
| 进程 | 保护多步操作或更新一个计数器 | [Lock](/memory/lock)、[Atomic](/memory/atomic) |
| 进程 | 按键共享结构化数据 | [Table](/memory/table)、[cmpset()](/memory/table?id=cmpset) |
| 线程 | 传递任务、共享键值或列表 | [Thread\Queue](/thread/queue)、[Thread\Map](/thread/map)、[Thread\ArrayList](/thread/arraylist) |
| 线程 | 等待固定数量的线程到达同一阶段 | [Thread\Barrier](/thread/barrier) |

若临界区中存在协程切换点，使用 [Coroutine\Lock](/memory/coroutine_lock) 保护读写。

## 等待协程完成

启动协程之前先计数，在 `finally` 中调用 `done()`，这样提前返回也能减少计数。

```php
<?php
Swoole\Coroutine\run(function () {
    $group = new Swoole\Coroutine\WaitGroup();
    foreach ([0.01, 0.02] as $delay) {
        $group->add();
        Swoole\Coroutine::create(function () use ($group, $delay) {
            try {
                Swoole\Coroutine::sleep($delay);
            } finally {
                $group->done();
            }
        });
    }
    echo $group->wait(1.0) ? "done\n" : "timeout\n";
});
```

等待超时不会自动取消子协程。需要中断时，保留协程 ID 并处理 [cancel()](/coroutine/coroutine?id=cancel)。

## 多进程只领取一次任务

在创建子进程前创建表。两个进程都尝试将同一行从 `0` 改成 `1`，只有一个能成功。

```php
<?php
$table = new Swoole\Table(64);
$table->column('claimed', Swoole\Table::TYPE_INT);
$table->create();
$table->set('job', ['claimed' => 0]);

$children = [];
for ($i = 0; $i < 2; $i++) {
    $child = new Swoole\Process(function () use ($table) {
        if ($table->cmpset('job', ['claimed' => 0], ['claimed' => 1])) {
            echo "claimed\n";
        }
    });
    $child->start();
    $children[] = $child;
}
foreach ($children as $child) {
    Swoole\Process::wait();
}
```

`cmpset()` 只保证单行的比较和写入是原子的。涉及多行时需要单独设计同步方式。协程中等待进程锁会阻塞线程，协程间可用容量为 `1` 的通道串行访问资源。
