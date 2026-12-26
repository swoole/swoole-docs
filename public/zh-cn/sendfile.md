# SendFile

?> Swoole >= `v6.3.0`

[Server::sendfile()](/server/methods?id=sendfile) 和 [Http\Response::sendfile()](/http_server?id=sendfile) 都接受文件路径或 `SendFile` 对象。只传路径时默认保留文件。

```php
Swoole\SendFile->__construct(string $filename)
```

| 属性 | 默认值 | 含义 |
| --- | --- | --- |
| `readonly string $filename` | 必填 | 本地文件路径 |
| `int $offset` | `0` | 非负字节偏移量 |
| `int $length` | `0` | 发送字节数，`0` 表示剩余内容 |
| `bool $deleteAfterSend` | `false` | 传输结束时删除文件 |

## 发送临时报告

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9503);
$server->set(['worker_num' => 1]);
$server->on('Request', function ($request, $response) {
    $path = tempnam(sys_get_temp_dir(), 'report-');
    if ($path === false || file_put_contents($path, "id,total\n1,42\n") === false) {
        if ($path !== false) {
            unlink($path);
        }
        $response->status(500);
        $response->end('Report unavailable');
        return;
    }
    $file = new Swoole\SendFile($path);
    $file->deleteAfterSend = true;
    $response->header('Content-Type', 'text/csv');
    if (!$response->sendfile($file)) {
        error_log("Failed to send $path");
    }
});
$server->start();
```

执行 `curl http://127.0.0.1:9503/` 可读取 CSV。也可直接调用 `$response->sendfile($path, delete_file: true)`。

## 文件何时删除

* 创建或销毁对象均不操作文件。传入对象时再指定偏移、长度或删除参数会抛出 `ValueError`，即使显式传入默认值也一样
* 接管前校验失败，文件仍由调用方负责。接管后，即使发送失败、队列丢弃或客户端断开，Swoole 也会在本地传输结束时删除文件。仅凭 `false` 无法判断文件是否保留
* 每次传输使用独立临时文件。接管后不要重复提交、替换或手动删除文件。传输结束不代表对端已读取，进程异常终止时也无法保证清理
