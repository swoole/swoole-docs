# HTTP server

Save this as `httpServer.php`. This example uses [Http\Server](/http_server). On native Windows use the [coroutine HTTP server](/coroutine/http_server).

```php
<?php
$http = new Swoole\Http\Server('127.0.0.1', 9501);
$http->set(['worker_num' => 1, 'open_http2_protocol' => true]);
$http->on('Request', function (Swoole\Http\Request $request, Swoole\Http\Response $response) {
    $response->header('Content-Type', 'text/plain; charset=utf-8');
    if (isset($request->files['file1'])) {
        $response->end('uploaded ' . $request->files['file1']['size'] . ' bytes');
        return;
    }
    if ($request->server['request_uri'] === '/upload') {
        $response->end($request->rawContent());
        return;
    }
    $response->end("Hello Swoole\n");
});
$http->start();
```

Run `php httpServer.php`. Leave it running and test from another terminal.

```shell
curl http://127.0.0.1:9501/
curl -X PUT --data-binary 'data' http://127.0.0.1:9501/upload
```

The first request returns `Hello Swoole`. The second echoes `data`. Each request invokes the `Request` callback. `$request` holds the request details and `$response->end()` finishes the response.

Try the [stream upload example](/coroutine_client/http_client?id=setdata) against this server. Stop with `Ctrl+C` and restart after editing the script.
