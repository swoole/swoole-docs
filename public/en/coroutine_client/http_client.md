# Coroutine HTTP/WebSocket Client

The underlying of coroutine version of the `HTTP` client is written in pure `C` without relying on any third-party extension library, with extremely high performance.

* Supports `Http-Chunk`, `Keep-Alive` features, and `form-data` format
* The `HTTP` protocol version is `HTTP/1.1`
* Supports upgrading to a `WebSocket` client
* Support for `gzip` compression format requires dependency on the `zlib` library
* The client only implements core features, it is recommended to use [Saber](https://github.com/swlib/saber) in actual projects
The HTTP examples use the [local HTTP server](/start/start_http_server) on `127.0.0.1:9501`. For `upgrade()`, start the [WebSocket server](/start/start_ws_server) on port `9502` as well.

## Properties
### errCode

Error status code. When `connect/send/recv/close` fails or times out, the value of `Swoole\Coroutine\Http\Client->errCode` will be automatically set.

```php
Swoole\Coroutine\Http\Client->errCode: int
```

The value of `errCode` is equal to `Linux errno`. You can use `socket_strerror` to convert the error code to an error message.

```php
// If connect is refused, the error code is 111
// If it times out, the error code is 110
echo socket_strerror($client->errCode);
```

!> Reference: [Linux Error Code List](/other/errno?id=linux)
### body

Stores the response body of the last request.

```php
Swoole\Coroutine\Http\Client->body: string
```

  * **Example**

```php
use Swoole\Coroutine\Http\Client;
use function Swoole\Coroutine\run;

run(function () {
    $cli = new Client('127.0.0.1', 9501);
    $cli->get('/get');
    echo $cli->body;
    $cli->close();
});
```
### statusCode

HTTP status code, such as 200, 404, etc. If the status code is a negative number, it indicates that there is a connection issue. [Learn more](/coroutine_client/http_client?id=getstatuscode)

```php
Swoole\Coroutine\Http\Client->statusCode: int
```
## Methods
### __construct()

Constructor method.

```php
Swoole\Coroutine\Http\Client->__construct(string $host, int $port = 0, bool $ssl = false)
```

* **Parameters** 

    * **`string $host`**
        * **Function**: Target server host address [can be an IP or domain name, the underlying system automatically performs domain resolution. If it is a local UNIX socket, it should be filled in the format like `unix://tmp/your_file.sock`. If it is a domain name, there is no need to fill in the protocol header `http://` or `https://`]
        * **Default Value**: None
        * **Other Values**: None

    * **`int $port`**
        * **Function**: Target server port
        * **Default Value**: None
        * **Other Values**: None

    * **`bool $ssl`**
        * **Function**: Whether to enable `SSL/TLS` tunnel encryption. If the target server is using HTTPS, the `$ssl` parameter must be set to `true`
        * **Default Value**: `false`
        * **Other Values**: None

* **Example**

```php
use Swoole\Coroutine\Http\Client;
use function Swoole\Coroutine\run;

run(function () {
    $client = new Client('127.0.0.1', 9501);
    $client->setHeaders([
        'Host' => 'localhost',
        'User-Agent' => 'Chrome/49.0.2587.3',
        'Accept' => 'text/html,application/xhtml+xml,application/xml',
        'Accept-Encoding' => 'gzip',
    ]);
    $client->set(['timeout' => 1]);
    $client->get('/index.php');
    echo $client->body;
    $client->close();
});
```
### set()

```php
Swoole\Coroutine\Http\Client->set(array $settings): bool
```

Configure [timeouts and TLS verification](/coroutine_client/init) along with the following HTTP/WebSocket options. Returns `true` on success. A non-callable `write_func` or negative `max_retries` raises `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`.

#### Extra Options
##### Timeout Control

Set the `timeout` option to enable HTTP request timeout detection. The unit is in seconds, with support for milliseconds as the smallest granularity.

```php
$http->set(['timeout' => 3.0]);
```

- If the connection times out or the server closes the connection, the `statusCode` will be set to `-1`.
- If the server fails to respond within the specified time, the request times out, and the `statusCode` will be set to `-2`.
- After a request times out, the underlying connection will be automatically severed.
- Refer to the [client timeout rules](/coroutine_client/init?id=timeout-rules)
##### collect_stats

Defaults to `false`. When enabled, the client resets `$client->stats` at the start of each request. Read the array after the request completes. Some fields may be missing if a request fails or skips a phase.

| Field | Meaning |
| --- | --- |
| `pretransfer_time`, `starttransfer_time`, `total_time` | Seconds from the start of the request until it is ready to send, receives the first data and finishes, respectively |
| `size_upload`, `size_download` | Bytes uploaded and downloaded in the message bodies |
| `request_size`, `header_size` | Bytes sent in the request including headers and body, and bytes received in response headers |
| `primary_ip`, `primary_port`, `local_ip`, `local_port` | Remote and local addresses and ports |

Start the [sample HTTP server](/start/start_http_server) before running this script.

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

##### max_retries

Defaults to `0` (no retries). Negative values throw an exception. Values above `255` are capped at `255`. A failed connection attempt can be retried up to `max_retries` times.

* In normal mode, a `502` or `503` response can trigger a new request. With [setDefer()](/coroutine_client/http_client?id=setdefer), response status codes do not trigger automatic retries.
* Before replaying a stream body, the client seeks back to its original offset. Non-seekable streams such as pipes are never replayed. Enable retries only for operations that can safely run more than once.

```php
$http->set(['max_retries' => 2]);
```

##### keep_alive

Set the `keep_alive` option to enable or disable HTTP persistent connections.

```php
$http->set(['keep_alive' => false]);
```
##### websocket_mask

> Due to RFC regulations, this configuration is enabled by default starting from v4.4.0, but it may lead to performance loss. If the server side does not have strict requirements, it can be set to false to disable it.

Enables or disables masking for the `WebSocket` client. It is enabled by default. When enabled, masking is applied to the data sent by the WebSocket client for data transformation.

```php
$http->set(['websocket_mask' => false]);
```
##### websocket_compression

> Requires `v4.4.12` or higher version

When set to `true`, **allows** frames to be compressed using zlib. Whether compression can actually be performed depends on whether the server can handle compression (determined by handshake information, see `RFC-7692`).

To actually compress a specific frame, it is necessary to use the `SWOOLE_WEBSOCKET_FLAG_COMPRESS` flag parameter. For specific usage methods, [see this section](/websocket_server?id=websocket-frame-compression-rfc-7692)

```php
$http->set(['websocket_compression' => true]);
```
##### http_compression

Defaults to `true`. When compression support is compiled in and the request omits `Accept-Encoding`, the client adds the header to advertise supported encodings. Set this option to `false` to suppress automatic insertion. The separate `body_decompression` option controls response decoding and defaults to `true`.

##### write_func

If the callback returns exactly `false`, the client stops receiving the body, closes the connection and returns `false` from the request with `errCode` set to `ECANCELED`. A callback with no return value continues receiving.

Since `v5.1.0`, a callback can handle the response body in chunks. Each `$data` contains the bytes received in this chunk, which may span message or line boundaries. With this callback, the client no longer accumulates the body in `$client->body`.

```php
<?php
Swoole\Coroutine\run(function () {
    $client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
    $client->set(['write_func' => function ($client, string $data) {
        echo $data;
    }]);
    $client->get('/');
    $client->close();
});
```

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

### getPeerCert()

```php
Swoole\Coroutine\Http\Client->getPeerCert(): false|string
```

Get the TLS peer certificate as a string, or `false` on failure.

### getsockname()

```php
Swoole\Coroutine\Http\Client->getsockname(): array|false
Swoole\Coroutine\Http\Client->getpeername(): array|false
```

Get the local and peer addresses respectively. Each method returns an array on success or `false` on failure.

### setMethod()

Set the request method. It is only valid for the current request, and the method setting will be cleared immediately after sending the request.

```php
Swoole\Coroutine\Http\Client->setMethod(string $method): bool
```

  * **Parameters** 

    * **`string $method`**
      * **Functionality**: Set the method 
      * **Default value**: None
      * **Other values**: None

      !> It must be a method name that complies with the `HTTP` standard. If the `$method` is set incorrectly, the request may be rejected by the `HTTP` server.

  * **Example**

```php
$http->setMethod("PUT");
```
### setHeaders()

Set HTTP request headers.

```php
Swoole\Coroutine\Http\Client->setHeaders(array $headers): bool
```

  * **Parameters**

    * **`array $headers`**
      * **Functionality**: Set the request headers. [Must be an associative array, the underlying logic will automatically convert it to the correct format `$key`: `$value` of the HTTP standard header format.]
      * **Default Value**: None
      * **Other Values**: None

!> The `HTTP` headers set by `setHeaders` are permanently valid for each request during the lifetime of the `Coroutine\Http\Client` object. Re-calling `setHeaders` will override the previous settings.
### setCookies()

Sets `Cookie`, the value will be `urlencode` encoded. If you want to keep the original information, please use `setHeaders` to set a `header` named `Cookie` by yourself.

```php
Swoole\Coroutine\Http\Client->setCookies(array $cookies): bool
```

  * **Parameters** 

    * **`array $cookies`**
      * **Description**: Set `COOKIE` [must be an associative array of key-value pairs]
      * **Default**: None
      * **Other values**: None

!> - The set `COOKIE` will be continuously saved during the client object's lifetime  
- `COOKIE`s set by the server will be merged into the `cookies` array, and you can read the current `HTTP` client's `COOKIE` information by accessing the `$client->cookies` property  
- Repeated calls to the `setCookies` method will overwrite the current `Cookies` state, which will discard previously set server-side `COOKIE`s as well as previously set `COOKIE`s.
### setData()

Set the next request body. Each call replaces the previous body. `post($path, $data)` also replaces it.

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

### addFile()

Add a POST file.

!> When using `addFile`, the `Content-Type` of `POST` will automatically change to `form-data`. `addFile` is based on `sendfile` at the underlying level and can support asynchronous sending of very large files.

```php
Swoole\Coroutine\Http\Client->addFile(string $path, string $name, ?string $type = null, ?string $filename = null, int $offset = 0, int $length = 0): bool
```

  * **Parameters** 

    * **`string $path`**
      * **Purpose**: Path of the file. [Required parameter, cannot be an empty file or a non-existent file]
      * **Default value**: None
      * **Other values**: None

    * **`string $name`**
      * **Purpose**: Name of the form. [Required parameter, the key in the `FILES` parameter]
      * **Default value**: None
      * **Other values**: None

    * **`string $type`**
      * **Purpose**: MIME type of the file. [Optional parameter, the underlying system will automatically infer based on the file extension]
      * **Default value**: None
      * **Other values**: None

    * **`string $filename`**
      * **Purpose**: Name of the file. [Optional parameter]
      * **Default value**: `basename($path)`
      * **Other values**: None

    * **`int $offset`**
      * **Purpose**: Offset of uploading the file. [Optional parameter, can specify to start transmitting data from the middle of the file. This feature can be used to support resume transmission.]
      * **Default value**: None
      * **Other values**: None

    * **`int $length`**
      * **Purpose**: Size of the data to send. [Optional parameter]
      * **Default value**: Default to the size of the entire file
      * **Other values**: None

  * **Example**

```php
use Swoole\Coroutine\Http\Client;
use function Swoole\Coroutine\run;

run(function () {
    $cli = new Client('127.0.0.1', 9501);
    $cli->setHeaders([
        'Host' => '127.0.0.1:9501'
    ]);
    $cli->set(['timeout' => 2.0]);
    $cli->addFile(__FILE__, 'file1', 'text/plain');
    $cli->post('/post', ['foo' => 'bar']);
    echo $cli->body;
    $cli->close();
});
```
### addData()

Build the content of the uploaded file using a string.

!> `addData` is available in version `v4.1.0` and above

```php
Swoole\Coroutine\Http\Client->addData(string $path, string $name, ?string $type = null, ?string $filename = null): bool
```

  * **Parameters** 

    * **`string $path`**
      * **Function**: Data content【Required parameter, maximum length should not exceed [buffer_output_size](/server/setting?id=buffer_output_size)】
      * **Default value**: None
      * **Other values**: None

    * **`string $name`**
      * **Function**: Name of the form【Required parameter, `key` in `$_FILES` parameters】
      * **Default value**: None
      * **Other values**: None

    * **`string $type`**
      * **Function**: MIME format of the file【Optional parameter, defaults to `application/octet-stream`】
      * **Default value**: None
      * **Other values**: None

    * **`string $filename`**
      * **Function**: File name【Optional parameter, defaults to `$name`】
      * **Default value**: None
      * **Other values**: None

  * **Example**

```php
use Swoole\Coroutine\Http\Client;
use function Swoole\Coroutine\run;

run(function () {
    $client = new Client('127.0.0.1', 9501);
    $client->setHeaders([
        'Host' => '127.0.0.1:9501'
    ]);
    $client->set(['timeout' => 2.0]);
    $client->addData('hello', 'file1', 'text/plain');
    $client->post('/post', ['foo' => 'bar']);
    echo $client->body;
    $client->close();
});
```
### get()

Initiate a GET request.

```php
Swoole\Coroutine\Http\Client->get(string $path): bool
```

  * **Parameters** 

    * **`string $path`**
      * **Function**: Set the URL path [e.g. `/index.html`, note that you cannot pass `http://domain` here]
      * **Default**: None
      * **Other values**: None

  * **Example**

```php
use Swoole\Coroutine\Http\Client;
use function Swoole\Coroutine\run;

run(function () {
    $client = new Client('127.0.0.1', 9501);
    $client->setHeaders([
        'Host' => 'localhost',
        'User-Agent' => 'Chrome/49.0.2587.3',
        'Accept' => 'text/html,application/xhtml+xml,application/xml',
        'Accept-Encoding' => 'gzip',
    ]);
    $client->get('/index.php');
    echo $client->body;
    $client->close();
});
```

!> Using `get` will ignore the request method set by `setMethod` and force the use of `GET`.
### post()

Since `v6.3.0` you can pass a stream with a known remaining length. Use [setData()](/coroutine_client/http_client?id=setdata) and `execute()` for an explicit byte count.

Initiate a POST request.

```php
Swoole\Coroutine\Http\Client->post(string $path, mixed $data): bool
```

  * **Parameters** 

    * **`string $path`**
      * **Description**：Set the URL path 【such as `/index.html`, Note that you cannot pass `http://domain` here】
      * **Default value**：None
      * **Other values**：None

    * **`mixed $data`**
      * **Description**：The body data of the request
      * **Default value**：None
      * **Other values**：None

      !> If `$data` is an array, the underlying system will automatically package it as `x-www-form-urlencoded` format of POST content and set `Content-Type` as `application/x-www-form-urlencoded`.

  * **Note**

    !> Using `post` will ignore the request method set by `setMethod` and forcibly use `POST`.

  * **Example**

```php
use Swoole\Coroutine\Http\Client;
use function Swoole\Coroutine\run;

run(function () {
    $client = new Client('127.0.0.1', 9501);
    $client->post('/upload', ['a' => '123', 'b' => '456']);
    echo $client->body;
    $client->close();
});
```
### upgrade()

Upgrade to a `WebSocket` connection.

```php
Swoole\Coroutine\Http\Client->upgrade(string $path): bool
```

  * **Parameters** 

    * **`string $path`**
      * **Function** : Set the `URL` path [such as `/`, note that you cannot pass in `http://domain` here]
      * **Default Value** : None
      * **Other Values** : None

  * **Tips**

    * In some cases, although the request is successful and `upgrade` returns `true`, the server did not set the HTTP status code to `101`, but rather `200` or `403`, indicating that the server refused the handshake request.
    * After a successful WebSocket handshake, you can use the `push` method to push messages to the server side, and you can also call `recv` to receive messages.
    * `upgrade` will trigger a [coroutine scheduling](/coroutine?id=coroutine-scheduling).

  * **Example**

```php
<?php
use Swoole\Coroutine\Http\Client;

Swoole\Coroutine\run(function () {
    $client = new Client('127.0.0.1', 9502);
    try {
        if (!$client->upgrade('/')) {
            throw new RuntimeException('Handshake failed');
        }
        $welcome = $client->recv(2.0);
        if (!$welcome || !$client->push('hello')) {
            return;
        }
        $reply = $client->recv(2.0);
        if ($reply) {
            echo $reply->data, PHP_EOL;
        }
    } finally {
        $client->close();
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

`$timeout` is in seconds. Pass `0` to use the client timeout.

* In deferred HTTP mode, `true` means the response is ready. Read `statusCode`, `headers` and `body`. On `false` inspect `errCode`
* After a WebSocket upgrade, a message returns a `Frame`. A peer closing the connection can return an empty string. A failed read returns `false`

Run this example inside a coroutine with the [introductory HTTP server](/start/start_http_server) running.

```php
$client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
$client->setDefer();
if ($client->get('/') && $client->recv(2.0)) {
    echo $client->body;
}
$client->close();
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

### download()

Download files via HTTP.

!> The difference between `download` and `get` methods is that `download` will write the received data to the disk instead of concatenating the HTTP body in memory. Therefore, `download` uses a small amount of memory to complete the download of very large files.

```php
Swoole\Coroutine\Http\Client->download(string $path, string $file, int $offset = 0): bool
```

  * **Parameters** 

    * **`string $path`**
      * **Function**: Set the URL path.
      * **Default value**: None.
      * **Other values**: None.

    * **`string $file`**
      * **Function**: Specify the file path to write the downloaded content to [will be automatically written to the `downloadFile` property].
      * **Default value**: None.
      * **Other values**: None.

    * **`int $offset`**
      * **Function**: Specify the offset for writing to the file [this option can be used to support resumable downloads, can be combined with the `Range: bytes=$offset` HTTP header].
      * **Default value**: None.
      * **Other values**: None.

      !> When `$offset` is `0`, if the file already exists, the underlying system will automatically empty this file.

  * **Return Value**

    * Returns `true` on success.
    * Returns `false` on failure to open the file or failure of `fseek()` by the underlying system.

  * **Example**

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

Get the content of the `cookie` from the `HTTP` response.

```php
Swoole\Coroutine\Http\Client->getCookies(): null|array|false
```

!> The cookie information will be decoded using urldecode. To get the original cookie information, please parse it yourself according to the following text.
#### Get the duplicate `Cookie` or original `Cookie` headers

```php
var_dump($client->set_cookie_headers);
````

### getHeaders()

Get response headers as `array|false|null`. Since `v6.3.0` header names are always lowercase. Use `$client->headers['content-type'] ?? null` and remove the old `lowercase_header` option.

```php
Swoole\Coroutine\Http\Client->getHeaders(): null|array|false
```

`body_decompression` defaults to enabled and decodes one supported content coding. Multiple codings on a response with a body fail with `SWOOLE_ERROR_HTTP_INVALID_PROTOCOL`. Disable this option before the request to handle decoding yourself.

### getStatusCode()

Get the status code of the HTTP response.

```php
Swoole\Coroutine\Http\Client->getStatusCode(): false|int
```

  * **Hints**

    * **If the status code is negative, it indicates a connection issue.**

Status Code | Constant Corresponding to version 4.2.10 and above | Description
---|---|---
-1 | SWOOLE_HTTP_CLIENT_ESTATUS_CONNECT_FAILED | Connection timeout, the server is not listening on the port or there is a network failure, you can read $errCode to get the specific network error code
-2 | SWOOLE_HTTP_CLIENT_ESTATUS_REQUEST_TIMEOUT | Request timeout, the server did not return a response within the specified timeout time
-3 | SWOOLE_HTTP_CLIENT_ESTATUS_SERVER_RESET | After the client's request is sent, the server forcefully disconnects the connection
-4 | SWOOLE_HTTP_CLIENT_ESTATUS_SEND_FAILED | Client send failed (this constant is available in Swoole version >= `v4.5.9`, for versions less than this, please use the status code)
### getBody()

Get the body content of the HTTP response.

```php
Swoole\Coroutine\Http\Client->getBody(): false|string
```
### close()

Close the connection.

```php
Swoole\Coroutine\Http\Client->close(): bool
```

!> After calling `close`, if you call methods like `get`, `post` again, Swoole will help you reconnect to the server.
### execute()

A lower-level `HTTP` request method that requires calling interfaces such as [setMethod](/coroutine_client/http_client?id=setmethod) and [setData](/coroutine_client/http_client?id=setdata) in the code to set the request method and data.

```php
Swoole\Coroutine\Http\Client->execute(string $path): bool
```

* **Example**

```php
use Swoole\Coroutine\Http\Client;
use function Swoole\Coroutine\run;

run(function () {
    $httpClient = new Client('127.0.0.1', 9501);
    $httpClient->setMethod('POST');
    $httpClient->setData('swoole');
    $status = $httpClient->execute('/upload');
    var_dump($status);
    var_dump($httpClient->getBody());
});
```
## Functions

The bundled library provides these functions in the `Swoole\Coroutine\Http` namespace. They return a `ClientProxy` object and can throw `Swoole\Coroutine\Http\Client\Exception` on failure.

### request()

Specify the request method and pass the body in `$data`.

```php
function request(string $url, string $method, mixed $data = null, ?array $options = null, ?array $headers = null, ?array $cookies = null): ClientProxy
```

### post()

```php
function post(string $url, mixed $data, ?array $options = null, ?array $headers = null, ?array $cookies = null): ClientProxy
```

### get()

```php
function get(string $url, ?array $options = null, ?array $headers = null, ?array $cookies = null): ClientProxy
```

### Usage example

Start the [introductory HTTP server](/start/start_http_server) first.

```php
use function Swoole\Coroutine\Http\get;

Swoole\Coroutine\run(function () {
    $result = get('http://127.0.0.1:9501/');
    echo $result->getBody();
});
```
