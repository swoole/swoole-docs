# Synchronizing coroutines, processes and threads

Identify which workers share state, then choose how to exchange messages, wait for completion or protect updates.

| Scope | Need | API and examples |
| --- | --- | --- |
| Coroutines on one thread | Pass values and bound a queue | [Channel](/coroutine/channel), [worker example](/concurrency) |
| Coroutines | Count unfinished tasks | [WaitGroup](/coroutine/wait_group) |
| Coroutines | Wait for holders to release a barrier | [Coroutine\Barrier](/coroutine/barrier) |
| Processes | Protect multiple steps or update one counter | [Lock](/memory/lock), [Atomic](/memory/atomic) |
| Processes | Share structured rows by key | [Table](/memory/table), [cmpset()](/memory/table?id=cmpset) |
| Threads | Share jobs, key-value pairs or lists | [Thread\Queue](/thread/queue), [Thread\Map](/thread/map), [Thread\ArrayList](/thread/arraylist) |
| Threads | Wait for a fixed number of threads at a checkpoint | [Thread\Barrier](/thread/barrier) |

Use [Coroutine\Lock](/memory/coroutine_lock) to protect shared updates across suspension points.

## Wait for coroutines

Count the work before starting it. Call `done()` in `finally` so even an early return decrements the count.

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

A wait timeout leaves child coroutines running. Keep their IDs if you need to [cancel them](/coroutine/coroutine?id=cancel).

## Claim a job once across processes

Create the table before starting the children. Both children try to change the same row from `0` to `1`. Only one can succeed.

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

`cmpset()` compares and writes one row atomically. Coordinate multi-row changes separately. A blocking process lock stalls the thread. A channel of capacity one can serialize access between coroutines.
