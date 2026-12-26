# Getting started with coroutines

When two operations are independent, one coroutine can make progress while another waits for I/O. This example needs only Swoole. Save it as `hello.php` and run `php hello.php` in a terminal.

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\Channel;

Coroutine::set(['hook_flags' => SWOOLE_HOOK_SLEEP | SWOOLE_HOOK_FILE]);
Coroutine\run(function () {
    $results = new Channel(2);
    Coroutine::create(function () use ($results) {
        usleep(50000);
        $results->push('timer finished');
    });
    Coroutine::create(function () use ($results) {
        $source = file_get_contents(__FILE__);
        $results->push($source === false ? 'read failed' : 'file read');
    });
    for ($i = 0; $i < 2; $i++) {
        echo $results->pop(), PHP_EOL;
    }
});
```

One possible output is shown below.

```text
file read
timer finished
```

[Runtime hooks](/runtime) allow both `usleep()` and file reads to yield. Each coroutine sends its result to the [channel](/coroutine/channel). The parent reads results as they arrive. Their order can vary.

Next, try the [TCP server](/start/start_tcp_server), [UDP server](/start/start_udp_server) and [database connection pools](/coroutine/conn_pool).
