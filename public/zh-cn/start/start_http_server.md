# HTTP 服务器

将以下代码保存为 `httpServer.php`。此示例使用 [Http\Server](/http_server)，在原生 Windows 上请使用[协程 HTTP 服务器](/coroutine/http_server)。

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

在终端执行 `php httpServer.php`。保持服务运行，在另一个终端测试。

```shell
curl http://127.0.0.1:9501/
curl -X PUT --data-binary 'data' http://127.0.0.1:9501/upload
```

第一个请求返回 `Hello Swoole`，第二个返回 `data`。每个请求触发一次 `Request` 回调。`$request` 保存请求信息，`$response->end()` 结束本次响应。

还可以用[客户端流式上传示例](/coroutine_client/http_client?id=setdata)测试该服务。按 `Ctrl+C` 停止，修改代码后重新启动。
