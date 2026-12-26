# Http\Server

`Http\Server` extends [Server](/server/init). This server listens on `127.0.0.1:9501` and returns one line of text per request. Save the example as `server.php`, run `php server.php`, then run `curl http://127.0.0.1:9501/` in another terminal.

```php
<?php
$http = new Swoole\Http\Server('127.0.0.1', 9501);
$http->set(['worker_num' => 1]);
$http->on('request', function ($request, $response) {
    $response->header('Content-Type', 'text/plain');
    $response->end("Hello Swoole\n");
});
$http->start();
```

To enable [HTTP/2](/http_server?id=open_http2_protocol), set `open_http2_protocol` to `true`. In this TLS configuration snippet, `$ssl_dir` is the certificate directory.

```php
$server = new Swoole\Http\Server("127.0.0.1", 9501, SWOOLE_PROCESS, SWOOLE_SOCK_TCP | SWOOLE_SSL);
$server->set([
    'ssl_cert_file' => $ssl_dir . '/ssl.crt',
    'ssl_key_file' => $ssl_dir . '/ssl.key',
    'open_http2_protocol' => true,
]);
```

**Nginx reverse proxy**

To forward requests via Nginx, add the following configuration inside the existing `http` block.

```nginx
server {
    listen 127.0.0.1:8080;
    server_name swoole.test;

    location / {
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

        proxy_pass http://127.0.0.1:9501;
    }
}
```

Start the PHP server above and load this configuration, then test the proxy with `curl -H "Host: swoole.test" http://127.0.0.1:8080/`.

Use `$request->header['x-real-ip']` as the client address only when a trusted reverse proxy overwrites `X-Real-IP`.

## Methods

### on()

Register the request handler before `start()`. For each complete HTTP request, the server calls `onRequest` with a [Request](/http_server?id=swoolehttprequest) and a [Response](/http_server?id=swoolehttpresponse).

```php
$http->on('request', function (Swoole\Http\Request $request, Swoole\Http\Response $response) {
    $response->end('Hello Swoole');
});
```

[onConnect](/server/events?id=onconnect) runs once per connection. A client that keeps its connection open can trigger `onRequest` many times. The HTTP parser handles incoming data on this port and passes requests to `onRequest`.

### start()

```php
Swoole\Http\Server->start(): bool
```

Start the server and accept requests. See [Server->start()](/server/methods?id=start) for process modes and startup behavior.

## Swoole\Http\Request

`$request->fd` identifies the connection. HTTP/2 multiplexes streams on a connection, and `$request->streamId` identifies the current stream. It is `0` for HTTP/1. A standalone [Request::create()](/http_server?id=create) has no associated client connection.

Array properties may be `null` until populated. Use `$request->get['page'] ?? 1` for an optional field. Place snippets that use `$request` or `$response` in the `onRequest` callback. Both `echo` and `var_dump()` write to the worker’s standard output. Use [end()](/http_server?id=end) to send a response to the client.

### header

```php
Swoole\Http\Request->header: ?array
```

Header names are lowercased. Repeated fields may be arrays. Handle missing, single and multiple values when reading a header. Numeric keys follow PHP array rules. For example, `'123'` becomes the integer `123` while `'0123'` remains a string.

```php
<?php
$request = Swoole\Http\Request::create();
$request->parse("GET / HTTP/1.1\r\nHost: localhost\r\n"
    . "X-Tag: one\r\nX-Tag: two\r\n\r\n");
foreach ((array) ($request->header['x-tag'] ?? []) as $tag) {
    echo $tag, PHP_EOL;
}
```

### trailer :id=request-trailer

`$request->trailer` holds HTTP/2 request trailers. Repeated fields can be arrays. Trailers leave `header` unchanged and do not trigger another round of cookie or body parsing. The HTTP/1 parser ignores request trailers and leaves this property `null`.

### server

```php
Swoole\Http\Request->server: ?array
```

Keys are lowercase. Standalone parsing provides request metadata and parsing times. The server supplies connection details such as addresses and ports.

| Key | Meaning |
| --- | --- |
| `request_method` | Uppercase method name. `QUERY` is supported since `v6.3.0` |
| `request_uri` | Original path without the query string |
| `path_info` | Decoded path |
| `query_string` | Query string without `?`. The key may be absent if there is no query |
| `request_time` | Unix timestamp in seconds when the worker processes the request |
| `request_time_float` | Unix timestamp in seconds, including the fractional part |
| `master_time` | Time of the last read on the connection, in seconds |
| `server_protocol` | `HTTP/1.0`, `HTTP/1.1` or `HTTP/2` |
| `server_addr`, `server_port` | Local address and port |
| `remote_addr`, `remote_port` | Peer address and port |

```php
echo $request->server['request_method'];
```

This example runs without a server. For `QUERY`, the query parameters go into `get` and the URL-encoded form body goes into `post`.

```php
<?php
$request = Swoole\Http\Request::create();
$request->parse("QUERY /a%20b?page=2 HTTP/1.1\r\nHost: localhost\r\n"
    . "Content-Type: application/x-www-form-urlencoded\r\nContent-Length: 7\r\n\r\n"
    . "hello=3");
echo $request->server['request_uri'], PHP_EOL; // /a%20b
echo $request->server['path_info'], PHP_EOL;   // /a b
echo $request->get['page'], PHP_EOL;           // 2
echo $request->post['hello'], PHP_EOL;         // 3
```

### get

```php
Swoole\Http\Request->get: ?array
```

Parsed query parameters are available for any request method. For example, request `/?hello=123`.

```php
echo $request->get['hello'] ?? 'guest', PHP_EOL;
var_dump($request->get ?? []);
```

PHP applies `max_input_vars` separately to query parameters, URL-encoded form fields and cookies. Exceeding the limit raises a warning and omits excess fields from the corresponding array.

### post

```php
Swoole\Http\Request->post: ?array
```

Form fields. Enable [http_parse_post](/http_server?id=http_parse_post) to parse `application/x-www-form-urlencoded` bodies. Use [getContent()](/http_server?id=getcontent) for JSON and other formats. [package_max_length](/server/setting?id=package_max_length) limits request size. See [upload_max_filesize](/http_server?id=upload_max_filesize) for large uploads.

```php
echo $request->post['hello'] ?? '', PHP_EOL;
```

### cookie

```php
Swoole\Http\Request->cookie: ?array
```

With [http_parse_cookie](/http_server?id=http_parse_cookie) enabled, `cookie` contains decoded values. The original Cookie header remains available in `$request->header['cookie']`.

```php
echo $request->cookie['username'] ?? 'guest', PHP_EOL;
```

### files

```php
Swoole\Http\Request->files: ?array
```

Files uploaded via `multipart/form-data` are indexed by field name. Each file has `name`, `type`, `tmp_name`, `error` and `size`. [http_parse_files](/http_server?id=http_parse_files) controls the layout for nested fields.

Check the upload result and file size in `onRequest`. This handler accepts a file named `avatar` up to 128 KiB and returns its size in bytes.

```php
$file = $request->files['avatar'] ?? null;
if (!$file || $file['error'] !== UPLOAD_ERR_OK) {
    $response->status(400);
    $response->end('Missing upload');
    return;
}
if ($file['size'] > 128 * 1024) {
    $response->status(413);
    $response->end('File too large');
    return;
}
$response->end((string) $file['size']);
```

`$request->tmpfiles` lists temporary upload paths. The request object cleans up temporary files on destruction. To keep a file, call `move_uploaded_file()` before then.

### getContent()

```php
Swoole\Http\Request->getContent(): string|false
```

Read the request body. `getContent()` is available since `v4.5.0` and has the alias `rawContent()`. It supports HTTP/1 and HTTP/2. Chunked bodies are reassembled. An empty body returns an empty string. An invalid context returns `false`. For preprocessed large uploads, read files through `files`.

### getData()

```php
Swoole\Http\Request->getData(): string|false
```

Read the HTTP/1 request including the request line, headers and body. HTTP/2 raises a warning and returns `false`. An invalid context returns `false`.

### create()

```php
Swoole\Http\Request::create(array $options = []): Swoole\Http\Request
```

Since `4.6.0` you can parse HTTP/1 requests independently of a server. Each object parses one request. These options belong to `Request::create()` and some names differ from those accepted by the server's `set()` method.

| Option | Default | Purpose |
| --- | --- | --- |
| `parse_cookie` | `true` | Populate `$request->cookie` |
| `parse_body` | `true` | Parse URL-encoded forms. The body remains readable via `getContent()` when disabled |
| `parse_files` | `true` | Use the PHP `$_FILES` layout for nested fields. The default differs from [http_parse_files](/http_server?id=http_parse_files) |
| `upload_tmp_dir` | `sys_get_temp_dir()` | Directory for temporary uploads |
| `enable_compression` | Build dependent | Enabled when compiled with compression support |
| `compression_level` | `1` | Compression level. Negative values become `0` |
| `websocket_compression` | `false` | WebSocket compression negotiation. Requires zlib |

### parse()

```php
Swoole\Http\Request->parse(string $data): int|false
```

Returns the number of bytes consumed from this call's `$data`. Returns `false` if the request context is unavailable or the request has already completed. Test for failure with `=== false` and check [isCompleted()](/http_server?id=iscompleted) for completion.

One read can include bytes from the next request. Pass the unconsumed suffix to a new request object. `getData()` contains only the current raw request and `getContent()` returns its body.

### isCompleted()

```php
Swoole\Http\Request->isCompleted(): bool
```

Returns `true` once a complete request has been parsed, or `false` for incomplete data or an unavailable context. The first request below arrives in two parts. The second part also contains a complete GET request.

```php
<?php
use Swoole\Http\Request;

$request = Request::create(['parse_cookie' => false]);
$head = "POST /first HTTP/1.1\r\nHost: localhost\r\n"
    . "Cookie: theme=dark\r\nContent-Length: 5\r\n\r\n";
$request->parse($head . 'hel');
var_dump($request->isCompleted()); // bool(false)

$data = "loGET /next HTTP/1.1\r\nHost: localhost\r\n\r\n";
$used = $request->parse($data);
if ($used === false || !$request->isCompleted()) {
    throw new RuntimeException('Incomplete request');
}
var_dump($used, $request->getContent(), $request->cookie); // 2, "hello", NULL

$next = Request::create();
$next->parse(substr($data, $used));
echo $next->server['request_uri'], PHP_EOL; // /next
```

### getMethod()

```php
Swoole\Http\Request->getMethod(): string|false
```

Available since `v4.6.2`. Returns the uppercase method name or `false` for an invalid context.

```php
var_dump($request->server['request_method']);
var_dump($request->getMethod());
```

## Swoole\Http\Response

In `onRequest`, set the status and headers, then call [end()](/http_server?id=end) or [sendfile()](/http_server?id=sendfile) to finish the response. `$response->fd` identifies the connection. The `header`, `cookie` and `trailer` arrays are created on demand or by `initHeader()`. See the [coroutine WebSocket server](/coroutine/ws_server?id=upgrade) for upgrade and messaging methods.

!> If the object is destroyed before headers are sent and the response is still attached to an available connection, Swoole tries to finish it. This path uses `500` if no status was set. Finish responses explicitly.

### header() :id=setheader

Set a header before sending the body. The alias is `setHeader()`. Returns `true` on success or `false` on failure.

```php
Swoole\Http\Response->header(string $key, string|array|\Stringable $value, bool $format = true): bool
```

Pass an array for multiple values under the same name. Since `v6.3.0` the value can also be a `Stringable` object. `$format` controls header name formatting.

Field names are limited to 127 bytes. Longer names raise a warning and return `false`. With default formatting, HTTP/2 field names are lowercased.

```php
$response->header('Content-Type', 'text/plain');
$response->header('Link', ['</a.css>; rel=preload; as=style', '</b.js>; rel=preload; as=script']);
```

### initHeader()

```php
Swoole\Http\Response->initHeader(): bool
```

Initialize the response’s `header`, `cookie` and `trailer` arrays. Returns `true` on success or `false` if the response context is unavailable. Existing fields are preserved.

### ping()

```php
Swoole\Http\Response->ping(string $data = ''): bool
```

Send a PING frame over HTTP/2. Returns `true` on success or `false` on failure. In `6.3.3`, HTTP/2 always sends eight zero bytes. Only [WebSocket Ping](/coroutine/ws_server?id=ping) uses `$data`. A regular HTTP/1 request raises a warning and returns `false`.

### goaway()

```php
Swoole\Http\Response->goaway(int $error_code = SWOOLE_HTTP2_ERROR_NO_ERROR, string $debug_data = ''): bool
```

Send an HTTP/2 GOAWAY frame to stop the peer opening new streams while existing streams finish. Returns `true` on success or `false` on failure. The frame carries the last processed stream ID and the error code. The maximum `$debug_data` length is the peer's maximum frame payload minus eight bytes. Exceeding it raises a warning and returns `false`, as does a regular HTTP/1 request.

### trailer()

```php
Swoole\Http\Response->trailer(string $key, string $value): bool
```

Set a response trailer before `end()`. Names are lowercased. The last value for a name wins. Returns `true` on success. A name longer than 127 bytes raises a warning and returns `false`.

* HTTP/1.1 requires chunked transfer via [write()](/http_server?id=write). Declare names in the `Trailer` header before the first write. A fixed-length response sent with `end($body)` alone omits trailers
* HTTP/2 sends trailers in a final HEADERS frame. To read incoming trailers, see [Request->trailer](/http_server?id=request-trailer)

This server sends two lines and the trailer `x-count: 2` over both protocols.

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1, 'open_http2_protocol' => true]);
$server->on('request', function ($request, $response) {
    $response->header('Content-Type', 'text/plain');
    if ($request->streamId === 0) {
        $response->header('Trailer', 'X-Count');
    } else {
        $response->ping();
    }
    if (!$response->write("one\n")) {
        return;
    }
    $response->trailer('X-Count', '2');
    $response->end("two\n");
});
$server->start();
```

Run these requests in another terminal. The second command requires curl with HTTP/2 support.

```shell
curl --http1.1 -i http://127.0.0.1:9501/
curl --http2-prior-knowledge -i http://127.0.0.1:9501/
```

### cookie()

```php
Swoole\Http\Response->cookie(Swoole\Http\Cookie|string $name_or_object, string $value = '', int $expires = 0, string $path = '/', string $domain = '', bool $secure = false, bool $httponly = false, string $samesite = '', string $priority = '', bool $partitioned = false): bool
```

Add a `Set-Cookie` header before sending the response headers. Alias `setCookie()`. Returns `true` on success or `false` on failure. Supply a name and value, or a configured `Cookie` object as the only argument.

* `$expires` is a Unix timestamp. `0` creates a session cookie. `$path` and `$domain` determine the scope
* `$secure` requires a secure connection and `$httponly` restricts script access. `$samesite`, `$priority` and `$partitioned` set the corresponding cookie attributes. Set `Secure` when using `Partitioned`

```php
$cookie = (new Swoole\Http\Cookie())
    ->withName('theme')
    ->withValue('dark')
    ->withPath('/')
    ->withHttpOnly(true)
    ->withSameSite('Lax');
$response->cookie($cookie);
$response->end('ok');
```

### rawCookie()

```php
Swoole\Http\Response->rawcookie(Swoole\Http\Cookie|string $name_or_object, string $value = '', int $expires = 0, string $path = '/', string $domain = '', bool $secure = false, bool $httponly = false, string $samesite = '', string $priority = '', bool $partitioned = false): bool
```

Alias `setRawCookie()`. With a string name, the value is sent without URL encoding. A `Cookie` object uses its own encoding setting. 6.3.3 registers this method with the same parameter metadata as `cookie()`. Use `name_or_object` for the named argument.

### Cookie object :id=cookie-object

```php
Swoole\Http\Cookie->__construct(bool $encode = true)
Swoole\Http\Cookie->withName(string $name): Swoole\Http\Cookie
Swoole\Http\Cookie->withValue(string $value = ''): Swoole\Http\Cookie
Swoole\Http\Cookie->withExpires(int $expires = 0): Swoole\Http\Cookie
Swoole\Http\Cookie->withPath(string $path = '/'): Swoole\Http\Cookie
Swoole\Http\Cookie->withDomain(string $domain = ''): Swoole\Http\Cookie
Swoole\Http\Cookie->withSecure(bool $secure = false): Swoole\Http\Cookie
Swoole\Http\Cookie->withHttpOnly(bool $httpOnly = false): Swoole\Http\Cookie
Swoole\Http\Cookie->withSameSite(string $sameSite = ''): Swoole\Http\Cookie
Swoole\Http\Cookie->withPriority(string $priority = ''): Swoole\Http\Cookie
Swoole\Http\Cookie->withPartitioned(bool $partitioned = false): Swoole\Http\Cookie
Swoole\Http\Cookie->toArray(): array
Swoole\Http\Cookie->toString(): string|false
Swoole\Http\Cookie->reset(): void
```

`$encode` controls URL encoding of the value. Chain `with*()` calls to configure attributes. Use `toArray()` to inspect them and `toString()` to serialize the header value. Serialization can return `false`. Call `reset()` to clear the attributes.

`toString()` validates the name, value, path, domain and expiry time. A validation failure emits a warning and returns `false`. The attributes remain available for correction and retry. `reset()` also restores URL encoding even when the constructor received `false`. Calling the constructor twice throws `Error`.

```php
<?php
$cookie = new Swoole\Http\Cookie(false);
$cookie->withName('tag')->withValue('a+b');
echo $cookie->toString(), PHP_EOL; // tag=a+b
$cookie->reset();
$cookie->withName('tag')->withValue('a+b');
echo $cookie->toString(), PHP_EOL; // tag=a%2Bb
```

### status()

```php
Swoole\Http\Response->status(int $http_code, string $reason = ''): bool
```

Alias of `setStatusCode()`. Set the status before sending headers. Returns `true` on success or `false` for an invalid context.

HTTP/1.1 accepts a custom reason phrase. Omitting it or passing an empty string selects the built-in phrase, such as `200 OK`. An unrecognized code is preserved, for example `499 Unknown Status`. CR, LF or NUL in `$reason` raises a warning. The method returns `false` and leaves the previous status intact. HTTP/2 sends only the code.

```php
$response->status(202, 'Queued');
$response->end('Accepted');
```

### gzip()

6.3.3 has no `Response->gzip()` method. Set [http_compression](/http_server?id=http_compression) before starting the server. Compression depends on the request’s `Accept-Encoding` header, the response type and its length.

```php
$server->set([
    'http_compression' => true,
    'http_compression_level' => 3,
    'http_compression_min_length' => 1024,
]);
```

### redirect()

```php
Swoole\Http\Response->redirect(string $location, int $http_code = 302): bool
```

Set `Location` and the status code, then finish the response. The default is a temporary redirect (`302`). Pass `301` for a permanent redirect. Returns `true` on success or `false` on failure. Use this in the branch for the old URL and return immediately.

```php
$response->redirect('/new', 301);
```

### write()

```php
Swoole\Http\Response->write(string $content): bool
```

Stream the response body. The first call sends headers and disables automatic compression. Returns `true` on success or `false` on failure. Check each write. An empty string raises a warning and returns `false`. HTTP/1.1 may already have sent the headers at that point.

* HTTP/1.1 uses chunked transfer. Setting `Content-Length` in advance raises a warning and the header is ignored
* HTTP/2 uses DATA frames subject to stream and connection flow control

Pass the final bytes to [end()](/http_server?id=end). See [trailer()](/http_server?id=trailer) for a complete server.

```php
$response->header('Content-Type', 'text/plain');
if ($response->write("first\n")) {
    $response->end("last\n");
}
```

### sendfile()

Send a file as the response body. Set `Content-Type` first and skip `write()`. A successful call ends the response.

```php
Swoole\Http\Response->sendfile(Swoole\SendFile|string $filename, int $offset = 0, int $length = 0, bool $delete_file = false): bool
```

With a path, supply a byte offset and length. Zero length sends the remaining bytes. Returns `true` on success or `false` on failure. Since `v6.3.0` you can pass a [SendFile object](/sendfile) or specify `delete_file: true`. Do not combine the two forms.

A negative offset or length, or a range past the file, raises a warning and returns `false`. Supplying extra arguments with a `SendFile` object throws `ValueError`.

Create `sample.txt` next to the script with the contents `abcdef`. This example returns `cde`.

```php
$response->header('Content-Type', 'text/plain');
$response->sendfile(__DIR__ . '/sample.txt', 2, 3);
```

### end()

```php
Swoole\Http\Response->end(?string $content = null): bool
```

Send an optional final part of the body and finish the response. Returns `true` on success or `false` on failure. Finish each response once. For chunked HTTP/1.1 responses, the terminating chunk and any trailers follow the last bytes. HTTP/2 ends the current stream while other streams can continue.

A single send exceeding [buffer_output_size](/server/setting?id=buffer_output_size) may fail. Stream large responses with [write()](/http_server?id=write) or send regular files with [sendfile()](/http_server?id=sendfile).

### detach()

```php
Swoole\Http\Response->detach(): bool
```

Detaching prevents automatic completion when the response is destroyed. Returns `true` on success or `false` if the context is invalid or the response is already finished or detached.

**Respond from a task worker**

In `SWOOLE_PROCESS` mode, pass the connection ID to a task worker and call [Response::create()](/http_server?id=response-create) to create an HTTP/1 response. Check the return value because the client may have disconnected.

```php
<?php
use Swoole\Http\Response;
use Swoole\Http\Server;

$http = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$http->set(['worker_num' => 1, 'task_worker_num' => 1]);
$http->on('request', function ($request, Response $response) use ($http) {
    $fd = $response->fd;
    if ($response->detach() && $http->task($fd) === false) {
        $http->close($fd);
    }
});
$http->on('task', function (Server $server, $taskId, $workerId, $fd) {
    $response = Response::create($server, $fd);
    if ($response !== false) {
        $response->end("in task\n");
    }
});
$http->start();
```

**Send an HTTP/1.1 response manually**

After detaching, use [Server->send()](/server/methods?id=send) to send the entire message. The application is responsible for the body length and connection lifetime.

```php
<?php
$http = new Swoole\Http\Server('127.0.0.1', 9501);
$http->set(['worker_num' => 1]);
$http->on('request', function ($request, $response) use ($http) {
    if (!$response->detach()) {
        return;
    }
    $body = "Hello World\n";
    $http->send($response->fd, "HTTP/1.1 200 OK\r\n"
        . "Content-Length: " . strlen($body) . "\r\n"
        . "Connection: close\r\n\r\n" . $body);
    $http->close($response->fd);
});
$http->start();
```

### create() :id=response-create

Create a response for an existing connection. In `6.3.3`, reflection reports a default of `-1` for the first argument. The implementation requires at least one argument and throws `ArgumentCountError` if called without one.

```php
Swoole\Http\Response::create(object|array|int $server, int $fd = -1): Swoole\Http\Response|false
```

| Call | Behavior |
| --- | --- |
| `Response::create($server, $fd)` | Checks the connection ID first. An invalid ID raises a warning and returns `false` |
| `Response::create($fd)` | Uses the current server. Creation skips the connection check, so sending may still fail |
| `Response::create($socket)` | Binds a `Coroutine\Socket`, available as `$response->socket` |
| `Response::create([$server, $request], $fd)` | Binds a manually parsed request. The connection ID is still required |
| `Response::create([$socket, $request])` | Binds a manually parsed request and a coroutine socket |

Only one response can be bound to a request at a time. A second binding throws `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`. The old object may still hold the request context after `detach()`. This HTTP/1.1 example uses just the server and connection ID and sends a single response.

```php
<?php
$http = new Swoole\Http\Server('127.0.0.1', 9501);
$http->set(['worker_num' => 1]);
$http->on('request', function ($request, $response) use ($http) {
    if (!$response->detach()) {
        return;
    }
    $next = Swoole\Http\Response::create($http, $request->fd);
    if ($next !== false) {
        $next->end("hello world\n");
    }
});
$http->start();
```

### isWritable()

```php
Swoole\Http\Response->isWritable(): bool
```

Available since `v4.6.0`. Returns `true` when the context exists and the response is both unfinished and attached. Otherwise returns `false`. This reports object state. A subsequent send can still fail.

```php
<?php
use Swoole\Http\Server;
use Swoole\Http\Request;
use Swoole\Http\Response;

$http = new Server('127.0.0.1', 9501);
$http->set(['worker_num' => 1]);

$http->on('request', function (Request $req, Response $resp) {
    var_dump($resp->isWritable()); // true
    $resp->end('hello');
    var_dump($resp->isWritable()); // false
});

$http->start();
```

## Configuration options

### http_parse_cookie

Defaults to `true`. Disabling parsing leaves `$request->cookie` unset. The original field remains available in `$request->header['cookie']`.

```php
$server->set([
    'http_parse_cookie' => false,
]);
```

### http_parse_post

Defaults to `true`. Controls automatic parsing of `application/x-www-form-urlencoded` bodies. When disabled, `getContent()` still returns the body. Ordinary fields and file uploads in `multipart/form-data` are still parsed.

```php
$server->set([
    'http_parse_post' => false,
]);
```

### http_parse_files

Defaults to `false`. Controls the layout of nested file fields. Both modes accept files. For an upload named `form[file]`, read the file name as follows.

| Setting | File name |
| --- | --- |
| `false` | `$request->files['form']['file']['name']` |
| `true` | `$request->files['form']['name']['file']`, matching PHP `$_FILES` |

A single `avatar` field uses `$request->files['avatar']['name']` in both modes. Standalone [Request::create()](/http_server?id=create) uses the option `parse_files`, which defaults to `true`.

```php
$server->set([
    'http_parse_files' => false,
]);
```

### http_compression

Enabled by default when compression support is compiled in. The server negotiates an encoding using `Accept-Encoding`. It compares `q` weights first. Among equally weighted compression algorithms it prefers `br`, `gzip`, `deflate`, then `zstd`, subject to build support. An explicit `q=0` excludes that encoding even when a wildcard `*` is present.

`gzip` and `deflate` require zlib, `br` requires Brotli, and `zstd` requires Zstandard. Run `php --ri swoole` to check build features. Calling [write()](/http_server?id=write) disables automatic compression for that response.

```php
$server->set([
    'http_compression' => false,
]);
```

### http_compression_level / compression_level / http_gzip_level

Defaults to `1`. Negative values become `0`. For `gzip` and `deflate`, `0` selects level `1` and the maximum is `9`. Brotli and Zstandard each cap the level at their library maximum. Use `http_compression` to disable compression.

### http_compression_min_length / compression_min_length

Available since `v4.6.3`. Defaults to `20` bytes. A body is eligible for compression when its length **equals or exceeds** the threshold. Negative values throw `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`.

```php
$server->set([
    'compression_min_length' => 128,
]);
```

### upload_tmp_dir

Directory for temporary uploads. The server tries to create a missing directory and throws `Swoole\Exception` if creation fails. Give workers write access.

```php
$server->set([
    'upload_tmp_dir' => __DIR__ . '/uploads',
]);
```

### upload_max_filesize

Defaults to `0`, disabling large upload preprocessing. Negative values throw `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`.

For HTTP/1 `multipart/form-data` uploads with `Content-Length`, the server can write files to temporary storage before dispatch when the combined headers and body exceed `package_max_length` and this option is positive. During preprocessing, a file larger than `upload_max_filesize` results in `413`.

```php
$server->set([
    'package_max_length' => 64 * 1024,
    'upload_max_filesize' => 128 * 1024,
]);
```

Once preprocessing starts, the example accepts a 128 KiB file and rejects one extra byte. **This limit does not apply to requests that skip preprocessing.** To enforce a consistent application limit, also check `size` in [files](/http_server?id=files) inside the handler.

### enable_static_handler

Defaults to `false`. Set [document_root](/http_server?id=document_root). In `v6.3.0` the built-in handler serves only `GET` and `HEAD`. Other methods such as `POST /images/logo.png` reach the application callback. Directory redirects add a missing trailing slash and preserve the query string.

* Supports `ETag` and conditional requests. `HEAD` returns headers only. Multi-range responses support up to 16 ranges. If the combined selection exceeds the file size the server returns the complete file
* In `v6.3.3` this feature is available on `Swoole\Http\Server`. The [coroutine HTTP server](/coroutine/http_server) does not support it. `static_handler_locations` matches path boundaries, so `/static` matches `/static/app.js` and excludes `/static-old/app.js`.

### http_autoindex

Defaults to `false`. Enable this to list a directory's contents when no index file matches.

### http_index_files

Search the directory in order and serve the first matching index file. Index files work even with `http_autoindex` disabled. This example prefers `public/index.html`.

```php
$server->set([
    'document_root' => __DIR__ . '/public',
    'enable_static_handler' => true,
    'http_autoindex' => true,
    'http_index_files' => ['index.html', 'index.txt'],
]);
```

### http_compression_types / compression_types

Available since `v4.8.12`. Select response types eligible for compression. Passing a value other than an array throws `Swoole\Exception`. A nonempty set of types enables compression at server startup even when `http_compression => false` is also set.

```php
$server->set([
    'http_compression_types' => ['text/html', 'application/json'],
]);
```

### url_rewrite_rules

The static file handler tries rewrite rules in array order. Keys and values must be strings. A plain key replaces a path prefix and preserves the suffix. A key enclosed in `~` uses C++ `std::regex` syntax. The replacement can refer to captures such as `$1`. Invalid expressions are ignored.

Create `public/static/42.html` under the script directory. Both URLs below resolve to this file without redirecting the browser.

```php
$server->set([
    'document_root' => __DIR__ . '/public',
    'enable_static_handler' => true,
    'static_handler_locations' => ['/static'],
    'url_rewrite_rules' => [
        '/article/' => '/static/',
        '~^/post/(\d+)$~' => '/static/$1.html',
    ],
]);
```

* `/article/42.html`
* `/post/42`

### static_handler_locations

?> **Set the paths for static handlers. Type is array, not enabled by default.**

!> Available in Swoole version >= `v4.4.0`

```php
$server->set([
    'static_handler_locations' => ['/static', '/app/images'],
]);
```

* Similar to the `location` directive in `Nginx`, you can specify one or more paths as static paths. Only requests with a URL under the specified paths will enable the static file handler; otherwise, it will be considered a dynamic request.
* The `location` item must start with a forward slash (/).
* Supports multiple levels of paths, such as `/app/images`.
* When `static_handler_locations` is enabled, if the corresponding file for a request does not exist, it will directly return a 404 error.

### open_http2_protocol

Enable HTTP/2 parsing. Defaults to `false`. Swoole 6.3 builds HTTP/2 support by default.

### http2_cancel_on_stream_reset

?> Swoole >= `v6.3.0`

Defaults to `false`. Enable both `open_http2_protocol` and `enable_coroutine` on `Http\Server`. When the peer sends `RST_STREAM`, a queued request skips its callback. An active request coroutine receives [Coroutine\CanceledException](/coroutine/coroutine?id=cancel).

!> Catch the exception inside the request coroutine. An uncaught exception terminates the worker. Release resources in `finally`.

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9504);
$server->set([
    'worker_num' => 1,
    'open_http2_protocol' => true,
    'enable_coroutine' => true,
    'http2_cancel_on_stream_reset' => true,
]);
$server->on('Request', function ($request, $response) {
    try {
        Swoole\Coroutine::sleep(0.1);
        $response->end('done');
    } catch (Swoole\Coroutine\CanceledException $e) {
        error_log(json_encode($e->getReason()));
    }
});
$server->start();
```

For a stream reset, `getReason()` returns an array with `session_id`, `stream_id`, the HTTP/2 error `code` and the `message` string `HTTP2 Stream Reset`.

### document_root

Root directory for static files. With [enable_static_handler](/http_server?id=enable_static_handler) enabled, matching GET and HEAD requests serve files directly. Keep PHP source outside this directory.

```php
$server->set([
    'document_root' => __DIR__ . '/public',
    'enable_static_handler' => true,
]);
```

### max_concurrency

Limits concurrent HTTP/1 and HTTP/2 requests across the server. New requests receive `503` at the limit. Defaults to `4294967295`. Integer values are clamped to the range `1` to `4294967295`, so `0` selects `1`.

```php
$server->set([
    'max_concurrency' => 1000,
]);
```

### worker_max_concurrency

Available since `v5.0.0`. Limits concurrent requests per worker. Excess requests queue in that worker. The default and range match `max_concurrency`. Setting only the global limit also sets the worker limit if it still has its default value.

```php
$server->set([
    'worker_max_concurrency' => 1000,
]);
```

### http2_header_table_size

Sets the size of the local HPACK dynamic table for decoding HTTP/2 headers. Defaults to `4096` bytes.

Pass the following six HTTP/2 protocol settings to `Server->set()`. For coroutine clients, use `Coroutine::set()` before creating the object to configure defaults. Negative values raise `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`. Local settings are stored separately from those advertised by the peer.

Inspect the local settings without opening a network connection.

```php
<?php
Swoole\Coroutine::set(['http2_header_table_size' => 8192]);
$client = new Swoole\Coroutine\Http2\Client('127.0.0.1', 9501);
print_r($client->stats('local_settings'));
```

### http2_enable_push

Defaults to `0`. A client uses `SETTINGS_ENABLE_PUSH` to advertise whether it permits push. The server omits this field from its SETTINGS frames. Changing it does not initiate server pushes.

### http2_max_concurrent_streams

?> Sets the maximum number of streams that may be active concurrently on a single HTTP/2 connection. The default value is `128`.

```php
$server->set([
    'http2_max_concurrent_streams' => 128,
]);
```

After the limit is reached, the server rejects new streams with `REFUSED_STREAM`. Existing streams continue to be processed, and the HTTP/2 connection remains open.

!> Since Swoole `v6.3.0`, the server enforces this limit and the default value has changed from the maximum unsigned integer value to `128`

### http2_init_window_size

The initial receive window for each stream, in bytes. Defaults to `65535`. The peer uses it to control how much data to send on that stream. The connection window is managed separately.

### http2_max_frame_size

Maximum frame payload this endpoint accepts, excluding the `9`-byte header. Defaults to `16384` bytes. The protocol permits `16384` through `16777215` bytes. Outgoing frames follow the peer's advertised limit.

### http2_max_header_list_size

Advertises the header list size this endpoint is prepared to accept via SETTINGS. Defaults to `4294967295` bytes. This value is advisory. To enforce a limit on the number of fields the server decodes, set [http2_max_headers](/http_server?id=http2_max_headers).

```php
$server->set(['http2_max_header_list_size' => 65536]);
```

### http2_max_headers

Since `6.3.0`, the server limits the number of fields decoded per HTTP/2 request to `1000` by default. Pseudo-headers and separate HPACK entries for `Cookie` count individually. If the limit is exceeded, the server rejects the request and resets that stream with `ENHANCE_YOUR_CALM`. Other streams on the connection can continue. Set a positive integer to change the limit. Zero preserves its current value.

```php
$server->set(['http2_max_headers' => 1000]);
```
