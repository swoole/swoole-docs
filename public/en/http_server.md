# Http\Server

The `Http\Server` inherits from [Server](/server/init), so all the APIs and configuration options provided by `Server` can be used, and the process model is the same. Please refer to the [Server](/server/init) section.

Support for built-in HTTP servers allows you to write a high-concurrency, high-performance, asynchronous IO multi-process HTTP server in just a few lines of code.

```php
$http = new Swoole\Http\Server("127.0.0.1", 9501);
$http->on('request', function ($request, $response) {
    $response->end("<h1>Hello Swoole. #".rand(1000, 9999)."</h1>");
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

* **Nginx + Swoole Configuration**

!> Due to the incomplete support for the `HTTP` protocol by `Http\Server`, it is recommended to use it only as an application server for handling dynamic requests and to add `Nginx` as a proxy on the front end.

```nginx
server {
    listen 80;
    server_name swoole.test;

    location / {
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

        proxy_pass http://127.0.0.1:9501;
    }
}
```

?> You can get the client's real `IP` by reading `$request->header['x-real-ip']`.
## Methods
### on()

?> **Register event callback functions.**

?> The difference between this and [Server's callbacks](/server/events) is:

  * `Http\Server->on` does not support setting callbacks for [onConnect](/server/events?id=onconnect)/[onReceive](/server/events?id=onreceive)
  * `Http\Server->on` also supports a new event type `onRequest`, which triggers when a client request is received.

```php
$http_server->on('request', function(\Swoole\Http\Request $request, \Swoole\Http\Response $response) {
     $response->end("<h1>hello swoole</h1>");
});
```

This function will be called once a complete HTTP request is received. The callback takes `2` parameters:

* [Swoole\Http\Request](/http_server?id=swoolehttprequest), the HTTP request object containing headers, GET/POST data, cookies, etc.
* [Swoole\Http\Response](/http_server?id=swoolehttpresponse), the HTTP response object enabling HTTP operations like cookies, headers, status, etc.

!> When the [onRequest](/http_server?id=on) callback function returns, the `$request` and `$response` objects will be destroyed at the underlying level.
### start()

?> **Start HTTP server**

?> Start listening on the port and receive new `HTTP` requests.

```php
Swoole\Http\Server->start(): bool
```
## Swoole\Http\Request

`HTTP` request object, which contains information related to the client's `HTTP` request, including `GET`, `POST`, `COOKIE`, `Header`, etc.

!> Do not use the `&` symbol to reference the `Http\Request` object
### header

?> **Header information of the HTTP request. It's an array, and all keys are lowercase.**

```php
Swoole\Http\Request->header: array
```

* **Example**

```php
echo $request->header['host'];
echo $request->header['accept-language'];
```
### server

?> **Server information related to `HTTP` requests.**

?> Equivalent to the `$_SERVER` array in `PHP`. It includes information such as the method of the `HTTP` request, the URL path, client IP address, etc.

```php
Swoole\Http\Request->server: array
```

All keys in the array are lowercase and consistent with the `$_SERVER` array in `PHP`.

* **Example**

```php
echo $request->server['request_method'];
```

key | Description
---|---
query_string | Query parameters in the request, e.g., `id=1&cid=2`. If there are no `GET` parameters, this item does not exist.
request_method | HTTP method. Since `v6.3.0`, `QUERY /items?page=2` exposes query parameters in `$request->get` and URL-encoded body fields in `$request->post` when form parsing is enabled
request_uri | The access address without `GET` parameters, e.g., `/favicon.ico`.
path_info | Same as `request_uri`.
request_time | `request_time` is set in the `Worker`, in [SWOOLE_PROCESS](/learn?id=swoole_process) mode there is a `dispatch` process, so there may be a deviation from the actual packet reception time. Especially when the request volume exceeds the server's processing capacity, `request_time` may lag far behind the actual packet reception time. You can use the `$server->getClientInfo` method to get `last_time` for accurate packet reception time.
request_time_float | Timestamp when the request started, in microseconds, `float` type, e.g., `1576220199.2725`.
server_protocol | The server protocol version number, for `HTTP` it is: `HTTP/1.0` or `HTTP/1.1`, for `HTTP2` it is: `HTTP/2`.
server_port | The port the server is listening on.
remote_port | The client's port.
remote_addr | The client's IP address.
master_time | Time of the last communication connection.
### get

?> **`GET` parameters of `HTTP` request, equivalent to `$_GET` in `PHP`, in an array format.**

```php
Swoole\Http\Request->get: array
```

* **Example**

```php
// For example: index.php?hello=123
echo $request->get['hello'];
// Get all GET parameters
var_dump($request->get);
```

* **Note**

!> To prevent `HASH` attacks, the maximum allowed `GET` parameters is not more than `128`
### post

?> **The `POST` parameters of the `HTTP` request are in array format**

```php
Swoole\Http\Request->post: array
```

* **Example**

```php
echo $request->post['hello'];
```

* **Note**

!> - The combined size of `POST` and `Header` should not exceed the setting of [package_max_length](/server/setting?id=package_max_length), otherwise it will be considered as a malicious request  
- The maximum number of `POST` parameters should not exceed `128`
### cookie

?> **`COOKIE` information carried by `HTTP` requests, in the format of an array of key-value pairs.**

```php
Swoole\Http\Request->cookie: array
```

* **Example**

```php
echo $request->cookie['username'];
```
### Files

?> **Upload file information.**

?> It is a two-dimensional array with the type of `form` and the name as `key`. Same as `$_FILES` in `PHP`. The maximum file size cannot exceed the value set by [package_max_length](/server/setting?id=package_max_length). Because Swoole consumes memory when parsing messages, the larger the message, the more memory it consumes, so please do not use `Swoole\Http\Server` to handle large file uploads or design user-initiated resumable download functionality.

```php
Swoole\Http\Request->files: array
```

* **Example**

```text
Array
(
    [name] => facepalm.jpg // The file name passed when uploaded from the browser
    [type] => image/jpeg // MIME type
    [tmp_name] => /tmp/swoole.upfile.n3FmFr // Uploaded temporary file, file name starting with /tmp/swoole.upfile
    [error] => 0
    [size] => 15476 // File size
)
```

* **Note**

!> When the `Swoole\Http\Request` object is destroyed, the uploaded temporary file will be automatically deleted
### getContent()

!> Available in Swoole version >= `v4.5.0`, an alias `rawContent` can be used in lower versions (this alias will be permanently retained for backward compatibility).

?> **Get the raw `POST` body.**

?> Used for non-`application/x-www-form-urlencoded` format of HTTP `POST` requests. Returns the raw `POST` data, this function is equivalent to `PHP`'s `fopen('php://input')`.

```php
Swoole\Http\Request->getContent(): string|false
```

  * **Return Value**

    * Returns the message if successful, returns `false` if the context connection does not exist.

!> In some cases, the server does not need to parse HTTP `POST` request parameters. By using the [http_parse_post](/http_server?id=http_parse_post) configuration, `POST` data parsing can be disabled.
### getData()

?> **Get the complete original `Http` request message, note that it cannot be used under `Http2`. Including `Http Header` and `Http Body`**

```php
Swoole\Http\Request->getData(): string|false
```

  * **Return value**

    * Returns the message if successful. Returns `false` if the context connection does not exist or operating in `Http2` mode.
### create()

?> **Create a `Swoole\Http\Request` object.**

!> Available in Swoole version >= `v4.6.0`

```php
Swoole\Http\Request::create(array $options = []): Swoole\Http\Request
```

  * **Parameters**

    * **`array $options`**
      * **Function**: Optional parameter used to configure the `Request` object

| Parameter                                          | Default Value | Description                                                     |
| --------------------------------------------------- | ------------- | --------------------------------------------------------------- |
| [parse_cookie](/http_server?id=http_parse_cookie)   | true          | Set whether to parse `Cookie`                                   |
| [parse_body](/http_server?id=http_parse_post)       | true          | Set whether to parse `Http Body`                                 |
| [parse_files](/http_server?id=http_parse_files)     | true          | Set the switch for parsing uploaded files                        |
| enable_compression                                 | true          | Set whether to enable compression, default to false if server does not support compressed messages |
| compression_level                                  | 1             | Set compression level, range is 1-9, higher level compresses more but consumes more CPU |
| upload_tmp_dir                                     | /tmp          | Temp file storage location for file uploads                      |

  * **Return Value**

    * Returns a `Swoole\Http\Request` object

* **Example**
```php
Swoole\Http\Request::create([
    'parse_cookie' => true,
    'parse_body' => true,
    'parse_files' => true,
    'enable_compression' => true,
    'compression_level' => 1,
    'upload_tmp_dir' => '/tmp',
]);
```
### parse()

?> **Parses the HTTP request data package and returns the length of the successfully parsed data package.**

!> Available in Swoole version >= `v4.6.0`

```php
Swoole\Http\Request->parse(string $data): int|false
```

  * **Parameters**

    * **`string $data`**
      * The message to be parsed

  * **Return Value**

    * Returns the length of the successfully parsed data on success, `false` if the connection context does not exist or if the context has already ended.
### isCompleted()

?> **Check if the current `HTTP` request data packet has reached the end.**

!> Available since Swoole version >= `v4.6.0`

```php
Swoole\Http\Request->isCompleted(): bool
```

  * **Return value**

    * `true` means it is the end, `false` means the connection context has ended or has not reached the end

* **Example**

```php
use Swoole\Http\Request;

$data = "GET /index.html?hello=world&test=2123 HTTP/1.1\r\n";
$data .= "Host: 127.0.0.1\r\n";
$data .= "Connection: keep-alive\r\n";
$data .= "Pragma: no-cache\r\n";
$data .= "Cache-Control: no-cache\r\n";
$data .= "Upgrade-Insecure-Requests: \r\n";
$data .= "User-Agent: Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/86.0.4240.75 Safari/537.36\r\n";
$data .= "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9\r\n";
$data .= "Accept-Encoding: gzip, deflate, br\r\n";
$data .= "Accept-Language: zh-CN,zh;q=0.9,en;q=0.8,zh-TW;q=0.7,ja;q=0.6\r\n";
$data .= "Cookie: env=pretest; phpsessid=fcccs2af8673a2f343a61a96551c8523d79ea; username=hantianfeng\r\n";

/** @var Request $req */
$req = Request::create(['parse_cookie' => false]);
var_dump($req);

var_dump($req->isCompleted());
var_dump($req->parse($data));

var_dump($req->parse("\r\n"));
var_dump($req->isCompleted());

var_dump($req);
// Cookie parsing is disabled, so it will be null
var_dump($req->cookie);
```
### getMethod()

?> **Get the current `HTTP` request method.**

!> Available since Swoole version `v4.6.2`

```php
Swoole\Http\Request->getMethod(): string|false
```

  * **Return Value**

    * Returns the uppercase request method if successful, `false` indicates that the connection context does not exist.

```php
var_dump($request->server['request_method']);
var_dump($request->getMethod());
```
## Swoole\Http\Response

`HTTP` response object, used to send `HTTP` responses by calling methods of this object.

When the `Response` object is destroyed and no `HTTP` response is sent by calling [end](/http_server?id=end), the underlying system will automatically execute `end("")`.

Please do not use the `&` symbol to reference the `Http\Response` object.
### header() :id=setheader

Set a header before sending the body. The alias is `setHeader()`. Returns `true` on success or `false` on failure.

```php
Swoole\Http\Response->header(string $key, string|array|\Stringable $value, bool $format = true): bool
```

Pass an array for multiple values under the same name. Since `v6.3.0` the value can also be a `Stringable` object. `$format` controls header name formatting.

```php
$response->header('Content-Type', 'text/plain');
$response->header('Link', ['</a.css>; rel=preload; as=style', '</b.js>; rel=preload; as=script']);
```

### initHeader()

```php
Swoole\Http\Response->initHeader(): bool
```

Initialize the response’s `header`, `cookie` and `trailer` arrays. Returns `true` on success or `false` if the response context is unavailable.

### goaway()

```php
Swoole\Http\Response->goaway(int $error_code = SWOOLE_HTTP2_ERROR_NO_ERROR, string $debug_data = ''): bool
```

Send a GOAWAY frame to an HTTP/2 peer with an optional error code and debug data. Returns `true` on success or `false` on failure.

### trailer()

?> **Attach `Header` information to the end of the `HTTP` response, only available in `HTTP2`, used for message integrity check, digital signatures, etc.**

```php
Swoole\Http\Response->trailer(string $key, string $value): bool
```

* **Parameters** 

  * **`string $key`**
    * **Functionality**: Key of the `HTTP` header
    * **Default Value**: None
    * **Other Values**: None

  * **`string $value`**
    * **Functionality**: Value of the `HTTP` header
    * **Default Value**: None
    * **Other Values**: None

* **Return Value** 

  * Returns `false` if setting fails
  * Returns `true` if setting is successful

* **Note**

  !> Overwriting the same `$key` header multiple times will replace it with the last one.

* **Example**

```php
$response->trailer('grpc-status', 0);
$response->trailer('grpc-message', '');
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

### status()

?> **Send `Http` status code. Alias `setStatusCode()`**

```php
Swoole\Http\Response->status(int $http_code, string $reason = ''): bool
```

* **Parameters**

  * **`int $http_code`**
    * **Function**: Set `HttpCode`
    * **Default**: None
    * **Other values**: None

  * **`string $reason`**
    * **Function**: Status code reason
    * **Default**: ''
    * **Other values**: None

  * **Return Value**

    * If the setting fails, return `false`
    * If the setting succeeds, return `true`

* **Tips**

  * If only the first parameter `$http_code` is passed, it must be a valid `HttpCode`, such as `200`, `502`, `301`, `404`, etc. Otherwise, it will be set to a `200` status code
  * If the second parameter `$reason` is set, `$http_code` can be any numerical value, including undefined `HttpCode`, such as `499`
  * The `status` method must be executed before [$response->end()](/http_server?id=end) is called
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

?> **Sends an `Http` redirect. Calling this method will automatically `end` and end the response.**

```php
Swoole\Http\Response->redirect(string $location, int $http_code = 302): bool
```

  * **Parameters** 
    * **`string $location`**
      * **Description**: The new address to redirect to, sent as the `Location` header
      * **Default Value**: None
      * **Other Values**: None

    * **`int $http_code`**
      * **Description**: Status code [default is `302` for temporary redirect, pass `301` for permanent redirect]
      * **Default Value**: `302`
      * **Other Values**: None

  * **Return Value** 

    * Returns `true` if successful, `false` if failed or connection context does not exist

* **Example**

```php
$http = new Swoole\Http\Server("127.0.0.1", 9501, SWOOLE_BASE);

$http->on('request', function ($req, Swoole\Http\Response $resp) {
    $resp->redirect("http://www.baidu.com/", 301);
});

$http->start();
```
### write()

?> **Enable `Http Chunk` segmentation to send response content to the browser.**

?> You can refer to the standard documentation of `Http` for more information about `Http Chunk`.

```php
Swoole\Http\Response->write(string $content): bool
```

  * **Parameters** 

    * **`string $content`**
      * **Function**: The data content to send.【The maximum length should not exceed `2M`, controlled by the [buffer_output_size](/server/setting?id=buffer_output_size) configuration item】
      * **Default Value**: None
      * **Other values**: None

  * **Return Value** 
  
    * If the call is successful, it returns `true`; if the call fails or the connection context does not exist, it returns `false`.

* **Tips**

  * After using `write` to send data in segments, the [end](/http_server?id=end) method will not accept any parameters. Calling `end` will simply send a `Chunk` of length `0` to indicate the completion of data transmission.
  * If `Content-Length` is set using the Swoole\Http\Response::header() method and then this method is called, `Swoole` will ignore the setting of `Content-Length` and throw a warning.
  * This function cannot be used with `Http2`, otherwise a warning will be thrown.
  * If the client supports response compression, `Swoole\Http\Response::write()` will force compression to be disabled.
### sendfile()

Send a file as the response body. Set `Content-Type` first and skip `write()`. A successful call ends the response.

```php
Swoole\Http\Response->sendfile(Swoole\SendFile|string $filename, int $offset = 0, int $length = 0, bool $delete_file = false): bool
```

With a path, supply a byte offset and length. Zero length sends the remaining bytes. Returns `true` on success or `false` on failure. Since `v6.3.0` you can pass a [SendFile object](/sendfile) or specify `delete_file: true`. Do not combine the two forms.

### end()

?> **Sending the `Http` response body and ending the request processing.**

```php
Swoole\Http\Response->end(?string $content = null): bool
```

  * **Parameters**
  
    * **`string $content`**
      * **Function**: Content to be sent
      * **Default value**: None
      * **Other values**: None

  * **Return Value**

    * If successful, returns `true`; if failed or connection context does not exist, returns `false`

* **Tips**

  * `end` can only be called once. If you need to send data to the client multiple times, please use the [write](/http_server?id=write) method
  * If the client has enabled [KeepAlive](/coroutine_client/http_client?id=keep_alive), the connection will be maintained, and the server will wait for the next request
  * If the client has not enabled `KeepAlive`, the server will cut off the connection
  * The content to be sent by `end` is limited by [output_buffer_size](/server/setting?id=buffer_output_size), which defaults to `2M`. If it exceeds this limit, the response will fail with the following error:

!> The solution is to use [sendfile](/http_server?id=sendfile), [write](/http_server?id=write), or adjust [output_buffer_size](/server/setting?id=buffer_output_size)

```bash
WARNING finish (ERRNO 1203): The length of data [262144] exceeds the output buffer size [131072], please use the sendfile, chunked transfer mode, or adjust the output_buffer_size
```
### detach()

?> **Separate the response object.** After using this method, the `$response` object will not be automatically destroyed when it ends, and it is used in conjunction with [Http\Response::create](/http_server?id=create) and [Server->send](/server/methods?id=send).

```php
Swoole\Http\Response->detach(): bool
```

  * **Return Value** 

    * If successful, returns `true`; if failed or connection context does not exist, returns `false`

* **Example** 

  * **Cross-process response**

  ?> In some cases, it is necessary to send a response to the client in a [Task process](/learn?id=taskworker-process). In this case, `detach` can be used to make the `$response` object independent. The `$response` object can be reconstructed in the [Task process](/learn?id=taskworker-process), and an HTTP request response can be initiated.

Use `SWOOLE_PROCESS` explicitly so that the task worker can look up the connection by session ID. Check the result of `create()` because the client may have disconnected.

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

  * **Send arbitrary content**

  ?> In some special scenarios, it is necessary to send specific response content to the client. The `end` method provided by the `Http\Response` object cannot meet the requirements. You can use `detach` to separate the response object, then assemble the HTTP protocol response data on your own, and use `Server->send` to send the data.

  ```php
  $http = new Swoole\Http\Server("127.0.0.1", 9501);

  $http->on('request', function ($req, Swoole\Http\Response $resp) use ($http) {
      $resp->detach();
      $http->send($resp->fd, "HTTP/1.1 200 OK\r\nContent-Length: 12\r\n\r\nHello World\n");
  });

  $http->start();
  ```
### create() :id=response-create

Create a response for an existing connection. The first argument is required. An invalid connection returns `false`.

```php
Swoole\Http\Response::create(object|array|int $server, int $fd = -1): Swoole\Http\Response|false
```

* Pass `$server, $fd` to use a connection on the specified server, or just the connection ID to use the current server
* For a manually parsed request with no bound response, pass `[$server, $request]` or `[$socket, $request]`. A connected `Coroutine\Socket` alone is also accepted

!> A request can be bound to only one response at a time. Binding it again throws `Swoole\Exception`. The original response can still hold the request context after `detach()`. The HTTP/1.1 example uses the connection ID.

End each request once. After [detach()](/http_server?id=detach) succeeds, send the response through the new object.

```php
$http = new Swoole\Http\Server('127.0.0.1', 9501);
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

?> **Determine if the `Swoole\Http\Response` object has been ended (`end`) or detached (`detach`).**

```php
Swoole\Http\Response->isWritable(): bool
```

  * **Return Value**

    * Returns `true` if the `Swoole\Http\Response` object has not been ended or detached, otherwise returns `false`.


!> Available since Swoole version >= `v4.6.0`

* **Example**

```php
use Swoole\Http\Server;
use Swoole\Http\Request;
use Swoole\Http\Response;

$http = new Server('127.0.0.1', 9501);

$http->on('request', function (Request $req, Response $resp) {
    var_dump($resp->isWritable()); // true
    $resp->end('hello');
    var_dump($resp->isWritable()); // false
    if ($resp->isWritable()) {
        $resp->status(403);
    }
});

$http->start();
```
## Configuration options
### http_parse_cookie

?> **Configuration for the `Swoole\Http\Request` object, disabling `Cookie` parsing, will keep the raw `Cookies` information untouched in the `header`. Enabled by default**

```php
$server->set([
    'http_parse_cookie' => false,
]);
```
### http_parse_post

?> **Configurations for `Swoole\Http\Request` object, setting the switch for POST message parsing, enabled by default**

* When set to `true`, it automatically parses the request body of `Content-Type: x-www-form-urlencoded` into the `$_POST` array.
* When set to `false`, it disables POST parsing.

```php
$server->set([
    'http_parse_post' => false,
]);
```
### http_parse_files

?> **Configured for `Swoole\Http\Request` object, set the upload file parsing switch. Enabled by default**

```php
$server->set([
    'http_parse_files' => false,
]);
```
### http_compression

?> **Configuration for the `Swoole\Http\Response` object to enable compression. Enabled by default.**

!> - `http-chunk` does not support separate compression for segments. If the [write](/http_server?id=write) method is used, compression will be forcibly disabled.  
- `http_compression` is available in `v4.1.0` or higher versions

```php
$server->set([
    'http_compression' => false,
]);
```

Currently, three compression formats are supported: `gzip`, `br`, and `deflate`. The underlying system will automatically select the compression method based on the `Accept-Encoding` header sent by the browser client (compression algorithm priority: `br` > `gzip` > `deflate`).

**Dependencies:**

`gzip` and `deflate` rely on the `zlib` library, which Swoole compiles will check for during installation.

You can install the `zlib` library using `yum` or `apt-get`:

```shell
sudo apt-get install libz-dev
```

The `br` compression format depends on Google's `brotli` library. To install it, please search for "install brotli on linux". During Swoole compilation, the underlying system will check for the existence of `brotli`.
### http_compression_level / compression_level / http_gzip_level

?> **Compression level, configuration for `Swoole\Http\Response` object**
  
!> `$level` Compression level, range from `1-9`, higher level results in smaller size after compression but consumes more `CPU`. Default is `1`, maximum is `9`
### http_compression_min_length / compression_min_length

?> **Set the minimum number of bytes for enabling compression for the `Swoole\Http\Response` object. Compression is only enabled for responses exceeding this value. The default is 20 bytes.**

!> Available for Swoole version >= `v4.6.3`

```php
$server->set([
    'compression_min_length' => 128,
]);
```
### upload_tmp_dir

?> **Set the temporary directory for uploading files. The directory must not exceed `220` bytes in length**

```php
$server->set([
    'upload_tmp_dir' => '/data/uploadfiles/',
]);
```
### upload_max_filesize

?> **Set the maximum size of uploaded files**

```php
$server->set([
    'upload_max_filesize' => 5 * 1024,
]);
```
### enable_static_handler

Defaults to `false`. Set [document_root](/http_server?id=document_root). In `v6.3.0` the built-in handler serves only `GET` and `HEAD`. Other methods such as `POST /images/logo.png` reach the application callback. Directory redirects add a missing trailing slash and preserve the query string.

* Supports `ETag` and conditional requests. `HEAD` returns headers only. Multi-range responses support up to 16 ranges. If the combined selection exceeds the file size the server returns the complete file
* In `v6.3.3` this feature is available on `Swoole\Http\Server`. The [coroutine HTTP server](/coroutine/http_server) does not support it. `static_handler_locations` matches path boundaries, so `/static` matches `/static/app.js` and excludes `/static-old/app.js`.

### http_autoindex

Enabling the `http autoindex` function, which is not enabled by default.
### http_index_files

Used in conjunction with `http_autoindex` to specify the list of files to be indexed.

```php
$server->set([
    'document_root' => '/data/webroot/example.com',
    'enable_static_handler' => true,
    'http_autoindex' => true,
    'http_index_files' => ['index.html', 'index.txt'],
]);
```
### http_compression_types / compression_types

?> **Configuration for setting response types to be compressed, applicable to `Swoole\Http\Response` object**

```php
$server->set([
        'http_compression_types' => [
            'text/html',
            'application/json'
        ],
    ]);
```

!> Available in Swoole version `v4.8.12` or later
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

You need to set the root directory for static files and use it with `enable_static_handler`.

Please do not use this feature directly in a public network environment.

```php
$server->set([
    'document_root' => '/data/webroot/example.com', // For versions below v4.4.0, this must be an absolute path
    'enable_static_handler' => true,
]);
```

* When static handling is enabled, matching GET and HEAD requests serve the file directly and skip the application callback
- When using the static file handling feature, you should isolate dynamic PHP code from static files and store static files in a specific directory.
### max_concurrency

?> **Can limit the maximum number of concurrent requests for the `HTTP1/2` service. After exceeding this number, a `503` error will be returned. The default value is 4294967295, which is the maximum value of an unsigned integer.**

```php
$server->set([
    'max_concurrency' => 1000,
]);
```
### worker_max_concurrency

When one-click coroutine is enabled, the `worker` process will continuously receive requests. To avoid excessive pressure, we can set `worker_max_concurrency` to limit the number of requests executed by the `worker` process. When the number of requests exceeds this value, the `worker` process will temporarily store the excess requests in a queue. The default value is 4294967295, which is the maximum value of an unsigned int. If `worker_max_concurrency` is not set but `max_concurrency` is set, the underlying system will automatically set `worker_max_concurrency` equal to `max_concurrency`.

```php
$server->set([
    'worker_max_concurrency' => 1000,
]);
```

Swoole version >= `v5.0.0` is required.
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
