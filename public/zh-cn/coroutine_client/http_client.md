# Coroutine\Http\Client

协程 HTTP/1.1 客户端支持长连接、分块传输、表单上传和 WebSocket 升级。HTTP/2 请使用 [Coroutine\Http2\Client](/coroutine_client/http2_client)。

先启动[入门 HTTP 服务器](/start/start_http_server)（`127.0.0.1:9501`）。以下示例输出 `Hello Swoole`。WebSocket 示例另用[入门 WebSocket 服务器](/start/start_ws_server)（端口 `9502`）。

```php
<?php
use Swoole\Coroutine\Http\Client;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    $client->set(['timeout' => 2.0]);
    try {
        if (!$client->get('/')) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        if ($client->statusCode !== 200) {
            throw new RuntimeException("HTTP {$client->statusCode}");
        }
        echo $client->body;
    } finally {
        $client->close();
    }
});
```

## 属性

### errCode

```php
Swoole\Coroutine\Http\Client->errCode: int
```

请求失败时，`errCode` 可能是系统错误码或 [Swoole 错误码](/other/errno)。`errMsg` 提供具体消息。`connected` 表示当前连接状态，`socket` 为关联的 `Coroutine\Socket`，未连接时可为 `null`。

下列短片段在协程中执行，`$client` 表示上例创建的客户端。

```php
if (!$client->get('/')) {
    fprintf(STDERR, "%d %s\n", $client->errCode, $client->errMsg);
}
```

### body

```php
Swoole\Coroutine\Http\Client->body: string
```

最近一次响应的正文。使用 [write_func](/coroutine_client/http_client?id=write_func) 或 [download()](/coroutine_client/http_client?id=download) 时，通常为空字符串。

### statusCode

```php
Swoole\Coroutine\Http\Client->statusCode: int
```

初始值为 `0`。收到 HTTP 响应后为状态码，例如 `200` 或 `404`。请求失败时还可能返回[负值](/coroutine_client/http_client?id=getstatuscode)。请分别检查方法返回值和 HTTP 状态码。

## 方法

### __construct()

```php
Swoole\Coroutine\Http\Client->__construct(string $host, int $port = 0, bool $ssl = false)
```

传入 IP 地址或域名，省略协议和路径。Unix 域套接字可写为 `unix:///tmp/http.sock`。TCP 端口为 `0` 时，普通连接使用 `80`，TLS 连接使用 `443`。构造时不建立连接。

空主机名或无效的 TCP 端口会抛出 `Swoole\Coroutine\Http\Client\Exception`，错误码分别为 `EINVAL` 和 `SWOOLE_ERROR_INVALID_PARAMS`。重复调用构造方法会抛出 `Error`。

### set()

```php
Swoole\Coroutine\Http\Client->set(array $settings): bool
```

配置[超时和 TLS 校验](/coroutine_client/init)以及以下选项。成功返回 `true`。`write_func` 不可调用或 `max_retries` 为负数时抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。

#### timeout

单位为秒。建立连接失败和等待 HTTP 响应超时分别对应 `statusCode` 的 `-1` 和 `-2`。HTTP 响应超时会关闭连接。WebSocket 超时见 [recv()](/coroutine_client/http_client?id=recv)。

```php
$client->set(['timeout' => 3.0]);
```

#### collect_stats

默认 `false`。开启后，客户端在请求开始时重置 `$client->stats`。请求失败或跳过某一阶段时可能缺少相应字段。时间单位为秒，大小单位为字节。

| 字段 | 含义 |
| --- | --- |
| `pretransfer_time`、`starttransfer_time`、`total_time` | 从请求开始到准备发送、首次接收数据和请求方法返回的耗时。延迟模式的 `total_time` 不含后续 `recv()` |
| `upload_content_length`、`download_content_length` | 上传正文长度、响应声明的正文长度。响应没有 `Content-Length` 时后者为 `-1` |
| `size_upload`、`size_download` | 上传和下载的正文大小。下载量按解压前的字节数统计 |
| `request_size`、`header_size` | 发出的请求头及正文总长度、收到的响应头长度 |
| `http_version` | `1` 表示 HTTP/1.0，`2` 表示 HTTP/1.1 |
| `primary_ip`、`primary_port`、`local_ip`、`local_port` | 对端和本地的地址及端口 |

```php
<?php
Swoole\Coroutine\run(function () {
    $client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
    $client->set(['timeout' => 2, 'collect_stats' => true]);
    try {
        if (!$client->get('/')) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        $stats = $client->stats;
        printf("HTTP %d, %d bytes, %.3f s\n",
            $client->statusCode, $stats['size_download'] ?? 0, $stats['total_time']);
    } finally {
        $client->close();
    }
});
```

#### max_retries

默认 `0`，表示不重试。大于 `255` 的值按 `255` 处理。建立连接失败时最多额外尝试 `max_retries` 次。非延迟模式下收到 `502` 或 `503` 时也可以重发请求。可定位的流从本次发送的起始位置重试，管道等不可定位的流不会重发。只为允许重复执行的操作开启重试。

例如，设置 `max_retries` 为 `1` 后，普通 GET 连续收到两次 `503` 时，`get()` 返回 `false`，`statusCode` 仍为 `503`，`errCode` 可以是 `0`。

```php
$client->set(['max_retries' => 2]);
```

#### keep_alive

默认 `true`。设为 `false` 时，普通 HTTP 请求完成后关闭连接。下次请求会重新连接。

```php
$client->set(['keep_alive' => false]);
```

#### defer

默认 `false`。设为 `true` 等同于调用 [setDefer()](/coroutine_client/http_client?id=setdefer)。在同一客户端上发出下一次请求前，先调用 `recv()`。

#### websocket_mask

默认 `true`，客户端发送的 WebSocket 帧带掩码。与标准 WebSocket 服务器通信时保持开启。

#### websocket_compression

默认 `false`。自 `v4.4.12` 起，编译了 zlib 支持时可启用此选项，在 `upgrade()` 时协商 `permessage-deflate`。6.3.3 协商成功后，`push()` 以单帧发送非空文本或二进制消息时会自动压缩，无需手动设置 `SWOOLE_WEBSOCKET_FLAG_COMPRESS`。参见[压缩示例](/websocket_server?id=frame-compression)。

```php
$client->set(['websocket_mask' => true, 'websocket_compression' => true]);
```

#### open_websocket_ping_frame

默认 `false`，底层自动处理 Ping。开启后 `recv()` 会返回 Ping 帧，应用负责回复 Pong。

#### open_websocket_pong_frame

默认 `false`。开启后可以通过 `recv()` 读取 Pong 帧。连接[入门 WebSocket 服务器](/start/start_ws_server)后，先接收欢迎消息，再发送 Ping。

```php
<?php
use Swoole\Coroutine\Http\Client;
use Swoole\WebSocket\Frame;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9502);
    $client->set(['open_websocket_pong_frame' => true]);
    try {
        if (!$client->upgrade('/') || !($client->recv(2.0) instanceof Frame)) {
            throw new RuntimeException('Handshake or welcome message failed');
        }
        if (!$client->ping('ready')) {
            throw new RuntimeException($client->errMsg);
        }
        $frame = $client->recv(2.0);
        var_dump($frame instanceof Frame
            && $frame->opcode === SWOOLE_WEBSOCKET_OPCODE_PONG
            && $frame->data === 'ready');
    } finally {
        $client->close();
    }
});
```

#### open_websocket_close_frame

默认 `false`。开启后可读取对端发送的 Close 帧。继续读取时可能得到空字符串，表示连接已关闭。

#### http_compression

默认 `true`。编译时支持压缩且请求未指定 `Accept-Encoding` 时，客户端会自动添加该头。设为 `false` 可关闭自动添加。

#### body_decompression

默认 `true`，自动解码一层支持的内容编码。响应有正文且叠加多层编码时，请求失败，错误码为 `SWOOLE_ERROR_HTTP_INVALID_PROTOCOL`。设为 `false` 时，应用自行解码。

#### write_func

自 `v5.1.0` 起可逐块处理响应体，客户端不会再把正文累积到 `body`。启用自动解压时回调接收解压后的字节。一次调用可能包含部分消息或多条消息。显式返回 `false` 会中止接收，关闭连接并使请求返回 `false`，`errCode` 为 `ECANCELED`。没有返回值时继续接收。

```php
<?php
Swoole\Coroutine\run(function () {
    $client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
    $client->set(['write_func' => function ($client, string $data) {
        echo $data;
    }]);
    try {
        if (!$client->get('/')) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
    } finally {
        $client->close();
    }
});
```

#### Server-Sent Events :id=sse

对于状态为 `200` 的 `text/event-stream` 响应，若没有 `Content-Length`、`Transfer-Encoding` 或实际内容编码，且未使用 `write_func` 或下载模式，客户端在收到响应头后交出套接字。`body` 为空，可用 `$client->socket->recvLine()` 读取事件行。读取期间发起新请求会返回 `false` 并设置 `EBUSY`。完成后关闭连接。

### setDefer()

```php
Swoole\Coroutine\Http\Client->setDefer(bool $defer = true): bool
Swoole\Coroutine\Http\Client->getDefer(): bool
```

`setDefer()` 开启延迟接收，`get()`、`post()` 或 `execute()` 发出请求后返回。用 `recv()` 等待响应，再读取 `statusCode` 和 `body`。`getDefer()` 返回当前设置。

!> 等待延迟响应时，在同一个客户端上调用 `get()`、`post()`、`execute()`、`download()` 或 `upgrade()` 会返回 `false`，并将 `errCode` 设为 `EBUSY`。原请求仍可调用 `recv()` 接收。在发送流式请求体的过程中重入这些方法会抛出 `Error`。参见[请求冲突示例](/question/use?id=client-has-already-been-bound-to-another-coroutine)。

### setBasicAuth()

```php
Swoole\Coroutine\Http\Client->setBasicAuth(string $username, string $password): void
```

为后续请求设置 HTTP Basic 认证，使用 HTTPS 保护传输中的凭据。

### getHeaderOut()

```php
Swoole\Coroutine\Http\Client->getHeaderOut(): false|string
```

获取已发送的请求头，无法获取时返回 `false`。请求头可能包含认证信息。

连接关闭后仍可读取上次发出的请求头。避免将完整内容写入日志。

### getPeerCert()

```php
Swoole\Coroutine\Http\Client->getPeerCert(): false|string
```

获取 TLS 对端证书字符串，失败返回 `false`。

需要在 TLS 连接仍然打开时读取。连接关闭后返回 `false`。

### getsockname()

```php
Swoole\Coroutine\Http\Client->getsockname(): array|false
Swoole\Coroutine\Http\Client->getpeername(): array|false
```

分别获取本地地址和对端地址。成功返回数组，失败返回 `false`。

TCP 连接的返回数组包含 `address` 和 `port`。连接关闭后两个方法都返回 `false`。

### setMethod()

```php
Swoole\Coroutine\Http\Client->setMethod(string $method): bool
```

设置 `execute()` 使用的请求方法。复用客户端时，已设置的方法和正文会保留，调用 `close()` 也不会清除它们。`get()` 和 `post()` 会改写方法，`get()` 仍可能发送上次的正文。切换为无正文请求时可用 `setData('')` 清空内容，或创建新的客户端。

```php
<?php
use Swoole\Coroutine\Http\Client;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    try {
        $client->setMethod('PUT');
        $client->setData('abc');
        foreach (['first', 'second'] as $name) {
            if (!$client->execute('/upload')) {
                throw new RuntimeException($client->errMsg, $client->errCode);
            }
            echo $name, ' ', $client->requestMethod, ' ', $client->body, PHP_EOL;
        }
        $client->setData('');
        if ($client->get('/upload')) {
            var_dump($client->body === '');
        }
    } finally {
        $client->close();
    }
});
```

### setHeaders()

```php
Swoole\Coroutine\Http\Client->setHeaders(array $headers): bool
```

用键值数组设置请求头。多次请求可复用 `requestHeaders`，再次调用会替换之前的数组。

客户端根据请求体生成 `Content-Length`，忽略手动指定的长度。设置 `Transfer-Encoding` 会在发送时抛出 `ValueError`。生成的 HTTP/1 请求头块超过 65536 字节时，抛出 `Swoole\Coroutine\Http\Client\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。

```php
$client->setHeaders([
    'Host' => 'localhost',
    'User-Agent' => 'SwooleExample/1.0',
    'Accept' => 'text/plain',
]);
```

### setCookies()

```php
Swoole\Coroutine\Http\Client->setCookies(array $cookies): bool
```

设置要发送的 Cookie，值会经过 URL 编码。响应中的 Cookie 会合并到 `cookies`。再次调用会替换整个数组，包括服务器之前设置的 Cookie。

发送时忽略非字符串键和转换为字符串后为空的值。单项 `name=value` 的编码前长度最多为 4096 字节，超过时抛出 `Swoole\Coroutine\Http\Client\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。

```php
$client->setCookies(['theme' => 'dark', 'tag' => 'a+b']);
```

### setData()

设置请求正文。复用客户端时请显式替换不再需要的正文。多次调用会覆盖上次的值。`post($path, $data)` 也会替换已配置的包体。

```php
/** @param array|string|resource $data */
Swoole\Coroutine\Http\Client->setData($data, ?int $length = null): bool
```

| `$data` | 单独使用 | 与 `addFile()` 或 `addData()` 组合 |
| --- | --- | --- |
| `string` | 原始请求体 | 忽略字符串，只发送上传项 |
| `array` | URL 编码的表单 | 作为普通字段加入 multipart 表单 |
| `resource` | 可读 PHP 流，从当前位置发送 | 抛出 `ValueError` |

#### 流式上传

`v6.3.0` 起支持流。`$length` 仅用于流，单位为字节。省略时推断无过滤器、可定位的普通文件或 `php://temp` 等流的剩余长度。管道和带读过滤器的流须显式指定长度。`0` 表示空请求体，负数会抛出 `ValueError`。

先启动[HTTP 示例服务器](/start/start_http_server)，确认监听 `127.0.0.1:9501`，再执行下列脚本。

```php
<?php
Swoole\Coroutine\run(function () {
    $client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
    $stream = fopen('php://temp', 'w+b');
    try {
        fwrite($stream, 'skip:data');
        fseek($stream, 5);
        $client->setMethod('PUT');
        $client->setHeaders(['Content-Type' => 'application/octet-stream']);
        $client->setData($stream, 4);
        if (!$client->execute('/upload')) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        echo $client->statusCode, PHP_EOL;
    } finally {
        fclose($stream);
        $client->close();
    }
});
```

实际发送 `data`。`execute()` 开始时确定位置和长度，客户端生成 `Content-Length`，每次最多读取 64 KiB。不要设置 `Transfer-Encoding`。流由调用者关闭，再次发送前请自行定位。提前到达 EOF 会放弃连接。

传入不支持的正文类型会抛出 `TypeError`。对字符串或数组指定非 `null` 的 `$length` 会抛出 `ValueError`。

### addFile()

```php
Swoole\Coroutine\Http\Client->addFile(string $path, string $name, ?string $type = null, ?string $filename = null, int $offset = 0, int $length = 0): bool
```

将磁盘文件作为 `multipart/form-data` 的一项加入下次请求。`$name` 为表单字段名。默认通过扩展名推断 MIME 类型，文件名取 `basename($path)`。用 `post()` 指定 POST 方法并添加表单字段。

偏移量和长度单位为字节，长度 `0` 表示从偏移处发送到末尾。空文件、文件不存在、负值、偏移量达到文件大小或长度超过剩余字节数时，发出警告并返回 `false`。成功添加返回 `true`。示例用当前脚本作为本地上传文件，输出应与脚本的字节数一致。

```php
<?php
use Swoole\Coroutine\Http\Client;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    try {
        if (!$client->addFile(__FILE__, 'file1', 'text/plain')
            || !$client->post('/post', ['foo' => 'bar'])) {
            throw new RuntimeException('Upload failed');
        }
        echo $client->body, PHP_EOL;
    } finally {
        $client->close();
    }
});
```

### addData()

```php
Swoole\Coroutine\Http\Client->addData(string $path, string $name, ?string $type = null, ?string $filename = null): bool
```

自 `v4.1.0` 起，将内存中的字符串作为文件上传。参数名 `$path` 是反射中注册的名称，实际传入文件内容。默认类型为 `application/octet-stream`，文件名默认为 `$name`。下例输出 `uploaded 5 bytes`。

!> 在 `6.3.3` 中，`addFile()` 和 `addData()` 的反射参数允许 `$type` 和 `$filename` 为 `null`，但 PHP 8.3 下显式传入 `null` 会产生弃用提示。使用默认值时省略这两个参数。

```php
<?php
use Swoole\Coroutine\Http\Client;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    try {
        if (!$client->addData('hello', 'file1')
            || !$client->post('/post', ['foo' => 'bar'])) {
            throw new RuntimeException('Upload failed');
        }
        echo $client->body, PHP_EOL;
    } finally {
        $client->close();
    }
});
```

### get()

```php
Swoole\Coroutine\Http\Client->get(string $path): bool
```

使用 GET 请求路径和查询字符串。主机名和端口由构造方法设置。普通模式下成功接收响应返回 `true`，失败返回 `false`。即使 HTTP 状态码是 `404`，方法也可能返回 `true`。

```php
if ($client->get('/index.php?page=1')) {
    echo $client->getStatusCode(), PHP_EOL;
    echo $client->getBody();
}
```

### post()

```php
Swoole\Coroutine\Http\Client->post(string $path, mixed $data): bool
```

使用 POST，并替换之前的方法和正文。没有上传项时，数组编码为 `application/x-www-form-urlencoded`。自 `v6.3.0` 起可传入能推断剩余长度的可读流。需要指定长度时使用 [setData()](/coroutine_client/http_client?id=setdata) 和 `execute()`。返回值与 `get()` 相同。

```php
if ($client->post('/upload', ['a' => '123', 'b' => '456'])) {
    echo $client->body, PHP_EOL; // a=123&b=456
}
```

### upgrade()

```php
Swoole\Coroutine\Http\Client->upgrade(string $path): bool
```

关闭延迟接收并发起 WebSocket 握手。只有收到 `101` 且升级响应头通过校验才返回 `true`。若服务器返回普通 HTTP 响应（例如 `200` 或 `403`），方法返回 `false`，`errCode` 为 `SWOOLE_ERROR_WEBSOCKET_HANDSHAKE_FAILED`，连接关闭。仍可读取 `statusCode`、`headers` 和 `body`。

连接[入门 WebSocket 服务器](/start/start_ws_server)，收到欢迎消息后发送 `hello`，输出 `server: hello`。

```php
<?php
use Swoole\Coroutine\Http\Client;
use Swoole\WebSocket\Frame;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9502);
    try {
        if (!$client->upgrade('/')) {
            throw new RuntimeException("HTTP {$client->statusCode} {$client->errMsg}");
        }
        if (!($client->recv(2.0) instanceof Frame) || !$client->push('hello')) {
            throw new RuntimeException('Unable to exchange messages');
        }
        $reply = $client->recv(2.0);
        if ($reply instanceof Frame) {
            echo $reply->data, PHP_EOL;
        }
        $client->disconnect();
    } finally {
        if ($client->connected) {
            $client->close();
        }
    }
});
```

### push()

升级为 WebSocket 后发送消息。成功返回 `true`，失败返回 `false`。`$data` 可以是字符串或 `WebSocket\Frame` 对象。发送二进制数据时使用 `WEBSOCKET_OPCODE_BINARY`。

```php
Swoole\Coroutine\Http\Client->push(mixed $data, int $opcode = SWOOLE_WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): bool
```

默认标记为最后一帧。分片发送时，中间帧不设置 `FIN`，最后一帧设置 `FIN`。

### recv()

```php
Swoole\Coroutine\Http\Client->recv(float $timeout = 0): bool|Swoole\WebSocket\Frame|string
```

超时单位为秒，`0` 沿用客户端超时设置。

* 延迟接收模式下，成功返回 `true`，此时可以读取状态、响应头和正文。失败或没有待接收的响应时返回 `false`
* WebSocket 模式下，收到消息返回 `WebSocket\Frame`，对端关闭时可能返回空字符串。超时返回 `false`，`errCode` 为 `ETIMEDOUT`。此时 `statusCode` 虽然为 `-3`，连接仍可继续使用

```php
<?php
Swoole\Coroutine\run(function () {
    $client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
    $client->set(['defer' => true]);
    try {
        if (!$client->get('/') || !$client->recv(2.0)) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        echo $client->body;
    } finally {
        $client->close();
    }
});
```

### ping()

```php
Swoole\Coroutine\Http\Client->ping(string $data = ""): bool
```

在完成握手后发送 Ping 控制帧。成功返回 `true`，连接已关闭或发送失败时返回 `false`。

### disconnect()

```php
Swoole\Coroutine\Http\Client->disconnect(int $code = SWOOLE_WEBSOCKET_CLOSE_NORMAL, string $reason = ""): bool
```

发送关闭帧并断开 WebSocket 连接。`$code` 默认为 `1000`，可用 `$reason` 说明原因。成功返回 `true`，失败返回 `false`。

握手前调用 `ping()` 或 `disconnect()` 都返回 `false`。在已升级的连接上，`disconnect()` 尝试发送关闭帧后会关闭连接，即使该帧发送失败。

### download()

```php
Swoole\Coroutine\Http\Client->download(string $path, string $file, int $offset = 0): bool
```

把响应体写入本地文件。成功返回 `true`，失败返回 `false`，还应检查 `statusCode`。写入时 `$offset` 为 `0` 会截断已有文件。负偏移量产生警告并返回 `false`。

正偏移量只决定本地写入位置，不会自动发送 `Range`，也不会删除新内容之后的旧字节。续传时显式设置 `Range: bytes=1024-` 等请求头，核对 `206` 和 `Content-Range`。建议先下载到临时文件并验证，再合并到原文件。

下载结束后，`downloadFile` 恢复为 `null`，`downloadOffset` 恢复为 `0`。延迟模式下先调用 `recv()`，再读取文件。

```php
<?php
Swoole\Coroutine\run(function () {
    $client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
    $path = tempnam(sys_get_temp_dir(), 'download-');
    if ($path === false) {
        throw new RuntimeException('tempnam failed');
    }
    try {
        if ($client->download('/', $path) && $client->statusCode === 200) {
            echo file_get_contents($path);
        }
    } finally {
        $client->close();
        unlink($path);
    }
});
```

### getCookies()

```php
Swoole\Coroutine\Http\Client->getCookies(): null|array|false
```

返回客户端当前保存的 Cookie，包括主动设置和服务器返回的值。响应中的值已进行 URL 解码。读取同名 Cookie 或原始属性时，查看本次响应的 `set_cookie_headers`。

```php
var_dump($client->set_cookie_headers);
```

### getHeaders()

```php
Swoole\Coroutine\Http\Client->getHeaders(): null|array|false
```

返回响应头。自 `v6.3.0` 起，名称统一为小写，移除了 `lowercase_header` 配置。重复字段可能为数组。

```php
foreach ((array) ($client->getHeaders()['x-demo'] ?? []) as $value) {
    echo $value, PHP_EOL;
}
```

### getStatusCode()

```php
Swoole\Coroutine\Http\Client->getStatusCode(): false|int
```

返回 `statusCode`。负值说明请求在哪个阶段失败，具体原因见 `errCode` 和 `errMsg`。

| 值 | 常量 | 含义 |
| --- | --- | --- |
| `-1` | `SWOOLE_HTTP_CLIENT_ESTATUS_CONNECT_FAILED` | 建立连接失败或连接超时 |
| `-2` | `SWOOLE_HTTP_CLIENT_ESTATUS_REQUEST_TIMEOUT` | 等待 HTTP 响应超时 |
| `-3` | `SWOOLE_HTTP_CLIENT_ESTATUS_SERVER_RESET` | 接收失败，例如连接中断、响应解析失败或 `write_func` 主动中止 |
| `-4` | `SWOOLE_HTTP_CLIENT_ESTATUS_SEND_FAILED` | 发送失败，例如上传流提前结束 |

### getBody()

```php
Swoole\Coroutine\Http\Client->getBody(): false|string
```

获取最近一次响应的正文。空正文可以是空字符串，不能用它判断请求是否成功。

### close()

```php
Swoole\Coroutine\Http\Client->close(): bool
```

关闭当前连接。成功返回 `true`。尚未连接或连接已经关闭时返回 `false`。如果请求失败时已经关闭连接，再调用 `close()` 会保留原有错误信息。下一次 HTTP 请求可以重新连接。

### execute()

```php
Swoole\Coroutine\Http\Client->execute(string $path): bool
```

使用当前方法和正文发起请求。未指定方法时，有请求体默认用 POST，否则用 GET。仅添加上传文件不会自动选择 POST。返回值与 `get()` 相同。

```php
$client->setMethod('POST');
$client->setData('swoole');
if ($client->execute('/upload')) {
    echo $client->getBody(), PHP_EOL; // swoole
}
```

## 函数

内置库在 `Swoole\Coroutine\Http` 命名空间提供以下函数，接受完整 URL。返回的 `ClientProxy` 保存响应快照，提供 `getStatusCode()`、`getHeaders()`、`getCookies()` 和 `getBody()`。失败时可能抛出 `Swoole\Coroutine\Http\Client\Exception`。

`http_client_driver` 库选项支持 `http_client`（默认）、`curl` 和 `stream`。不同驱动支持的选项不同。默认驱动会将非数组、非 `null` 的数据转为字符串。流式上传请直接使用 [Client->setData()](/coroutine_client/http_client?id=setdata)。

### request()

```php
function request(string $url, string $method, mixed $data = null, ?array $options = null, ?array $headers = null, ?array $cookies = null): ClientProxy
```

### post() :id=post-function

```php
function post(string $url, mixed $data, ?array $options = null, ?array $headers = null, ?array $cookies = null): ClientProxy
```

### get() :id=get-function

```php
function get(string $url, ?array $options = null, ?array $headers = null, ?array $cookies = null): ClientProxy
```

```php
<?php
use function Swoole\Coroutine\Http\get;
use function Swoole\Coroutine\Http\post;
use function Swoole\Coroutine\Http\request;

Swoole\Coroutine\run(function () {
    $url = 'http://127.0.0.1:9501';
    echo get($url . '/')->getBody();
    echo post($url . '/upload', ['a' => 1])->getBody(), PHP_EOL;
    echo request($url . '/upload', 'PUT', 'hello')->getBody(), PHP_EOL;
});
```
