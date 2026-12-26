# 并发调用

启动[本地 HTTP 服务器](/start/start_http_server)，在另一个终端执行下列代码。每个协程独立创建客户端，避免多个请求同时读写同一连接。

```php
<?php
Swoole\Coroutine\run(function () {
    $get = function (string $path) {
        $client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
        $client->set(['timeout' => 1.0]);
        try {
            return $client->get($path) ? $client->statusCode : false;
        } finally {
            $client->close();
        }
    };
    $responses = Swoole\Coroutine\batch([
        'home' => fn() => $get('/'),
        'news' => fn() => $get('/news'),
    ], 2.0, $completed);
    var_dump($completed, $responses);
});
```

正常情况下 `$completed` 为 `true`，两个状态码均为 `200`。批量等待完成只表示回调已经返回，还需要逐项检查请求是否成功。更多场景见[并发编程](/concurrency)和[同步工具](/synchronization)。
