# Concurrent programming

Start with the work. Coroutines overlap network or disk waits on one thread. For sustained CPU work, consider processes or threads.

| Goal | API | How it waits |
| --- | --- | --- |
| Collect results by name | [batch()](/coroutine/coroutine?id=batch) | Wait for completion or timeout |
| Run the same function in several workers | [parallel()](/coroutine/coroutine?id=parallel) | Wait for all workers |
| Wait for existing coroutines | [join()](/coroutine/coroutine?id=join) | Supply coroutine IDs |
| Start coroutines from the CLI | [run()](/start/coroutine), [Scheduler](/coroutine/scheduler) | Run until the scheduler finishes |
| Offload work from a server | [taskCo()](/server/methods?id=taskco) | Wait for task workers with a deadline |
| Use multiple CPU cores | [Process pool](/process/process_pool), [Thread pool](/thread/pool) | Processes isolate memory. Threads require PHP ZTS |

## Collect named results

Either task could legitimately return `null`. Check `$completed` to distinguish a timeout from a successful null result.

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

This prints `Ada: 3`. For real I/O use [coroutine clients](/coroutine_client/init), [system APIs](/coroutine/system) or [runtime hooks](/runtime). An ordinary blocking call stalls the whole thread.

## Limit concurrency

`batch()` creates a coroutine per task. For larger workloads, have a fixed number of consumers read from a bounded [Channel](/coroutine/channel). The producer waits when the queue fills.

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

One `null` marker stops each consumer. Completion order can vary. See [synchronization](/synchronization) for counters and group waits.
