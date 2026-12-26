# Coroutine\Http\Client

This coroutine HTTP/1.1 client supports persistent connections, chunked transfer, form uploads and WebSocket upgrades. For HTTP/2, use [Coroutine\Http2\Client](/coroutine_client/http2_client).

Start the [introductory HTTP server](/start/start_http_server) on `127.0.0.1:9501`. The example prints `Hello Swoole`. WebSocket examples use the [introductory WebSocket server](/start/start_ws_server) on port `9502`.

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

## Properties

### errCode

```php
Swoole\Coroutine\Http\Client->errCode: int
```

On failure, `errCode` can be a system error code or a [Swoole error code](/other/errno). Read `errMsg` for the message. `connected` reports connection state. The associated `Coroutine\Socket` is available as `socket` and can be `null` when disconnected.

Run the short snippets below in a coroutine with the `$client` created above.

```php
if (!$client->get('/')) {
    fprintf(STDERR, "%d %s\n", $client->errCode, $client->errMsg);
}
```

### body

```php
Swoole\Coroutine\Http\Client->body: string
```

Body of the most recent response. It is normally empty when using [write_func](/coroutine_client/http_client?id=write_func) or [download()](/coroutine_client/http_client?id=download).

### statusCode

```php
Swoole\Coroutine\Http\Client->statusCode: int
```

Initially `0`. After an HTTP response it holds the status code, such as `200` or `404`. A failed request may set a [negative value](/coroutine_client/http_client?id=getstatuscode). Check the method result and the HTTP status separately.

## Methods

### __construct()

```php
Swoole\Coroutine\Http\Client->__construct(string $host, int $port = 0, bool $ssl = false)
```

Pass an IP address or host name without a scheme or path. Use `unix:///tmp/http.sock` for a Unix domain socket. TCP port `0` selects `80` for plaintext or `443` for TLS. Construction does not open a connection.

An empty host or invalid TCP port throws `Swoole\Coroutine\Http\Client\Exception` with `EINVAL` or `SWOOLE_ERROR_INVALID_PARAMS`, respectively. Calling the constructor twice throws `Error`.

### set()

```php
Swoole\Coroutine\Http\Client->set(array $settings): bool
```

Configure [timeouts and TLS verification](/coroutine_client/init) and the options below. Returns `true` on success. A non-callable `write_func` or a negative `max_retries` throws `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`.

#### timeout

Timeout in seconds. Connection failure sets `statusCode` to `-1`. An HTTP response timeout sets it to `-2` and closes the connection. See [recv()](/coroutine_client/http_client?id=recv) for WebSocket timeouts.

```php
$client->set(['timeout' => 3.0]);
```

#### collect_stats

Defaults to `false`. When enabled, the client resets `$client->stats` at the start of each request. Failed requests and skipped phases may omit fields. Times are in seconds and sizes in bytes.

| Field | Meaning |
| --- | --- |
| `pretransfer_time`, `starttransfer_time`, `total_time` | Elapsed time until ready to send, first data received and return from the request method. In deferred mode `total_time` excludes the subsequent `recv()` |
| `upload_content_length`, `download_content_length` | Upload length and declared response length. The latter is `-1` without `Content-Length` |
| `size_upload`, `size_download` | Bytes uploaded and downloaded. Download size is measured before decompression |
| `request_size`, `header_size` | Request headers plus body, and received response header size |
| `http_version` | `1` means HTTP/1.0 and `2` means HTTP/1.1 |
| `primary_ip`, `primary_port`, `local_ip`, `local_port` | Peer and local addresses and ports |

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

Defaults to `0`. Values above `255` are capped at `255`. A failed connection can trigger up to `max_retries` additional attempts. Outside deferred mode, a `502` or `503` response can also trigger a retry. Seekable streams rewind to the starting offset of this request. Pipes and other non-seekable streams cannot be replayed. Enable retries only for operations that are safe to repeat.

For example, if a regular GET receives `503` twice with `max_retries` set to `1`, `get()` returns `false`. The status remains `503` and `errCode` can be `0`.

```php
$client->set(['max_retries' => 2]);
```

#### keep_alive

Defaults to `true`. Set it to `false` to close the connection after each ordinary HTTP response. The next request reconnects.

```php
$client->set(['keep_alive' => false]);
```

#### defer

Defaults to `false`. Setting it to `true` is equivalent to calling [setDefer()](/coroutine_client/http_client?id=setdefer). Call `recv()` before sending the next request on that client.

#### websocket_mask

Defaults to `true`. Outgoing WebSocket frames are masked. Keep this enabled when communicating with a standard WebSocket server.

#### websocket_compression

Defaults to `false`. Since `v4.4.12`, builds with zlib can enable this option to negotiate `permessage-deflate` during `upgrade()`. In 6.3.3, `push()` automatically compresses non-empty, unfragmented text and binary messages after negotiation. You can omit `SWOOLE_WEBSOCKET_FLAG_COMPRESS`. See the [compression example](/websocket_server?id=websocket-frame-compression-rfc-7692).

```php
$client->set(['websocket_mask' => true, 'websocket_compression' => true]);
```

#### open_websocket_ping_frame

Defaults to `false` for automatic Ping handling. When enabled, `recv()` returns Ping frames and the application is responsible for replying with Pong.

#### open_websocket_pong_frame

Defaults to `false`. Enable it to receive Pong frames through `recv()`. This example connects to the [introductory WebSocket server](/start/start_ws_server) and consumes the welcome message before sending Ping.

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

Defaults to `false`. Enable it to receive a Close frame sent by the peer. A subsequent read may yield an empty string indicating that the connection has closed.

#### http_compression

Defaults to `true`. When built with compression support, the client adds `Accept-Encoding` unless the request already specifies it. Set this option to `false` to disable automatic insertion.

#### body_decompression

Defaults to `true`. The client decodes one supported content encoding. A response body with multiple encoding layers fails with `SWOOLE_ERROR_HTTP_INVALID_PROTOCOL`. Set this option to `false` to decode the bytes yourself.

#### write_func

Since `v5.1.0`, a callback can consume response chunks without accumulating them in `body`. Automatic decompression runs before the callback. A chunk may contain part of a message or several messages. Returning `false` explicitly aborts reception, closes the connection and makes the request return `false` with `ECANCELED`. Omitting a return value continues reception.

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

For a `200` response with media type `text/event-stream`, the client hands over the socket after receiving the headers when there is no `Content-Length`, `Transfer-Encoding` or content coding and neither `write_func` nor download mode is in use. The body is empty. Read event lines with `$client->socket->recvLine()`. Starting a new request during this handoff returns `false` with `EBUSY`. Close the connection when finished.

### setDefer()

```php
Swoole\Coroutine\Http\Client->setDefer(bool $defer = true): bool
Swoole\Coroutine\Http\Client->getDefer(): bool
```

`setDefer()` enables deferred reception. `get()`, `post()` or `execute()` returns after sending the request. Call `recv()` before reading `statusCode` and `body`. `getDefer()` returns the current setting.

!> While a deferred response is pending, calling `get()`, `post()`, `execute()`, `download()` or `upgrade()` on the same client returns `false` and sets `errCode` to `EBUSY`. You can still call `recv()` for the original request. Reentering these methods while sending a streaming request body throws `Error`. See the [request conflict example](/question/use?id=client-has-already-been-bound-to-another-coroutine).

### setBasicAuth()

```php
Swoole\Coroutine\Http\Client->setBasicAuth(string $username, string $password): void
```

Set HTTP Basic authentication for subsequent requests. Use HTTPS to protect credentials in transit.

### getHeaderOut()

```php
Swoole\Coroutine\Http\Client->getHeaderOut(): false|string
```

Retrieve the outgoing request headers, or `false` if unavailable. Headers may contain credentials.

The last outgoing headers remain available after the connection closes. Avoid logging the complete contents.

### getPeerCert()

```php
Swoole\Coroutine\Http\Client->getPeerCert(): false|string
```

Get the TLS peer certificate as a string, or `false` on failure.

Read the certificate while the TLS connection is open. The method returns `false` after the connection closes.

### getsockname()

```php
Swoole\Coroutine\Http\Client->getsockname(): array|false
Swoole\Coroutine\Http\Client->getpeername(): array|false
```

Get the local and peer addresses respectively. Each method returns an array on success or `false` on failure.

For TCP, the arrays contain `address` and `port`. Both methods return `false` after the connection closes.

### setMethod()

```php
Swoole\Coroutine\Http\Client->setMethod(string $method): bool
```

Set the method for `execute()`. The method and body persist across requests, even after `close()`. Both `get()` and `post()` replace the method. A `get()` can still send the previous body. Use `setData('')` to clear the content or create a fresh client.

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

Supply request headers as a key-value array. The client reuses `requestHeaders` across requests. Each call replaces the previous array.

The client derives `Content-Length` from the body and ignores any length supplied manually. Setting `Transfer-Encoding` throws `ValueError` when sending. A generated HTTP/1 request header block larger than 65536 bytes throws `Swoole\Coroutine\Http\Client\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`.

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

Set cookies for subsequent requests. Values are URL-encoded. Cookies from responses are merged into `cookies`. Calling this method again replaces the entire array, including cookies set by the server.

Sending skips non-string keys and values that convert to an empty string. Each `name=value` pair is limited to 4096 bytes before URL encoding. Exceeding this limit throws `Swoole\Coroutine\Http\Client\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`.

```php
$client->setCookies(['theme' => 'dark', 'tag' => 'a+b']);
```

### setData()

Set the request body. Replace it explicitly when reusing the client for a different payload. Each call replaces the previous body. `post($path, $data)` also replaces it.

```php
/** @param array|string|resource $data */
Swoole\Coroutine\Http\Client->setData($data, ?int $length = null): bool
```

| `$data` | Used alone | With `addFile()` or `addData()` |
| --- | --- | --- |
| `string` | Raw body | String ignored, only upload parts sent |
| `array` | URL-encoded form | Ordinary multipart fields alongside uploads |
| `resource` | Readable PHP stream from its current position | Throws `ValueError` |

#### Stream uploads

Streams are supported since `v6.3.0`. Only streams accept a non-null `$length` in bytes. Omit it to infer the remaining size of a seekable, unfiltered regular file or `php://temp` stream. Specify it for pipes and filtered streams. Zero sends an empty body. Negative lengths raise `ValueError`.

Start the [HTTP example server](/start/start_http_server) on `127.0.0.1:9501` and run this script.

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

The body is `data`. At execution the client captures position and length, sets `Content-Length` and reads at most 64 KiB per block. Omit `Transfer-Encoding`. Close the stream yourself and reposition it before reuse. Early EOF aborts the connection.

Unsupported body types throw `TypeError`. A non-null `$length` with a string or array throws `ValueError`.

### addFile()

```php
Swoole\Coroutine\Http\Client->addFile(string $path, string $name, ?string $type = null, ?string $filename = null, int $offset = 0, int $length = 0): bool
```

Queue a file on disk as a `multipart/form-data` part for the next request. `$name` is the form field name. By default the MIME type is inferred from the extension and the file name is `basename($path)`. Use `post()` to select POST and include form fields.

Offset and length are in bytes. A length of `0` sends the remainder. A missing or empty file, a negative value, an offset at or beyond EOF or a length exceeding the remaining bytes raises a warning and returns `false`. Adding a file returns `true` on success. This local example uploads the script itself and reports its size in bytes.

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

Since `v4.1.0`, upload an in-memory string as a file. The first parameter is named `$path` in reflection and accepts the file contents. The default type is `application/octet-stream` and the file name defaults to `$name`. This prints `uploaded 5 bytes`.

!> In `6.3.3`, reflection marks `$type` and `$filename` as nullable for `addFile()` and `addData()`. Passing `null` explicitly triggers a deprecation notice on PHP 8.3. Omit these arguments to use the defaults.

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

Send a GET request using a path and optional query string. The constructor supplies the host and port. Outside deferred mode the method returns `true` on receiving a response or `false` on failure. Even a `404` response can return `true`.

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

Select POST and replace the previous method and body. With no file parts, arrays are encoded as `application/x-www-form-urlencoded`. Since `v6.3.0`, the body can be a readable stream whose remaining length can be inferred. For an explicit length use [setData()](/coroutine_client/http_client?id=setdata) and `execute()`. Return values follow `get()`.

```php
if ($client->post('/upload', ['a' => '123', 'b' => '456'])) {
    echo $client->body, PHP_EOL; // a=123&b=456
}
```

### upgrade()

```php
Swoole\Coroutine\Http\Client->upgrade(string $path): bool
```

Turn off deferred reception and initiate the WebSocket handshake. Only a `101` response with valid upgrade headers returns `true`. An ordinary HTTP response such as `200` or `403` returns `false`, sets `errCode` to `SWOOLE_ERROR_WEBSOCKET_HANDSHAKE_FAILED` and closes the connection. The status, headers and body remain available.

Connect to the [introductory WebSocket server](/start/start_ws_server), receive its welcome message, then send `hello`. The output is `server: hello`.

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

Send a message after upgrading to WebSocket. Returns `true` on success or `false` on failure. Pass a string or a `WebSocket\Frame` object. Use `WEBSOCKET_OPCODE_BINARY` for binary data.

```php
Swoole\Coroutine\Http\Client->push(mixed $data, int $opcode = SWOOLE_WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): bool
```

The default flags mark a final frame. For fragmented messages omit `FIN` until the final frame.

### recv()

```php
Swoole\Coroutine\Http\Client->recv(float $timeout = 0): bool|Swoole\WebSocket\Frame|string
```

Timeout in seconds. Pass `0` to use the client timeout.

* In deferred mode, `true` means the status, headers and body are available. A failed read or no pending response returns `false`
* In WebSocket mode, a message returns a `WebSocket\Frame`. A peer closing the connection can return an empty string. A timeout returns `false` with `ETIMEDOUT`. The status becomes `-3` and the connection remains usable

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

Send a Ping frame after the handshake. Returns `true` on success or `false` if the connection is closed or sending fails.

### disconnect()

```php
Swoole\Coroutine\Http\Client->disconnect(int $code = SWOOLE_WEBSOCKET_CLOSE_NORMAL, string $reason = ""): bool
```

Send a Close frame and disconnect the WebSocket. The default `$code` is `1000`. Supply an optional `$reason`. Returns `true` on success or `false` on failure.

Before the handshake, both `ping()` and `disconnect()` return `false`. On an upgraded connection, `disconnect()` closes the connection after attempting to send the Close frame, even if sending fails.

### download()

```php
Swoole\Coroutine\Http\Client->download(string $path, string $file, int $offset = 0): bool
```

Write the response body to a local file. Returns `true` on success or `false` on failure. Also check `statusCode`. Writing at offset `0` truncates an existing file. A negative offset raises a warning and returns `false`.

A positive offset selects the local write position. It leaves any trailing old bytes intact and does not add a `Range` header. To resume a download, request a range such as `Range: bytes=1024-` and check for `206` and the expected `Content-Range`. Download to a temporary file and verify it before merging it with the original.

After the download, `downloadFile` returns to `null` and `downloadOffset` to `0`. In deferred mode, call `recv()` before reading the file.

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

Return the current cookie collection, including values set by the application and values decoded from the server response. Use `set_cookie_headers` for duplicate names or raw attributes from the current response.

```php
var_dump($client->set_cookie_headers);
```

### getHeaders()

```php
Swoole\Coroutine\Http\Client->getHeaders(): null|array|false
```

Return response headers. Since `v6.3.0`, names are lowercase and the `lowercase_header` option has been removed. Repeated fields may be arrays.

```php
foreach ((array) ($client->getHeaders()['x-demo'] ?? []) as $value) {
    echo $value, PHP_EOL;
}
```

### getStatusCode()

```php
Swoole\Coroutine\Http\Client->getStatusCode(): false|int
```

Return `statusCode`. Negative values identify the failure stage. Read `errCode` and `errMsg` for details.

| Value | Constant | Meaning |
| --- | --- | --- |
| `-1` | `SWOOLE_HTTP_CLIENT_ESTATUS_CONNECT_FAILED` | Connection failed or timed out |
| `-2` | `SWOOLE_HTTP_CLIENT_ESTATUS_REQUEST_TIMEOUT` | Timed out waiting for an HTTP response |
| `-3` | `SWOOLE_HTTP_CLIENT_ESTATUS_SERVER_RESET` | Receive failure, including a reset, parsing error or cancellation by `write_func` |
| `-4` | `SWOOLE_HTTP_CLIENT_ESTATUS_SEND_FAILED` | Send failure, such as an upload stream ending early |

### getBody()

```php
Swoole\Coroutine\Http\Client->getBody(): false|string
```

Get the most recent response body. An empty string can be a valid body. Check the request result separately.

### close()

```php
Swoole\Coroutine\Http\Client->close(): bool
```

Close the current connection. Returns `true` on success or `false` if there is no open connection. If a failed request has already closed the connection, another `close()` preserves the original error. The next HTTP request can reconnect.

### execute()

```php
Swoole\Coroutine\Http\Client->execute(string $path): bool
```

Send a request with the current method and body. Without an explicit method, the client selects POST when a body is set and GET otherwise. Adding a file alone does not select POST. Return values follow `get()`.

```php
$client->setMethod('POST');
$client->setData('swoole');
if ($client->execute('/upload')) {
    echo $client->getBody(), PHP_EOL; // swoole
}
```

## Functions

These bundled functions in `Swoole\Coroutine\Http` accept a complete URL. The returned `ClientProxy` holds a response snapshot with `getStatusCode()`, `getHeaders()`, `getCookies()` and `getBody()`. Failures can throw `Swoole\Coroutine\Http\Client\Exception`.

The `http_client_driver` library option supports `http_client` (default), `curl` and `stream`. Options vary by driver. The default driver converts non-null data other than arrays to strings. For streaming uploads use [Client->setData()](/coroutine_client/http_client?id=setdata) directly.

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
