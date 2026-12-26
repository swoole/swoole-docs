# 协程初探

两个操作互不依赖时，可以让一个协程等待 I/O，另一个协程继续执行。下面的程序只需要安装 Swoole，无需数据库或外部服务。将它保存为 `hello.php`，在命令行运行 `php hello.php`。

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

一种可能的输出如下。

```text
file read
timer finished
```

[Runtime Hook](/runtime) 使 `usleep()` 和文件读取可以让出执行权。两个协程分别将结果写入 [Channel](/coroutine/channel)，主协程按完成顺序读取结果。不要依赖固定的输出顺序。

接下来可以试用 [TCP 服务器](/start/start_tcp_server)、[UDP 服务器](/start/start_udp_server)和[数据库连接池](/coroutine/conn_pool)。
