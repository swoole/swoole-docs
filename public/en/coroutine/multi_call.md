# Concurrent requests

Start the [local HTTP server](/start/start_http_server) and run this script in a second terminal. Each coroutine owns its client to avoid concurrent reads and writes on one connection.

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

Expect `true` and two `200` status codes. Completion means the callbacks returned. Check each request separately for success. See [concurrency](/concurrency) and [synchronization](/synchronization) for more patterns.
