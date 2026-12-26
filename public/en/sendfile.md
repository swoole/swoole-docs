# SendFile

?> Swoole >= `v6.3.0`

[Server::sendfile()](/server/methods?id=sendfile) and [Http\Response::sendfile()](/http_server?id=sendfile) accept a path or a `SendFile` object. Passing just a path keeps the file.

```php
Swoole\SendFile->__construct(string $filename)
```

| Property | Default | Meaning |
| --- | --- | --- |
| `readonly string $filename` | Required | Local path |
| `int $offset` | `0` | Nonnegative byte offset |
| `int $length` | `0` | Byte count, or `0` for the remainder |
| `bool $deleteAfterSend` | `false` | Remove the file when the transfer ends |

## Send a temporary report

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

Run `curl http://127.0.0.1:9503/` to read the CSV. The equivalent path call is `$response->sendfile($path, delete_file: true)`.

## When cleanup happens

* Constructing or destroying the object leaves the file alone. Passing separate options with an object raises `ValueError`, even for explicit defaults
* The caller owns cleanup if validation fails before handoff. After handoff Swoole removes the file at the end of the local transfer, including failures, discarded sends and disconnects. A `false` return alone cannot tell you whether the file remains
* Use a unique temporary file per transfer. After handoff avoid resubmitting, replacing or deleting it. Local completion does not confirm receipt. Abrupt process termination can leave files behind
