# 并发编程

先判断任务在等什么。如果大部分时间在等网络或磁盘，可以在同一线程里用协程重叠这些等待。如果是长时间的 CPU 计算，考虑分给进程或线程。

| 目标 | 选择 | 等待方式 |
| --- | --- | --- |
| 发起一组不同的请求并按名称取结果 | [batch()](/coroutine/coroutine?id=batch) | 等到全部完成或超时 |
| 让多个消费者执行相同的函数 | [parallel()](/coroutine/coroutine?id=parallel) | 等所有消费者退出 |
| 等待已经创建的协程 | [join()](/coroutine/coroutine?id=join) | 传入协程 ID 列表 |
| 在 CLI 中启动协程 | [run()](/start/coroutine)、[Scheduler](/coroutine/scheduler) | 容器运行到任务结束 |
| 在服务器中分发计算任务 | [taskCo()](/server/methods?id=taskco) | 等待 Task Worker，支持超时 |
| 使用多个 CPU 核心 | [进程池](/process/process_pool)、[线程池](/thread/pool) | 进程隔离内存，线程要求 PHP ZTS |

## 按名称收集结果

两个任务都可能返回 `null`。用 `$completed` 判断是否在限时内完成，避免把正常的空值当成超时。

```php
<?php
Swoole\Coroutine\run(function () {
    $results = Swoole\Coroutine\batch([
        'user' => function () {
            Swoole\Coroutine::sleep(0.02);
            return 'Ada';
        },
        'orders' => function () {
            Swoole\Coroutine::sleep(0.01);
            return 3;
        },
    ], 1.0, $completed);

    if ($completed) {
        printf("%s: %d\n", $results['user'], $results['orders']);
    }
});
```

输出 `Ada: 3`。换成实际 I/O 时，选用[协程客户端](/coroutine_client/init)、[系统 API](/coroutine/system) 或[一键协程化](/runtime)。普通阻塞调用会阻塞整个线程。

## 控制并发数

`batch()` 会为每个任务创建协程。任务量很大时，可以让固定数量的消费者从有容量限制的 [Channel](/coroutine/channel) 取任务。队列满时生产者等待，防止未处理任务无限堆积。

```php
<?php
Swoole\Coroutine\run(function () {
    $jobs = new Swoole\Coroutine\Channel(4);
    Swoole\Coroutine::create(function () use ($jobs) {
        foreach (range(1, 8) as $id) {
            $jobs->push($id);
        }
        $jobs->push(null);
        $jobs->push(null);
    });
    Swoole\Coroutine\parallel(2, function () use ($jobs) {
        while (is_int($id = $jobs->pop())) {
            Swoole\Coroutine::sleep(0.01);
            echo $id, PHP_EOL;
        }
    });
    $jobs->close();
});
```

每个消费者读到一个 `null` 后退出。任务的完成顺序不固定。若需要共享计数或等待一组任务，请看[同步工具](/synchronization)。
