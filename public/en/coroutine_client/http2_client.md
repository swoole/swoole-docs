# Coroutine\Http2\Client

Send multiple requests over one HTTP/2 connection. Each `send()` returns a stream ID. Responses can arrive out of order. Match them to requests by `streamId`.

## Example

Start the [introductory HTTP server](/start/start_http_server). The example uses cleartext HTTP/2 and prints `true`, `200` and `Hello Swoole`.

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

## Methods

### __construct()

```php
Swoole\Coroutine\Http2\Client->__construct(string $host, int $port = 80, bool $open_ssl = false)
```

Pass an IP address or host name without a scheme or path. A Unix domain socket such as `unix:///tmp/http.sock` also works. The default port is `80`. For TLS, pass `443` or the target port explicitly. Only an explicit `0` selects `443` or `80` based on `$open_ssl`.

An empty host or invalid TCP port throws `Swoole\Coroutine\Http2\Client\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`. Calling the constructor twice throws `Error`.

### set()

```php
Swoole\Coroutine\Http2\Client->set(array $settings): bool
```

Set [timeouts and TLS verification](/coroutine_client/init) and the response buffer limit for uploads before `connect()`. Returns `true` on success. To change [HTTP/2 protocol defaults](/http_server?id=http2_header_table_size), use [Coroutine::set()](/coroutine/coroutine?id=set) before creating the client.

#### http2_max_buffered_response_bytes

Since `6.3.1`, the client can receive responses on other streams while waiting for flow control credit to upload a request body. This setting limits the total response data buffered during that time. It defaults to `64 MiB` (`67108864` bytes) across all streams and accounts for decompressed data. It does not limit the size of an individual response read normally with `recv()`.

The value must be positive. Otherwise `set()` throws `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`. If the limit is exceeded, `send()` returns `false`, `errCode` is set to `ENOBUFS` and the connection closes. Use `recv()` to retrieve complete responses already queued. Incomplete responses are discarded.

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

Open a connection and send the HTTP/2 connection preface and initial settings. Returns `true` on success or `false` on failure. Calling it again while connected returns `false` with `EISCONN`. Inspect `errCode` and `errMsg` for errors and `connected` for connection state.

### stats()

```php
Swoole\Coroutine\Http2\Client->stats(string $key = ''): array|int|null
```

Omit the argument or pass an empty string for all statistics. Reflection in `6.3.3` reports `array|int`, but an unknown key returns `null`.

| Key | Meaning |
| --- | --- |
| `current_stream_id` | Next client stream ID. Starts at `1` on connection and becomes `3` after opening the first stream |
| `last_stream_id` | Stream ID of the most recently parsed frame. Connection-level frames can have ID `0` |
| `active_stream_num` | Number of streams the client currently tracks |
| `local_settings` | Local settings |
| `remote_settings` | Peer settings, updated as SETTINGS frames arrive |

Both settings arrays contain `header_table_size`, `init_window_size`, `max_concurrent_streams`, `max_frame_size` and `max_header_list_size`.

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

Pass a positive ID from `send()` to check whether the client still tracks the stream. A negative ID returns `false`. The special ID `0` returns `true` when the underlying socket exists. This does not guarantee that a later send will succeed.

### send()

```php
Swoole\Coroutine\Http2\Client->send(Swoole\Http2\Request $request): int|false
```

Returns an odd stream ID starting at `1` on success or `false` on failure. Check the client's `errCode`. Reaching the peer's concurrent stream limit sets `SWOOLE_ERROR_HTTP2_TOO_MANY_STREAMS`. Existing streams can continue. Passing a value other than a `Swoole\Http2\Request` throws `TypeError`.

Each `name=value` cookie pair is limited to 4096 bytes before URL encoding. When the limit is exceeded, `send()` throws `Swoole\Coroutine\Http2\Client\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`.

#### Swoole\Http2\Request

| Property | Default | Usage |
| --- | --- | --- |
| `method` | `'GET'` | Request method. Set it explicitly to `'POST'` for a POST form |
| `path` | `'/'` | Path starting with a slash, optionally including a query |
| `headers`, `cookies` | `null` | Associative arrays of request headers and cookies |
| `data` | `''` | Strings are sent as supplied. Arrays select `application/x-www-form-urlencoded` and set the content type without changing the method |
| `pipeline` | `false` | Keep the request open for subsequent `write()` calls |
| `usePipelineRead` | `false` | Allow `recv()` to return partial responses on this stream |

Send two requests before receiving either response. Collect the responses by stream ID. The introductory server returns `Hello Swoole` and `item=42`.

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

Write a string or URL-encoded array to a stream. Set `$request->pipeline = true` before sending the request. Pass `true` on the last write to finish the **request body**. The response can still be read. Conversely, a stream with an early complete response can still count toward `active_stream_num` until sending finishes.

Returns `true` on success. A negative stream ID returns `false` immediately. On a connected client, writing to an unknown positive stream ID, a stream without `pipeline` or one whose request has ended returns `false` with `EINVAL`. A pending write on the same stream causes `false` with `EBUSY`.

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

By default, receive the next complete response. The timeout is in seconds. A value of `0` uses the socket read timeout. Control frames do not restart the timer during a call. A failure or timeout returns `false`. After an ordinary read timeout you can try again if the connection and stream remain open.

#### Swoole\Http2\Response

| Property | Meaning |
| --- | --- |
| `streamId` | Request stream ID |
| `statusCode`, `errCode` | HTTP status and stream error code. A stream reset can yield a response object with status `-3` and the HTTP/2 error code in `errCode` |
| `headers`, `trailers` | In a complete response, `headers` includes merged trailers. Since `v6.3.0`, `trailers` also exposes them separately and is `null` when absent |
| `cookies`, `set_cookie_headers` | Parsed cookies and raw Set-Cookie fields |
| `data` | Response body or current part. May be `null` |
| `pipeline` | `true` indicates more response parts on this stream |

After a successful `send()`, use this snippet to read a complete response and distinguish receive failures from stream errors.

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

Read a response in parts. Timeouts and failures follow `recv()`. Calling `read()` does not require `pipeline` on the request. Alternatively, set `$request->usePipelineRead = true` before sending to make `recv()` return parts for this stream.

Each read may return a new object. Later parts can have status `0` and `null` headers. The last part may contain only trailers. Check `pipeline` for completion and handle stream resets. With concurrent streams, track state separately by `streamId`.

Stop the introductory server on port `9501` and start the [trailer() example server](/http_server?id=trailer). This single-request example prints `one`, `two` and `200 2`.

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

To use `read()`, remove the `usePipelineRead` assignment and replace `$client->recv(2.0)` in the loop with `$client->read(2.0)`.

### goaway()

```php
Swoole\Coroutine\Http2\Client->goaway(int $error_code = SWOOLE_HTTP2_ERROR_NO_ERROR, string $debug_data = ''): bool
```

Send GOAWAY to the peer. Returns `true` on success or `false` on failure. Debug data is limited to the peer's maximum frame payload minus eight bytes. Exceeding this limit raises a warning and returns `false`.

On receiving GOAWAY, `serverLastStreamId` holds the last stream ID reported by the peer. With `NO_ERROR`, the client waits for accepted streams to finish. Opening a stream during this period returns `false` with `SWOOLE_ERROR_SESSION_CLOSING`. Outstanding streams above that ID can yield reset responses with `SWOOLE_HTTP2_ERROR_REFUSED_STREAM`. A nonzero error closes the connection.

### ping()

```php
Swoole\Coroutine\Http2\Client->ping(): bool
```

Send a PING frame. A return value of `true` means it was sent. This call does not wait for an acknowledgement or measure round-trip time. Returns `false` if disconnected.

### close()

```php
Swoole\Coroutine\Http2\Client->close(): bool
```

Close the connection and discard pending responses. Read any responses you need before closing. Returns `true` on success or `false` if the connection is already closed or has yet to open.
