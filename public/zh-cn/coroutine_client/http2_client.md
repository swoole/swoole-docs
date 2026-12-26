# Coroutine\Http2\Client

在一个 HTTP/2 连接上可以同时发送多个请求。每次 `send()` 返回一个流标识。响应可能乱序到达，按 `streamId` 匹配请求。

## 使用示例

先启动[入门 HTTP 服务器](/start/start_http_server)。以下脚本使用明文 HTTP/2，输出 `true`、`200` 和 `Hello Swoole`。

```php
<?php
use Swoole\Http2\Request;
use Swoole\Coroutine\Http2\Client;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    $client->set(['timeout' => 2.0]);
    if (!$client->connect()) {
        throw new RuntimeException($client->errMsg, $client->errCode);
    }
    try {
        $request = new Request();
        $request->method = 'GET';
        $request->path = '/';
        $id = $client->send($request);
        if ($id === false || ($response = $client->recv(2.0)) === false) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        var_dump($response->streamId === $id, $response->statusCode);
        echo $response->data;
    } finally {
        $client->close();
    }
});
```

## 方法

### __construct()

```php
Swoole\Coroutine\Http2\Client->__construct(string $host, int $port = 80, bool $open_ssl = false)
```

传入 IP 地址或域名，不含协议和路径。也可使用 `unix:///tmp/http.sock`。`$port` 默认是 `80`。启用 TLS 时请显式传入 `443` 或目标端口。只有显式传入 `0` 时，才根据 `$open_ssl` 选择 `443` 或 `80`。

空主机名或无效的 TCP 端口会抛出 `Swoole\Coroutine\Http2\Client\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。重复调用构造方法会抛出 `Error`。

### set()

```php
Swoole\Coroutine\Http2\Client->set(array $settings): bool
```

在 `connect()` 之前设置[超时和 TLS 校验](/coroutine_client/init)及上传时的响应缓冲上限。成功返回 `true`。要修改 HTTP/2 协议默认值，请在创建客户端之前通过 [Coroutine::set()](/coroutine/coroutine?id=set) 配置，参见 [HTTP/2 设置](/http_server?id=http2_header_table_size)。

#### http2_max_buffered_response_bytes

从 `6.3.1` 起，上传请求体等待流量控制窗口时，客户端可以同时接收其他流的响应。此选项限制这期间缓存的响应总量，默认 `64 MiB`（`67108864` 字节）。多个流共享限额，解压后的数据也计入其中。正常调用 `recv()` 接收单个响应时没有这项大小限制。

`set()` 要求该值大于 `0`，否则抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。超过限额时，`send()` 返回 `false`，`errCode` 为 `ENOBUFS`，连接关闭。仍可用 `recv()` 取出已缓存的完整响应，未完成的响应会被丢弃。

```php
<?php
$client = new Swoole\Coroutine\Http2\Client('127.0.0.1', 9501);
try {
    $client->set(['http2_max_buffered_response_bytes' => 0]);
} catch (Swoole\Exception $e) {
    if ($e->getCode() !== SWOOLE_ERROR_INVALID_PARAMS) {
        throw $e;
    }
    echo "Invalid buffer limit\n";
}
var_dump($client->set(['http2_max_buffered_response_bytes' => 16 * 1024 * 1024]));
// bool(true)
```

### connect()

```php
Swoole\Coroutine\Http2\Client->connect(): bool
```

建立连接并发送 HTTP/2 连接前言和初始设置。成功返回 `true`，失败返回 `false`。已连接时再次调用返回 `false`，`errCode` 为 `EISCONN`。失败时可读取 `errCode` 和 `errMsg`，`connected` 表示连接状态。

### stats()

```php
Swoole\Coroutine\Http2\Client->stats(string $key = ''): array|int|null
```

省略参数或传入空字符串会返回全部统计信息。`6.3.3` 的反射返回类型为 `array|int`，但查询未知键实际返回 `null`。

| 键 | 含义 |
| --- | --- |
| `current_stream_id` | 下一个待分配的客户端流标识。连接建立后为 `1`，成功创建第一个流后为 `3` |
| `last_stream_id` | 最近解析的帧的流标识，连接级帧的值可以是 `0` |
| `active_stream_num` | 当前维护的流数量 |
| `local_settings` | 本端设置 |
| `remote_settings` | 对端设置，随收到的 SETTINGS 帧更新 |

两个设置数组均包含 `header_table_size`、`init_window_size`、`max_concurrent_streams`、`max_frame_size` 和 `max_header_list_size`。

```php
<?php
$client = new Swoole\Coroutine\Http2\Client('127.0.0.1', 9501);
var_dump($client->stats('local_settings') === $client->stats()['local_settings']);
var_dump($client->stats('unknown')); // NULL
```

### isStreamExist()

```php
Swoole\Coroutine\Http2\Client->isStreamExist(int $stream_id): bool
```

传入 `send()` 返回的正整数，可检查该流是否仍由客户端维护。负数返回 `false`。`0` 是特殊值，客户端持有底层套接字时返回 `true`。此检查不能保证后续发送成功。

### send()

```php
Swoole\Coroutine\Http2\Client->send(Swoole\Http2\Request $request): int|false
```

成功返回从 `1` 开始递增的奇数流标识。失败返回 `false`，检查客户端的 `errCode`。达到对端公布的并发流上限时，错误码为 `SWOOLE_ERROR_HTTP2_TOO_MANY_STREAMS`，已有流仍可继续处理。传入非 `Swoole\Http2\Request` 对象会抛出 `TypeError`。

每项 Cookie 的 `name=value` 在 URL 编码前最多为 4096 字节。超过时 `send()` 抛出 `Swoole\Coroutine\Http2\Client\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。

#### Swoole\Http2\Request

| 属性 | 默认值 | 用法 |
| --- | --- | --- |
| `method` | `'GET'` | 请求方法，发送表单时显式设置为 `'POST'` |
| `path` | `'/'` | 以斜线开头的路径，可带查询字符串 |
| `headers`、`cookies` | `null` | 请求头和 Cookie 键值数组 |
| `data` | `''` | 字符串直接发送。数组编码为 `application/x-www-form-urlencoded` 并设置内容类型，方法保持不变 |
| `pipeline` | `false` | 是否保留请求的发送端，供后续 `write()` 继续写入 |
| `usePipelineRead` | `false` | 是否允许 `recv()` 分段返回该流的响应 |

下例先发送两个请求，再按流标识收集响应。使用入门服务时输出 `Hello Swoole` 和 `item=42`。

```php
<?php
use Swoole\Coroutine\Http2\Client;
use Swoole\Http2\Request;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    if (!$client->connect()) {
        throw new RuntimeException($client->errMsg, $client->errCode);
    }
    try {
        $form = new Request();
        $form->method = 'POST';
        $form->path = '/upload';
        $form->data = ['item' => 42];
        $ids = [];
        foreach ([new Request(), $form] as $request) {
            $id = $client->send($request);
            if ($id === false) {
                throw new RuntimeException($client->errMsg, $client->errCode);
            }
            $ids[] = $id;
        }

        $bodies = [];
        foreach ($ids as $_) {
            $response = $client->recv(2.0);
            if ($response === false) {
                throw new RuntimeException($client->errMsg, $client->errCode);
            }
            if ($response->statusCode !== 200) {
                throw new RuntimeException("Stream {$response->streamId} failed");
            }
            $bodies[$response->streamId] = $response->data;
        }
        echo $bodies[$ids[0]], $bodies[$ids[1]], PHP_EOL;
    } finally {
        $client->close();
    }
});
```

### write()

```php
Swoole\Coroutine\Http2\Client->write(int $stream_id, mixed $data, bool $end_stream = false): bool
```

将字符串或 URL 编码的数组写入指定流。发送请求前须设置 `$request->pipeline = true`。最后一次写入时传入 `true` 结束**请求体**。响应仍可读取。反过来，若对端提前返回完整响应，尚未结束发送的流仍可能计入 `active_stream_num`。

成功返回 `true`。流标识为负数时直接返回 `false`。连接建立后，如果指定的正数标识找不到对应的流，或该流未启用 `pipeline`、已经结束发送，写入会返回 `false` 并设置 `errCode` 为 `EINVAL`。同一流已有写入操作正在等待时返回 `false`，`errCode` 为 `EBUSY`。

```php
<?php
use Swoole\Http2\Request;
use Swoole\Coroutine\Http2\Client;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    if (!$client->connect()) {
        throw new RuntimeException($client->errMsg, $client->errCode);
    }
    try {
        $request = new Request();
        $request->method = 'POST';
        $request->path = '/upload';
        $request->pipeline = true;
        $id = $client->send($request);
        if ($id === false || !$client->write($id, 'hello ') || !$client->write($id, 'world', true)) {
            throw new RuntimeException('Unable to send request');
        }
        $response = $client->recv(2.0);
        if ($response === false) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        if ($response->statusCode !== 200) {
            throw new RuntimeException("Stream $id failed");
        }
        echo $response->data, PHP_EOL;
    } finally {
        $client->close();
    }
});
```

### recv()

```php
Swoole\Coroutine\Http2\Client->recv(float $timeout = 0): Swoole\Http2\Response|false
```

默认返回下一个已完成的响应。`$timeout` 单位为秒，`0` 沿用套接字读取超时。一次调用内收到控制帧不会重新开始计时。失败或超时返回 `false`，请先检查返回值。普通读取超时后，若连接和流仍存在，可再次接收。

#### Swoole\Http2\Response

| 属性 | 含义 |
| --- | --- |
| `streamId` | 对应的请求流标识 |
| `statusCode`、`errCode` | HTTP 状态和流错误码。流被重置时可能收到 `statusCode` 为 `-3` 的响应对象，`errCode` 为 HTTP/2 错误码 |
| `headers`、`trailers` | 完整响应的 `headers` 包含合并后的尾部字段。自 `v6.3.0` 起也可通过 `trailers` 单独读取，缺失时为 `null` |
| `cookies`、`set_cookie_headers` | 解析后的 Cookie 和原始 Set-Cookie 字段 |
| `data` | 响应正文或当前片段，可能为 `null` |
| `pipeline` | `true` 表示该流还有后续响应片段 |

在 `send()` 成功后，用以下片段读取完整响应并区分连接错误和流错误。

```php
$response = $client->recv(2.0);
if ($response === false) {
    throw new RuntimeException($client->errMsg, $client->errCode);
}
if ($response->statusCode === SWOOLE_HTTP_CLIENT_ESTATUS_SERVER_RESET) {
    throw new RuntimeException("Stream {$response->streamId} reset", $response->errCode);
}
var_dump($response->statusCode, $response->headers, $response->trailers);
echo $response->data ?? '';
```

### read()

```php
Swoole\Coroutine\Http2\Client->read(float $timeout = 0): Swoole\Http2\Response|false
```

分段读取响应，超时和失败处理与 `recv()` 相同。`read()` 不要求请求启用 `pipeline`。也可在发送前设置 `$request->usePipelineRead = true`，让 `recv()` 对这个流分段返回。

每次读取可能得到新的对象。后续片段的 `statusCode` 可能为 `0`，`headers` 可能为 `null`。最后一段可以只有尾部字段。用 `pipeline` 判断是否读完，同时处理流重置。多流并发时还须按 `streamId` 分开保存状态。

先停止占用 `9501` 端口的入门服务，再启动 [trailer() 示例服务器](/http_server?id=trailer)。下例只发送一个请求，输出 `one`、`two` 和 `200 2`。

```php
<?php
use Swoole\Coroutine\Http2\Client;
use Swoole\Http2\Request;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9501);
    if (!$client->connect()) {
        throw new RuntimeException($client->errMsg, $client->errCode);
    }
    try {
        $request = new Request();
        $request->usePipelineRead = true;
        $id = $client->send($request);
        if ($id === false) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        $status = 0;
        do {
            $part = $client->recv(2.0);
            if ($part === false) {
                throw new RuntimeException($client->errMsg, $client->errCode);
            }
            if ($part->statusCode < 0) {
                throw new RuntimeException("Stream $id reset", $part->errCode);
            }
            $status = $part->statusCode ?: $status;
            echo $part->data ?? '';
        } while ($part->pipeline);
        echo $status, ' ', $part->trailers['x-count'] ?? '-', PHP_EOL;
    } finally {
        $client->close();
    }
});
```

要改用 `read()`，去掉设置 `usePipelineRead` 的一行，将循环中的 `$client->recv(2.0)` 改为 `$client->read(2.0)`。

### goaway()

```php
Swoole\Coroutine\Http2\Client->goaway(int $error_code = SWOOLE_HTTP2_ERROR_NO_ERROR, string $debug_data = ''): bool
```

向对端发送 GOAWAY。成功返回 `true`，失败返回 `false`。调试数据最多占对端最大帧载荷减去 8 字节，超过时产生警告并返回 `false`。

收到对端的 GOAWAY 后，`serverLastStreamId` 保存对端公布的最后一个流标识。错误码为 `NO_ERROR` 时，客户端等待已接受的流完成。在此期间，新建流返回 `false` 并设置 `SWOOLE_ERROR_SESSION_CLOSING`。超出对端标识的未完成流可返回带 `SWOOLE_HTTP2_ERROR_REFUSED_STREAM` 的重置响应。收到非零错误码时关闭连接。

### ping()

```php
Swoole\Coroutine\Http2\Client->ping(): bool
```

发送 PING 帧。返回 `true` 表示发送成功。该方法不会等待对端确认，也不返回往返时间。未连接时返回 `false`。

### close()

```php
Swoole\Coroutine\Http2\Client->close(): bool
```

关闭连接并丢弃待接收的响应。需要的响应应在关闭前读完。成功返回 `true`。未连接或已关闭时返回 `false`。
