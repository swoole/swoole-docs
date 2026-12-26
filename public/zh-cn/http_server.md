# Http\Server

`Http\Server` 继承自 [Server](/server/init)。以下服务监听 `127.0.0.1:9501`，每次请求返回一行文本。保存为 `server.php`，执行 `php server.php`，再在另一个终端执行 `curl http://127.0.0.1:9501/`。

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

启用 [HTTP/2](/http_server?id=open_http2_protocol) 时，将 `open_http2_protocol` 设为 `true`。以下为 TLS 配置片段，`$ssl_dir` 指向证书目录。

```php
$server = new Swoole\Http\Server("127.0.0.1", 9501, SWOOLE_PROCESS, SWOOLE_SOCK_TCP | SWOOLE_SSL);
$server->set([
    'ssl_cert_file' => $ssl_dir . '/ssl.crt',
    'ssl_key_file' => $ssl_dir . '/ssl.key',
    'open_http2_protocol' => true,
]);
```

**Nginx 反向代理**

如果使用 Nginx 转发请求，可以在现有的 `http` 块中添加以下配置。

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

启动前面的 PHP 服务并加载此配置后，通过 `curl -H "Host: swoole.test" http://127.0.0.1:8080/` 验证代理。

仅当请求来自受信任且会重写 `X-Real-IP` 的反向代理时，才使用 `$request->header['x-real-ip']` 作为客户端地址。

## 方法

### on()

收到完整的 HTTP 请求后，服务器调用 `onRequest`，传入 [Request](/http_server?id=swoolehttprequest) 和 [Response](/http_server?id=swoolehttpresponse)。在 `start()` 之前注册回调。

```php
$http->on('request', function (Swoole\Http\Request $request, Swoole\Http\Response $response) {
    $response->end('Hello Swoole');
});
```

[onConnect](/server/events?id=onconnect) 按连接触发。一个保持连接的客户端可以触发多次 `onRequest`。HTTP 端口由协议解析器处理数据，应用通过 `onRequest` 读取请求。

### start()

```php
Swoole\Http\Server->start(): bool
```

启动服务器并接收请求。进程模式与启动流程见 [Server->start()](/server/methods?id=start)。

## Swoole\Http\Request

`$request->fd` 是连接标识。HTTP/2 在同一连接上复用多个流，`$request->streamId` 标识当前流，HTTP/1 请求的值为 `0`。独立调用 [Request::create()](/http_server?id=create) 时没有关联的客户端连接。

未填充的数组属性可能为 `null`。访问可选字段时可使用 `$request->get['page'] ?? 1`。 下文中引用 `$request` 或 `$response` 的片段可放入 `onRequest` 回调。`echo` 和 `var_dump()` 输出到 Worker 的标准输出。向客户端返回内容请用 [end()](/http_server?id=end)。

### header

```php
Swoole\Http\Request->header: ?array
```

请求头名称转为小写。重复的同名头可能表示为数组，读取时应处理缺失、单值和多值情况。带数字的键遵循 PHP 数组的转换规则，例如 `'123'` 会成为整数 `123`，`'0123'` 仍是字符串。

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

`$request->trailer` 保存 HTTP/2 请求末尾的字段。重复字段可为数组。尾部字段不会覆盖 `header`，也不会重新解析 Cookie 或请求体。HTTP/1 解析器忽略请求尾部字段，此属性为 `null`。

### server

```php
Swoole\Http\Request->server: ?array
```

键名为小写。独立解析时只能获取报文和解析时间等信息。地址、端口等连接信息由服务器填充。

| 键 | 含义 |
| --- | --- |
| `request_method` | 大写方法名，`v6.3.0` 起支持 `QUERY` |
| `request_uri` | 不含查询字符串的原始路径 |
| `path_info` | 解码后的路径 |
| `query_string` | 不含 `?` 的查询字符串，没有查询参数时可能不存在 |
| `request_time` | Worker 处理请求时的 Unix 时间戳，单位为秒 |
| `request_time_float` | 带小数的 Unix 时间戳，单位为秒 |
| `master_time` | 连接上次接收数据的时间，单位为秒 |
| `server_protocol` | `HTTP/1.0`、`HTTP/1.1` 或 `HTTP/2` |
| `server_addr`、`server_port` | 本地地址和端口 |
| `remote_addr`、`remote_port` | 对端地址和端口 |

```php
echo $request->server['request_method'];
```

下面的示例无需启动服务器。`QUERY` 的查询参数和 URL 编码的表单正文分别进入 `get` 和 `post`。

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

查询字符串的解析结果，与请求方法无关。例如，可以请求 `/?hello=123`。

```php
echo $request->get['hello'] ?? 'guest', PHP_EOL;
var_dump($request->get ?? []);
```

查询参数、URL 编码的表单字段和 Cookie 的解析数量分别受 PHP `max_input_vars` 限制。超出限制会产生警告，超出的字段不会加入相应数组。

### post

```php
Swoole\Http\Request->post: ?array
```

表单字段。解析 `application/x-www-form-urlencoded` 正文需要启用 [http_parse_post](/http_server?id=http_parse_post)。JSON 等其他格式请用 [getContent()](/http_server?id=getcontent) 读取。请求大小受 [package_max_length](/server/setting?id=package_max_length) 限制，大文件上传另见 [upload_max_filesize](/http_server?id=upload_max_filesize)。

```php
echo $request->post['hello'] ?? '', PHP_EOL;
```

### cookie

```php
Swoole\Http\Request->cookie: ?array
```

启用 [http_parse_cookie](/http_server?id=http_parse_cookie) 时，`cookie` 包含已解码的值。原始 Cookie 头仍保存在 `$request->header['cookie']` 中。

```php
echo $request->cookie['username'] ?? 'guest', PHP_EOL;
```

### files

```php
Swoole\Http\Request->files: ?array
```

`multipart/form-data` 上传的文件按表单字段名索引。单个文件包含 `name`、`type`、`tmp_name`、`error` 和 `size`。嵌套字段的结构取决于 [http_parse_files](/http_server?id=http_parse_files)。

在 `onRequest` 中检查上传结果和文件大小。以下示例接受名为 `avatar` 的文件，限制为 128 KiB，成功时返回文件字节数。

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

`$request->tmpfiles` 列出上传临时文件的路径。请求对象销毁时会清理临时文件。需要保留文件时，在此之前调用 `move_uploaded_file()`。

### getContent()

```php
Swoole\Http\Request->getContent(): string|false
```

读取请求体，别名为 `rawContent()`。`getContent()` 自 `v4.5.0` 可用。支持 HTTP/1 和 HTTP/2。分块传输时返回拼接后的数据。空正文返回空字符串，上下文无效时返回 `false`。经过大文件预处理的请求请从 `files` 读取上传文件。

### getData()

```php
Swoole\Http\Request->getData(): string|false
```

读取 HTTP/1 请求报文，包括请求行、请求头和正文。HTTP/2 下发出警告并返回 `false`。上下文无效时返回 `false`。

### create()

```php
Swoole\Http\Request::create(array $options = []): Swoole\Http\Request
```

从 `4.6.0` 起可以独立解析 HTTP/1 请求。每个对象只解析一个请求。以下选项属于 `Request::create()`，名称与服务器的 `set()` 选项有所不同。

| 选项 | 默认值 | 作用 |
| --- | --- | --- |
| `parse_cookie` | `true` | 将 Cookie 解析到 `$request->cookie` |
| `parse_body` | `true` | 解析 URL 编码的表单，关闭后仍可通过 `getContent()` 读取正文 |
| `parse_files` | `true` | 以 PHP `$_FILES` 布局组织嵌套字段，与 [http_parse_files](/http_server?id=http_parse_files) 的默认值不同 |
| `upload_tmp_dir` | `sys_get_temp_dir()` | 保存上传临时文件的目录 |
| `enable_compression` | 取决于编译选项 | 编译了压缩支持时默认启用 |
| `compression_level` | `1` | 压缩级别，负值按 `0` 处理 |
| `websocket_compression` | `false` | WebSocket 压缩协商，需要 zlib |

### parse()

```php
Swoole\Http\Request->parse(string $data): int|false
```

返回本次从 `$data` 消费的字节数。没有有效请求上下文或请求已完成时返回 `false`。请用 `=== false` 判断失败，用 [isCompleted()](/http_server?id=iscompleted) 判断请求是否完整。

一次读取可能包含下一条请求。保留未消费的字节，交给新建的请求对象。`getData()` 只包含当前请求的原始报文，`getContent()` 返回正文。

### isCompleted()

```php
Swoole\Http\Request->isCompleted(): bool
```

解析完整请求后返回 `true`。数据不完整或请求上下文不可用时返回 `false`。下例分两次传入第一个请求，第二次传入的数据还包含一个完整的 GET 请求。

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

`v4.6.2` 起可用。返回大写的请求方法，上下文无效时返回 `false`。

```php
var_dump($request->server['request_method']);
var_dump($request->getMethod());
```

## Swoole\Http\Response

在 `onRequest` 中设置状态码和响应头，再调用 [end()](/http_server?id=end) 或 [sendfile()](/http_server?id=sendfile) 完成响应。`$response->fd` 是连接标识。`header`、`cookie` 和 `trailer` 数组按需创建，也可调用 `initHeader()` 初始化。 WebSocket 升级与收发方法见 [协程 WebSocket 服务器](/coroutine/ws_server?id=upgrade)。

!> 若响应对象销毁时尚未发送响应头、未分离且连接仍可用，底层会尝试结束响应。未显式设置状态时，此路径会返回 `500`。请主动结束响应。

### header() :id=setheader

在发送响应体之前设置响应头，也可调用 `setHeader()`。成功返回 `true`，失败返回 `false`。

```php
Swoole\Http\Response->header(string $key, string|array|\Stringable $value, bool $format = true): bool
```

用数组设置同名头的多个值。`v6.3.0` 起也可以传入实现 `Stringable` 的对象。`$format` 控制是否规范化头名称。

字段名最多 127 字节。超过限制时产生警告并返回 `false`。默认格式化时，HTTP/2 字段名转为小写。

```php
$response->header('Content-Type', 'text/plain');
$response->header('Link', ['</a.css>; rel=preload; as=style', '</b.js>; rel=preload; as=script']);
```

### initHeader()

```php
Swoole\Http\Response->initHeader(): bool
```

初始化响应的 `header`、`cookie` 和 `trailer` 数组。成功返回 `true`，响应上下文不可用时返回 `false`。 已设置的字段会保留。

### ping()

```php
Swoole\Http\Response->ping(string $data = ''): bool
```

在 HTTP/2 连接上发送 PING 帧，成功返回 `true`，失败返回 `false`。在 `6.3.3` 中 HTTP/2 始终发送 8 个零字节，`$data` 仅用于 [WebSocket Ping](/coroutine/ws_server?id=ping)。普通 HTTP/1 请求会产生警告并返回 `false`。

### goaway()

```php
Swoole\Http\Response->goaway(int $error_code = SWOOLE_HTTP2_ERROR_NO_ERROR, string $debug_data = ''): bool
```

在 HTTP/2 连接上发送 GOAWAY 帧，通知对端停止新建流，让已有流完成。成功返回 `true`，失败返回 `false`。帧包含最后处理的流标识和错误码。`$debug_data` 最多占对端最大帧载荷减去 8 字节，超过时产生警告并返回 `false`。普通 HTTP/1 请求也会产生警告并返回 `false`。

### trailer()

```php
Swoole\Http\Response->trailer(string $key, string $value): bool
```

设置响应尾部字段，在 `end()` 前调用。字段名转为小写，同名字段以最后一次设置为准。成功返回 `true`。名称超过 127 字节时产生警告并返回 `false`。

* HTTP/1.1 需要先用 [write()](/http_server?id=write) 启用分块传输。可在首次写入前通过 `Trailer` 响应头声明字段名。仅调用 `end($body)` 发送定长响应时不会发送尾部字段
* HTTP/2 使用末尾的 HEADERS 帧。读取请求尾部字段见 [Request->trailer](/http_server?id=request-trailer)

以下服务通过两种协议发送两行正文和 `x-count: 2`。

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

另开终端分别请求。第二条命令需要支持 HTTP/2 的 curl。

```shell
curl --http1.1 -i http://127.0.0.1:9501/
curl --http2-prior-knowledge -i http://127.0.0.1:9501/
```

### cookie()

```php
Swoole\Http\Response->cookie(Swoole\Http\Cookie|string $name_or_object, string $value = '', int $expires = 0, string $path = '/', string $domain = '', bool $secure = false, bool $httponly = false, string $samesite = '', string $priority = '', bool $partitioned = false): bool
```

在发送响应头之前添加 `Set-Cookie`，别名为 `setCookie()`。成功返回 `true`，失败返回 `false`。可传入名称和值，也可以将配置好的 `Cookie` 对象作为唯一参数。

* `$expires` 为 Unix 时间戳，`0` 表示会话 Cookie。`$path` 和 `$domain` 限定作用范围
* `$secure` 要求使用安全连接，`$httponly` 限制脚本访问。`$samesite`、`$priority` 和 `$partitioned` 对应同名 Cookie 属性。使用 `Partitioned` 时也要设置 `Secure`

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

别名为 `setRawCookie()`。传入字符串名称时，值不做 URL 编码。传入 `Cookie` 对象时使用该对象的编码设置。6.3.3 注册此方法时复用了 `cookie()` 的参数信息，命名参数请使用 `name_or_object`。

### Cookie 对象 :id=cookie-object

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

`$encode` 控制是否对值进行 URL 编码。`with*()` 方法支持链式调用。`toArray()` 读取各属性，`toString()` 生成响应头中的值，失败时返回 `false`。`reset()` 清空已设置的属性。

`toString()` 校验名称、值、路径、域名和过期时间。校验失败时会发出警告并返回 `false`，已设置的属性仍保留，修正后可以重试。`reset()` 同时恢复默认的 URL 编码行为，即使构造时传入了 `false`。重复调用构造方法会抛出 `Error`。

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

别名为 `setStatusCode()`。在发送响应头前设置状态。成功返回 `true`，上下文无效时返回 `false`。

HTTP/1.1 可指定原因短语。省略或传入空字符串时使用内置短语，例如 `200 OK`。未收录的状态码会保留原值，例如 `499 Unknown Status`。`$reason` 含 CR、LF 或 NUL 时会发出警告，返回 `false` 并保留原状态。HTTP/2 只传输状态码。

```php
$response->status(202, 'Queued');
$response->end('Accepted');
```

### gzip()

6.3.3 不提供 `Response->gzip()`。在服务启动前设置 [http_compression](/http_server?id=http_compression)，由服务器根据请求的 `Accept-Encoding`、响应类型和长度决定是否压缩。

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

设置 `Location`、状态码并结束响应。默认为临时重定向 `302`，可指定 `301` 表示永久重定向。成功返回 `true`，失败返回 `false`。以下代码放在旧地址的处理分支，调用后直接返回。

```php
$response->redirect('/new', 301);
```

### write()

```php
Swoole\Http\Response->write(string $content): bool
```

分段发送正文。首次调用会发送响应头并关闭自动压缩。成功返回 `true`，失败返回 `false`。每次写入都应检查返回值。传入空字符串会产生警告并返回 `false`，HTTP/1.1 此时可能已发送响应头。

* HTTP/1.1 使用分块传输。预先设置的 `Content-Length` 会被忽略并产生警告
* HTTP/2 使用 DATA 帧，受流和连接的发送窗口限制

最后一段可以传给 [end()](/http_server?id=end)。完整示例见 [trailer()](/http_server?id=trailer)。

```php
$response->header('Content-Type', 'text/plain');
if ($response->write("first\n")) {
    $response->end("last\n");
}
```

### sendfile()

以文件作为响应体。先设置 `Content-Type`，不要先调用 `write()`。成功提交后无需调用 `end()`。

```php
Swoole\Http\Response->sendfile(Swoole\SendFile|string $filename, int $offset = 0, int $length = 0, bool $delete_file = false): bool
```

路径形式按字节指定偏移量和长度，长度为 `0` 时发送到文件末尾。成功返回 `true`，失败返回 `false`。从 `v6.3.0` 起可传入 [SendFile 对象](/sendfile)或指定 `delete_file: true`，两种方式不可混用。

负数偏移量、负数长度或超出文件范围会产生警告并返回 `false`。传入 `SendFile` 对象时再指定其他参数会抛出 `ValueError`。

在脚本旁创建仅含 `abcdef` 的 `sample.txt`。下例返回 `cde`。

```php
$response->header('Content-Type', 'text/plain');
$response->sendfile(__DIR__ . '/sample.txt', 2, 3);
```

### end()

```php
Swoole\Http\Response->end(?string $content = null): bool
```

发送可选的最后一段正文并结束响应。成功返回 `true`，失败返回 `false`。每个响应只结束一次。HTTP/1.1 分块响应会在最后一段后发送结束块和已设置的尾部字段。HTTP/2 结束当前流，其他流可以继续传输。

一次发送的数据超过 [buffer_output_size](/server/setting?id=buffer_output_size) 时可能失败。大响应可使用 [write()](/http_server?id=write) 分段发送，普通文件可使用 [sendfile()](/http_server?id=sendfile)。

### detach()

```php
Swoole\Http\Response->detach(): bool
```

分离后，响应对象销毁时不会自动结束响应。成功返回 `true`。上下文无效、响应已结束或已分离时返回 `false`。

**跨进程响应**

在 `SWOOLE_PROCESS` 模式下，可将连接标识交给 Task Worker，通过 [Response::create()](/http_server?id=response-create) 重新创建 HTTP/1 响应。客户端可能已断开，先检查返回值。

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

**自行发送 HTTP/1.1 响应**

分离后，也可通过 [Server->send()](/server/methods?id=send) 发送完整报文。此时应用负责计算正文长度并管理连接。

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

为现有连接创建响应对象。`6.3.3` 的反射信息显示第一个参数默认值为 `-1`，但实现要求至少传入一个参数，无参调用会抛出 `ArgumentCountError`。

```php
Swoole\Http\Response::create(object|array|int $server, int $fd = -1): Swoole\Http\Response|false
```

| 调用方式 | 行为 |
| --- | --- |
| `Response::create($server, $fd)` | 先检查连接标识。无效时产生警告并返回 `false` |
| `Response::create($fd)` | 使用当前服务器。创建时不检查连接是否存在，发送仍可能失败 |
| `Response::create($socket)` | 绑定 `Coroutine\Socket`，可通过 `$response->socket` 访问 |
| `Response::create([$server, $request], $fd)` | 绑定自行解析的请求，仍须传入连接标识 |
| `Response::create([$socket, $request])` | 绑定自行解析的请求和协程套接字 |

同一个请求同时只能绑定一个响应。重复绑定会抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。`detach()` 后旧对象仍可能持有请求上下文。以下 HTTP/1.1 示例只使用服务器和连接标识，响应只发送一次。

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

`v4.6.0` 起可用。响应上下文存在、尚未结束且尚未分离时返回 `true`，否则返回 `false`。这只反映对象状态，发送仍可能失败。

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

## 配置选项

### http_parse_cookie

默认 `true`。关闭后不填充 `$request->cookie`，仍可从 `$request->header['cookie']` 读取原始字段。

```php
$server->set([
    'http_parse_cookie' => false,
]);
```

### http_parse_post

默认 `true`。控制 `application/x-www-form-urlencoded` 正文的自动解析。关闭后仍可使用 `getContent()` 读取正文。`multipart/form-data` 的普通字段和上传文件仍会解析。

```php
$server->set([
    'http_parse_post' => false,
]);
```

### http_parse_files

默认 `false`。控制嵌套文件字段的数组布局，两种模式都会接收文件。例如，对于名为 `form[file]` 的上传字段，可按下表读取文件名。

| 设置 | 文件名 |
| --- | --- |
| `false` | `$request->files['form']['file']['name']` |
| `true` | `$request->files['form']['name']['file']`，与 PHP `$_FILES` 一致 |

单个 `avatar` 字段在两种模式下都使用 `$request->files['avatar']['name']`。独立调用 [Request::create()](/http_server?id=create) 时，选项名为 `parse_files`，默认 `true`。

```php
$server->set([
    'http_parse_files' => false,
]);
```

### http_compression

编译了压缩支持时默认开启。服务器根据 `Accept-Encoding` 协商编码。先比较 `q` 权重，同等权重的压缩算法按 `br`、`gzip`、`deflate`、`zstd` 依次选择已编译的算法。显式的 `q=0` 排除该编码，优先于通配符 `*`。

`gzip` 和 `deflate` 依赖 zlib，`br` 依赖 Brotli，`zstd` 依赖 Zstandard。使用 `php --ri swoole` 查看编译特性。调用 [write()](/http_server?id=write) 会关闭本次响应的自动压缩。

```php
$server->set([
    'http_compression' => false,
]);
```

### http_compression_level / compression_level / http_gzip_level

默认 `1`。负值按 `0` 处理。`gzip` 和 `deflate` 将 `0` 按 `1` 处理，最高为 `9`。`br` 和 `zstd` 分别受各自库的压缩级别上限约束。要禁用压缩，请配置 `http_compression`。

### http_compression_min_length / compression_min_length

自 `v4.6.3` 可用，默认 `20` 字节。正文长度**达到或超过**阈值才参与压缩。负值会抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。

```php
$server->set([
    'compression_min_length' => 128,
]);
```

### upload_tmp_dir

指定上传临时目录。服务器会尝试创建缺失的目录，创建失败时抛出 `Swoole\Exception`。请确保 Worker 有写入权限。

```php
$server->set([
    'upload_tmp_dir' => __DIR__ . '/uploads',
]);
```

### upload_max_filesize

默认 `0`，关闭大文件预处理。负值会抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。

在 HTTP/1 服务中，对于带 `Content-Length` 的 `multipart/form-data` 上传，当请求头与正文总长度超过 `package_max_length` 且此项大于 `0` 时，服务器可预先将文件写入临时目录。此时单个文件超过 `upload_max_filesize` 会返回 `413`。

```php
$server->set([
    'package_max_length' => 64 * 1024,
    'upload_max_filesize' => 128 * 1024,
]);
```

上例中，触发预处理后，128 KiB 的文件可以通过，多 1 字节就会被拒绝。**未触发预处理的请求不受此项限制**。若业务需要统一限制，请同时在回调内检查 [files](/http_server?id=files) 中的 `size`。

### enable_static_handler

默认 `false`，需设置 [document_root](/http_server?id=document_root)。在 `v6.3.0` 中，内置处理器仅响应 `GET` 和 `HEAD`。其他方法交给应用回调，如 `POST /images/logo.png`。访问目录路径缺少末尾的 `/` 时会重定向并保留查询字符串。

* 支持 `ETag` 和条件请求。`HEAD` 只发送响应头。多段范围请求最多处理 16 段，所选字节总数超过文件大小时回退为完整响应
* `v6.3.3` 中此功能仅适用于 `Swoole\Http\Server`。[协程 HTTP 服务器](/coroutine/http_server)不支持该功能。`static_handler_locations` 按路径边界匹配，`/static` 可匹配 `/static/app.js`，不会匹配 `/static-old/app.js`。

### http_autoindex

默认 `false`。访问目录且没有匹配到索引文件时，开启此项会列出目录内容。

### http_index_files

依次查找目录中的索引文件，优先返回第一个匹配项。即使关闭 `http_autoindex`，也可以提供索引文件。以下示例优先返回 `public/index.html`。

```php
$server->set([
    'document_root' => __DIR__ . '/public',
    'enable_static_handler' => true,
    'http_autoindex' => true,
    'http_index_files' => ['index.html', 'index.txt'],
]);
```

### http_compression_types / compression_types

自 `v4.8.12` 可用。指定参与压缩的响应类型。值必须是数组，否则抛出 `Swoole\Exception`。非空的类型集合会在服务启动时启用压缩，即使同时设置了 `http_compression => false`。

```php
$server->set([
    'http_compression_types' => ['text/html', 'application/json'],
]);
```

### url_rewrite_rules

静态文件处理器按数组顺序尝试改写请求路径。键和值均为字符串。普通键匹配路径前缀，保留后面的部分。用 `~` 包围的键按 C++ `std::regex` 处理，替换字符串可引用 `$1` 等捕获组。无效正则会被忽略。

例如，将 `public/static/42.html` 放在脚本所在目录下。以下两个 URL 都映射到该文件，浏览器地址保持不变。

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

?> **设置静态处理器的路径。类型为数组，默认不启用。**

!> Swoole版本 >= `v4.4.0` 可用

```php
$server->set([
    'static_handler_locations' => ['/static', '/app/images'],
]);
```

* 类似于`Nginx`的`location`指令，可以指定一个或多个路径为静态路径。只有`URL`在指定路径下才会启用静态文件处理器，否则会视为动态请求。
* `location`项必须以/开头
* 支持多级路径，如`/app/images`
* 启用`static_handler_locations`后，如果请求对应的文件不存在，将直接返回404错误

### open_http2_protocol

启用 HTTP/2 协议解析，默认 `false`。Swoole 6.3 默认编译 HTTP/2 支持。

### http2_cancel_on_stream_reset

?> Swoole >= `v6.3.0`

默认 `false`。在 `Http\Server` 上开启时，需要同时启用 `open_http2_protocol` 和 `enable_coroutine`。客户端发送 `RST_STREAM` 后，尚在排队的请求会跳过回调，已执行的请求协程会收到 [Coroutine\CanceledException](/coroutine/coroutine?id=cancel)。

!> 在请求协程内捕获异常。未捕获的异常会导致 Worker 退出。可在 `finally` 中释放资源。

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

流重置时，`getReason()` 返回数组，包含连接标识 `session_id`、流标识 `stream_id`、HTTP/2 错误码 `code` 和 `message`（`HTTP2 Stream Reset`）。

### document_root

静态文件根目录。启用 [enable_static_handler](/http_server?id=enable_static_handler) 后，匹配的 GET、HEAD 请求直接返回静态文件。将 PHP 代码放在根目录之外。

```php
$server->set([
    'document_root' => __DIR__ . '/public',
    'enable_static_handler' => true,
]);
```

### max_concurrency

限制整个服务器同时处理的 HTTP/1 和 HTTP/2 请求数。达到上限后，新请求返回 `503`。默认 `4294967295`，传入的整数限制在 `1` 到 `4294967295` 之间，`0` 按 `1` 处理。

```php
$server->set([
    'max_concurrency' => 1000,
]);
```

### worker_max_concurrency

自 `v5.0.0` 可用。限制单个 Worker 同时处理的请求数。超出的请求在 Worker 内排队。默认值及取值范围与 `max_concurrency` 相同。仅设置全局上限时，仍处于默认值的 Worker 上限会继承该值。

```php
$server->set([
    'worker_max_concurrency' => 1000,
]);
```

### http2_header_table_size

设置本端用于解码 HTTP/2 头的 HPACK 动态表大小，默认 `4096` 字节。

以下六个 HTTP/2 协议选项可通过 `Server->set()` 传入。协程客户端可在创建对象前通过 `Coroutine::set()` 设置默认值。传入负数会抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。本端设置与对端公布的参数分开保存。

以下脚本可直接查看本端配置，无需建立网络连接。

```php
<?php
Swoole\Coroutine::set(['http2_header_table_size' => 8192]);
$client = new Swoole\Coroutine\Http2\Client('127.0.0.1', 9501);
print_r($client->stats('local_settings'));
```

### http2_enable_push

默认 `0`。客户端通过 `SETTINGS_ENABLE_PUSH` 告知对端是否允许推送。服务器发送的 SETTINGS 帧不包含此项。设置此项不会让服务器主动推送资源。

### http2_max_concurrent_streams

?> 设置单个HTTP/2连接允许同时处于活动状态的流的最大数量。【默认值：`128`】

```php
$server->set([
    'http2_max_concurrent_streams' => 128,
]);
```

达到限制后，服务器会使用`REFUSED_STREAM`拒绝新建流，现有流可以继续处理，HTTP/2连接不会因此关闭。

!> 从 Swoole `v6.3.0` 起，服务器会强制执行此限制，默认值由无符号整数最大值调整为`128`

### http2_init_window_size

单个流的初始接收窗口，默认 `65535` 字节。对端按此窗口控制流上的数据发送量。连接级窗口单独管理。

### http2_max_frame_size

本端允许接收的单帧最大载荷，默认 `16384` 字节，不包含 `9` 字节帧头。协议允许的范围是 `16384` 到 `16777215` 字节。发送时遵循对端公布的上限。

### http2_max_header_list_size

通过 SETTINGS 向对端公布本端愿意接收的头列表大小，默认 `4294967295` 字节。它是给对端的提示。要限制服务器实际解码的字段数量，请设置 [http2_max_headers](/http_server?id=http2_max_headers)。

```php
$server->set(['http2_max_header_list_size' => 65536]);
```

### http2_max_headers

从 `6.3.0` 起，服务器限制每个 HTTP/2 请求解码的头字段数量，默认 `1000`。伪头字段和拆成多个 HPACK 条目的 `Cookie` 分别计数。超过上限时，服务器拒绝请求，以 `ENHANCE_YOUR_CALM` 重置对应的流。连接上的其他流可以继续使用。设置正整数可修改此限制，`0` 保留当前值。

```php
$server->set(['http2_max_headers' => 1000]);
```
