# 协程HTTP/WebSocket客户端

协程版`HTTP`客户端的底层用纯`C`编写，不依赖任何第三方扩展库，拥有超高的性能。

* 支持`Http-Chunk`、`Keep-Alive`特性，支持`form-data`格式
* `HTTP`协议版本为`HTTP/1.1`
* 支持升级为`WebSocket`客户端
* `gzip`压缩格式支持需要依赖`zlib`库
* 客户端仅实现核心的功能，实际项目建议使用 [Saber](https://github.com/swlib/saber)

本页 HTTP 示例使用[本地 HTTP 服务器](/start/start_http_server)（`127.0.0.1:9501`）。测试 `upgrade()` 时请另外启动 [WebSocket 服务器](/start/start_ws_server)（端口 `9502`）。

## 属性

### errCode

错误状态码。当`connect/send/recv/close`失败或者超时时，会自动设置`Swoole\Coroutine\Http\Client->errCode`的值

```php
Swoole\Coroutine\Http\Client->errCode: int
```

`errCode`的值等于`Linux errno`。可使用`socket_strerror`将错误码转为错误信息。

```php
// 如果connect refuse，错误码为111
// 如果超时，错误码为110
echo socket_strerror($client->errCode);
```

!> 参考：[Linux 错误码列表](/other/errno?id=linux)

### body

存储上次请求的返回包体。

```php
Swoole\Coroutine\Http\Client->body: string
```

  * **示例**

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

HTTP状态码，如200、404等。状态码如果为负数，表示连接存在问题。[查看更多](/coroutine_client/http_client?id=getstatuscode)

```php
Swoole\Coroutine\Http\Client->statusCode: int
```

## 方法

### __construct()

构造方法。

```php
Swoole\Coroutine\Http\Client->__construct(string $host, int $port = 0, bool $ssl = false)
```

  * **参数** 

    * **`string $host`**
      * **功能**：目标服务器主机地址【可以为IP或域名，底层自动进行域名解析，若是本地UNIXSocket则应以形如`unix://tmp/your_file.sock`的格式填写；若是域名不需要填写协议头`http://`或`https://`】
      * **默认值**：无
      * **其它值**：无

    * **`int $port`**
      * **功能**：目标服务器主机端口
      * **默认值**：无
      * **其它值**：无

    * **`bool $ssl`**
      * **功能**：是否启用`SSL/TLS`隧道加密，如果目标服务器是https必须设置`$ssl`参数为`true`
      * **默认值**：`false`
      * **其它值**：无

  * **示例**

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

配置[超时和 TLS 校验](/coroutine_client/init)等通用选项以及下列 HTTP/WebSocket 选项。成功返回 `true`。`write_func` 不可调用或 `max_retries` 为负数时会抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。

#### 额外选项

##### 超时控制

设置`timeout`选项，启用HTTP请求超时检测。单位为秒，最小粒度支持毫秒。

```php
$http->set(['timeout' => 3.0]);
```

* 连接超时或被服务器关闭连接，`statusCode`将设置为`-1`
* 在约定的时间内服务器未返回响应，请求超时，`statusCode`将设置为`-2`
* 请求超时后底层会自动切断连接
* 参考[客户端超时规则](/coroutine_client/init?id=超时规则)

##### collect_stats

默认 `false`。设为 `true` 后，每次请求开始时重置 `$client->stats`。在请求完成后读取这个数组。请求失败或某个阶段未执行时，部分字段可能不存在。

| 字段 | 含义 |
| --- | --- |
| `pretransfer_time`、`starttransfer_time`、`total_time` | 从请求开始到准备发送、首次接收数据、请求结束的秒数 |
| `size_upload`、`size_download` | 上传和下载的正文大小，单位为字节 |
| `request_size`、`header_size` | 发出的请求头及正文总字节数、收到的响应头字节数 |
| `primary_ip`、`primary_port`、`local_ip`、`local_port` | 对端和本地的地址及端口 |

先启动[示例 HTTP 服务器](/start/start_http_server)，再运行以下脚本。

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

默认 `0`，表示不重试。负值会抛出异常，大于 `255` 的值按 `255` 处理。建立连接失败时，最多额外尝试 `max_retries` 次。

* 非延迟模式收到 `502` 或 `503` 响应时可以重发请求。启用 [setDefer()](/coroutine_client/http_client?id=setdefer) 后不会根据响应状态自动重发。
* 请求体是流时，重发前会回到发送开始时的偏移量。管道等不可定位的流不会重发。只为允许重复执行的操作开启重试。

```php
$http->set(['max_retries' => 2]);
```

##### keep_alive

设置`keep_alive`选项，启用或关闭HTTP长连接。

```php
$http->set(['keep_alive' => false]);
```

##### websocket_mask

> 由于RFC规定, v4.4.0后此配置默认开启, 但会导致性能损耗, 如服务器端无强制要求可以设置false关闭

`WebSocket`客户端启用或关闭掩码。默认为启用。启用后会对WebSocket客户端发送的数据使用掩码进行数据转换。

```php
$http->set(['websocket_mask' => false]);
```

##### websocket_compression

> 需要`v4.4.12`或更高版本

为`true`时**允许**对帧进行zlib压缩，具体是否能够压缩取决于服务端是否能够处理压缩（根据握手信息决定，参见`RFC-7692`）

需要配合flags参数`SWOOLE_WEBSOCKET_FLAG_COMPRESS`来真正地对具体的某个帧进行压缩，具体使用方法[见此节](/websocket_server?id=frame-compression)

```php
$http->set(['websocket_compression' => true]);
```

##### http_compression

默认 `true`。编译时支持压缩且请求未指定 `Accept-Encoding` 时，客户端会自动添加该头，声明支持的编码。设为 `false` 可关闭自动添加。是否解压响应体由 `body_decompression` 单独控制，默认开启。

##### write_func

回调显式返回 `false` 会中止响应体接收，关闭连接并使请求返回 `false`，`errCode` 为 `ECANCELED`。没有返回值时继续接收。

`v5.1.0` 起可以通过回调逐块处理响应体。`$data` 是本次收到的字节，不保证对应一行或一个完整消息。设置回调后，客户端不再将响应体累积到 `$client->body`。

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

### getPeerCert()

```php
Swoole\Coroutine\Http\Client->getPeerCert(): false|string
```

获取 TLS 对端证书字符串，失败返回 `false`。

### getsockname()

```php
Swoole\Coroutine\Http\Client->getsockname(): array|false
Swoole\Coroutine\Http\Client->getpeername(): array|false
```

分别获取本地地址和对端地址。成功返回数组，失败返回 `false`。

### setMethod()

设置请求方法。仅在当前请求有效，发送请求后会立刻清除method设置。

```php
Swoole\Coroutine\Http\Client->setMethod(string $method): bool
```

  * **参数** 

    * **`string $method`**
      * **功能**：设置方法 
      * **默认值**：无
      * **其它值**：无

      !> 必须为符合`HTTP`标准的方法名称，如果`$method`设置错误可能会被`HTTP`服务器拒绝请求

  * **示例**

```php
$http->setMethod("PUT");
```

### setHeaders()

设置HTTP请求头。

```php
Swoole\Coroutine\Http\Client->setHeaders(array $headers): bool
```

  * **参数** 

    * **`array $headers`**
      * **功能**：设置请求头 【必须为键值对应的数组，底层会自动映射为`$key`: `$value`格式的`HTTP`标准头格式】
      * **默认值**：无
      * **其它值**：无

!> `setHeaders`设置的`HTTP`头在`Coroutine\Http\Client`对象存活期间的每次请求永久有效；重新调用`setHeaders`会覆盖上一次的设置

### setCookies()

设置`Cookie`, 值将会被进行`urlencode`编码, 若想保持原始信息, 请自行用`setHeaders`设置名为`Cookie`的`header`。

```php
Swoole\Coroutine\Http\Client->setCookies(array $cookies): bool
```

  * **参数** 

    * **`array $cookies`**
      * **功能**：设置 `COOKIE` 【必须为键值对应数组】
      * **默认值**：无
      * **其它值**：无

!> -设置`COOKIE`后在客户端对象存活期间会持续保存  
-服务器端主动设置的`COOKIE`会合并到`cookies`数组中，可读取`$client->cookies`属性获得当前`HTTP`客户端的`COOKIE`信息  
-重复调用`setCookies`方法，会覆盖当前的`Cookies`状态，这会丢弃之前服务器端下发的`COOKIE`以及之前主动设置的`COOKIE`

### setData()

设置下一次请求的包体。多次调用会覆盖上次的值。`post($path, $data)` 也会替换已配置的包体。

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

### addFile()

添加POST文件。

!> 使用`addFile`会自动将`POST`的`Content-Type`将变更为`form-data`。`addFile`底层基于`sendfile`，可支持异步发送超大文件。

```php
Swoole\Coroutine\Http\Client->addFile(string $path, string $name, ?string $type = null, ?string $filename = null, int $offset = 0, int $length = 0): bool
```

  * **参数** 

    * **`string $path`**
      * **功能**：文件的路径【必选参数，不能为空文件或者不存在的文件】
      * **默认值**：无
      * **其它值**：无

    * **`string $name`**
      * **功能**：表单的名称【必选参数，`FILES`参数中的`key`】
      * **默认值**：无
      * **其它值**：无

    * **`string $type`**
      * **功能**：文件的`MIME`格式，【可选参数，底层会根据文件的扩展名自动推断】
      * **默认值**：无
      * **其它值**：无

    * **`string $filename`**
      * **功能**：文件名称【可选参数】
      * **默认值**：`basename($path)`
      * **其它值**：无

    * **`int $offset`**
      * **功能**：上传文件的偏移量【可选参数，可以指定从文件的中间部分开始传输数据。此特性可用于支持断点续传。】
      * **默认值**：无
      * **其它值**：无

    * **`int $length`**
      * **功能**：发送数据的尺寸【可选参数】
      * **默认值**：默认为整个文件的尺寸
      * **其它值**：无

  * **示例**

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

使用字符串构建上传文件内容。 

!> `addData`在 `v4.1.0` 以上版本可用

```php
Swoole\Coroutine\Http\Client->addData(string $path, string $name, ?string $type = null, ?string $filename = null): bool
```

  * **参数** 

    * **`string $path`**
      * **功能**：数据内容【必选参数，最大长度不得超过[buffer_output_size](/server/setting?id=buffer_output_size)】
      * **默认值**：无
      * **其它值**：无

    * **`string $name`**
      * **功能**：表单的名称【必选参数，`$_FILES`参数中的`key`】
      * **默认值**：无
      * **其它值**：无

    * **`string $type`**
      * **功能**：文件的`MIME`格式【可选参数，默认为`application/octet-stream`】
      * **默认值**：无
      * **其它值**：无

    * **`string $filename`**
      * **功能**：文件名称【可选参数，默认为`$name`】
      * **默认值**：无
      * **其它值**：无

  * **示例**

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

发起 GET 请求。

```php
Swoole\Coroutine\Http\Client->get(string $path): bool
```

  * **参数** 

    * **`string $path`**
      * **功能**：设置`URL`路径【如`/index.html`，注意这里不能传入`http://domain`】
      * **默认值**：无
      * **其它值**：无

  * **示例**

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

!> 使用`get`会忽略`setMethod`设置的请求方法，强制使用`GET`

### post()

`v6.3.0` 起可传入可推断剩余长度的流。需要指定字节数时使用 [setData()](/coroutine_client/http_client?id=setdata) 和 `execute()`。

发起 POST 请求。

```php
Swoole\Coroutine\Http\Client->post(string $path, mixed $data): bool
```

  * **参数** 

    * **`string $path`**
      * **功能**：设置`URL`路径【如`/index.html`，注意这里不能传入`http://domain`】
      * **默认值**：无
      * **其它值**：无

    * **`mixed $data`**
      * **功能**：请求的包体数据
      * **默认值**：无
      * **其它值**：无

      !> 如果`$data`为数组底层自动会打包为`x-www-form-urlencoded`格式的`POST`内容，并设置`Content-Type`为`application/x-www-form-urlencoded`

  * **注意**

    !> 使用`post`会忽略`setMethod`设置的请求方法，强制使用`POST`

  * **示例**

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

升级为`WebSocket`连接。

```php
Swoole\Coroutine\Http\Client->upgrade(string $path): bool
```

  * **参数** 

    * **`string $path`**
      * **功能**：设置`URL`路径【如`/`，注意这里不能传入`http://domain`】
      * **默认值**：无
      * **其它值**：无

  * **提示**

    * 某些情况下请求虽然是成功的，`upgrade`返回了`true`，但服务器并未设置`HTTP`状态码为`101`，而是`200`或`403`，这说明服务器拒绝了握手请求
    * `WebSocket`握手成功后可以使用`push`方法向服务器端推送消息，也可以调用`recv`接收消息
    * `upgrade`会产生一次[协程调度](/coroutine?id=协程调度)

  * **示例**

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

升级为 WebSocket 后发送消息。成功返回 `true`，失败返回 `false`。`$data` 可以是字符串或 `WebSocket\Frame` 对象。发送二进制数据时使用 `WEBSOCKET_OPCODE_BINARY`。

```php
Swoole\Coroutine\Http\Client->push(mixed $data, int $opcode = SWOOLE_WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): bool
```

默认标记为最后一帧。分片发送时，中间帧不设置 `FIN`，最后一帧设置 `FIN`。

### recv()

```php
Swoole\Coroutine\Http\Client->recv(float $timeout = 0): bool|Swoole\WebSocket\Frame|string
```

`$timeout` 单位为秒。传入 `0` 沿用客户端的超时设置。

* HTTP 延迟接收模式下，成功返回 `true`，此时可以读取 `statusCode`、`headers` 和 `body`。失败返回 `false`，可检查 `errCode`
* WebSocket 握手完成后，收到消息返回 `Frame`，对端关闭连接时可能返回空字符串，接收失败返回 `false`

以下示例在协程内运行，依赖[入门 HTTP 服务](/start/start_http_server)。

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

在完成握手后发送 Ping 控制帧。成功返回 `true`，连接已关闭或发送失败时返回 `false`。

### disconnect()

```php
Swoole\Coroutine\Http\Client->disconnect(int $code = SWOOLE_WEBSOCKET_CLOSE_NORMAL, string $reason = ""): bool
```

发送关闭帧并断开 WebSocket 连接。`$code` 默认为 `1000`，可用 `$reason` 说明原因。成功返回 `true`，失败返回 `false`。

### download()

通过HTTP下载文件。

!> download与get方法的不同是download收到数据后会写入到磁盘，而不是在内存中对HTTP Body进行拼接。因此download仅使用小量内存，就可以完成超大文件的下载。

```php
Swoole\Coroutine\Http\Client->download(string $path, string $file, int $offset = 0): bool
```

  * **参数** 

    * **`string $path`**
      * **功能**：设置`URL`路径
      * **默认值**：无
      * **其它值**：无

    * **`string $file`**
      * **功能**：指定下载内容写入的文件路径【会自动写入到`downloadFile`属性】
      * **默认值**：无
      * **其它值**：无

    * **`int $offset`**
      * **功能**：指定写入文件的偏移量【此选项可用于支持断点续传，可配合`HTTP`头`Range:bytes=$offset`实现】
      * **默认值**：无
      * **其它值**：无

      !> `$offset`为`0`时若文件已存在，底层会自动清空此文件

  * **返回值**

    * 执行成功返回`true`
    * 打开文件失败或底层`fseek()`文件失败返回`false`

  * **示例**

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

获取`HTTP`响应的`cookie`内容。

```php
Swoole\Coroutine\Http\Client->getCookies(): null|array|false
```

!> Cookie信息将经过urldecode解码, 想要获取原始Cookie信息请按照下文自行解析

#### 获取重名`Cookie`或`Cookie`原始头信息

```php
var_dump($client->set_cookie_headers);
```

### getHeaders()

获取响应头，返回类型为 `array|false|null`。`v6.3.0` 起响应头名称总是小写，可用 `$client->headers['content-type'] ?? null` 读取。移除旧的 `lowercase_header` 配置。

```php
Swoole\Coroutine\Http\Client->getHeaders(): null|array|false
```

`body_decompression` 默认开启，仅自动解码一层受支持的内容编码。带响应体且有多层编码时请求失败，错误码为 `SWOOLE_ERROR_HTTP_INVALID_PROTOCOL`。若需自行处理编码，在请求前将此配置设为 `false`。

### getStatusCode()

获取`HTTP`响应的状态码。

```php
Swoole\Coroutine\Http\Client->getStatusCode(): false|int
```

  * **提示**

    * **状态码如果为负数，表示连接存在问题。**

状态码 | v4.2.10 以上版本对应常量 | 说明
---|---|---
-1 | SWOOLE_HTTP_CLIENT_ESTATUS_CONNECT_FAILED | 连接超时，服务器未监听端口或网络丢失，可以读取$errCode获取具体的网络错误码
-2 | SWOOLE_HTTP_CLIENT_ESTATUS_REQUEST_TIMEOUT | 请求超时，服务器未在规定的timeout时间内返回response
-3 | SWOOLE_HTTP_CLIENT_ESTATUS_SERVER_RESET | 客户端请求发出后，服务器强制切断连接
-4 | SWOOLE_HTTP_CLIENT_ESTATUS_SEND_FAILED | 客户端发送失败(此常量Swoole版本>=`v4.5.9`可用，小于此版本请使用状态码)

### getBody()

获取`HTTP`响应的包体内容。

```php
Swoole\Coroutine\Http\Client->getBody(): false|string
```

### close()

关闭连接。

```php
Swoole\Coroutine\Http\Client->close(): bool
```

!> `close`后如果再次请求 `get`、`post` 等方法时，Swoole会帮你重新连接服务器。

### execute()

更底层的`HTTP`请求方法，需要代码中调用[setMethod](/coroutine_client/http_client?id=setmethod)和[setData](/coroutine_client/http_client?id=setdata)等接口设置请求的方法和数据。

```php
Swoole\Coroutine\Http\Client->execute(string $path): bool
```

* **示例**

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

## 函数

内置库在 `Swoole\Coroutine\Http` 命名空间提供以下函数。它们返回 `ClientProxy` 对象。请求失败时可能抛出 `Swoole\Coroutine\Http\Client\Exception`。

### request()

指定请求方法，`$data` 为请求体。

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

### 使用示例

先启动[入门 HTTP 服务](/start/start_http_server)。

```php
use function Swoole\Coroutine\Http\get;

Swoole\Coroutine\run(function () {
    $result = get('http://127.0.0.1:9501/');
    echo $result->getBody();
});
```
