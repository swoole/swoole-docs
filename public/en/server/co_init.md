# Server (Coroutine Style) <!-- {docsify-ignore-all} -->

The difference between `Swoole\Coroutine\Server` and the [asynchronous style](/server/init) server lies in the fact that `Swoole\Coroutine\Server` is a server fully implemented in coroutine style, refer to the [complete example](/coroutine/server?id=complete-example).

## Advantages:

- No need to set event callback functions. Establishing connections, receiving data, sending data, and closing connections all happen sequentially without the concurrency issues of [asynchronous style](/server/init), for example:

This counterexample requires `phpredis` and a local Redis instance. Send data immediately after connecting and the lookup may return `false`. Wait a second and send again on the same connection to read `connected`. A fresh key prefix isolates each run.

```php
<?php
$server = new Swoole\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1, 'hook_flags' => SWOOLE_HOOK_TCP]);
$prefix = 'demo:' . bin2hex(random_bytes(8)) . ':';

$server->on('connect', function ($server, $fd) use ($prefix) {
    $redis = new Redis();
    $redis->connect('127.0.0.1', 6379, 1.0);
    Swoole\Coroutine::sleep(0.2);
    $redis->setex($prefix . $fd, 30, 'connected');
    $redis->close();
});
$server->on('receive', function ($server, $fd, $reactorId, $data) use ($prefix) {
    $redis = new Redis();
    $redis->connect('127.0.0.1', 6379, 1.0);
    var_dump($redis->get($prefix . $fd));
    $redis->close();
});
$server->start();
```

In the asynchronous style server above, it cannot guarantee the order of events, meaning it cannot ensure that `onConnect` is executed before entering `onReceive`. This is because after enabling coroutine, both `onConnect` and `onReceive` callbacks will automatically create coroutines, leading to coroutine scheduling when encountering IO operations, causing an issue with the scheduling order, which is not a problem in the coroutine style server.

- The coroutine style server can dynamically start and stop services, while the asynchronous style server is unable to perform any actions once `start()` is called.

## Disadvantages:

- The coroutine style server does not automatically create multiple processes and requires the use of the [Process\Pool](/process/process_pool) module to make use of multiple cores.
- The coroutine style server is actually a encapsulation of the [Co\Socket](/coroutine_client/socket) module, so using coroutine style requires some experience in socket programming.
- Currently, the level of encapsulation is not as high as that of the asynchronous style server, so some functionalities need to be manually implemented, such as handling `reload` functionality by listening to signals.
