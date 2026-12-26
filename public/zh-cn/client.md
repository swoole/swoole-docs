# Swoole\Client

`Swoole\Client`以下简称`Client`，提供了`TCP/UDP/UnixSocket`的客户端的封装代码，使用时仅需 `new Swoole\Client` 即可。可用于`FPM/Apache`环境。  
相对传统的[streams](https://www.php.net/streams)系列函数，有几大优势：

  * `stream`函数存在默认超时时间较长，对端响应时间过长，可能导致长时间阻塞
  * `stream`函数的`fread`默认缓存区尺寸为`8192`长度限制，无法支持`UDP`的大包
  * `Client`支持`waitall`，在有确定包长度时可一次取完，不必循环读取
  * `Client`支持`UDP Connect`，解决了`UDP`串包问题
  * `Client`是纯`C`的代码，专门处理`socket`，`stream`函数非常复杂。`Client`性能更好
  * 可以使用[swoole_client_select](/client?id=swoole_client_select)函数实现多个`Client`的并发控制

### 完整示例

```php
$client = new Swoole\Client(SWOOLE_SOCK_TCP);
if (!$client->connect('127.0.0.1', 9501, -1)) {
    exit("connect failed. Error: {$client->errCode}\n");
}
$client->send("hello world\n");
echo $client->recv();
$client->close();
```

## 方法

### __construct()

构造方法

```php
Swoole\Client->__construct(int $type, bool $async = SWOOLE_SOCK_SYNC, string $id = '')
```

* **参数** 

  * **`int $type`**
    * **功能**：表示`socket`的类型【支持`SWOOLE_SOCK_TCP`、`SWOOLE_SOCK_TCP6`、`SWOOLE_SOCK_UDP`、`SWOOLE_SOCK_UDP6`】具体意义参考[此节](/server/methods?id=__construct)
    * **默认值**：无
    * **其它值**：无

  * **`bool $async`**
    * **功能**：同步阻塞模式，只能设置为`false`，若要使用异步回调模式，请使用`Swoole\Async\Client`
    * **默认值**：`false`
    * **其它值**：无

  * **`string $id`**
    * **功能**：用于长连接的`Key`【默认使用`IP:PORT`作为`key`。相同的`key`，即使 new 两次也只用一个TCP连接】
    * **默认值**：`IP:PORT`
    * **其它值**：无

!> 可以使用底层提供的宏来指定类型，请参考 [常量定义](/consts)

#### 在 PHP-FPM/Apache 中创建长连接

```php
$cli = new Swoole\Client(SWOOLE_SOCK_TCP | SWOOLE_KEEP);
```

加入 [SWOOLE_KEEP](/client?id=swoole_keep) 标志后，创建的`TCP`连接在PHP请求结束或者调用`$cli->close()`时并不会关闭。下一次执行`connect`调用时会复用上一次创建的连接。长连接保存的方式默认是以`ServerHost:ServerPort`为`key`的。可以在第`3`个参数内指定`key`。

`Client`对象析构会自动调用[close](/client?id=close)方法关闭`socket`

#### 在 Server 中使用 Client

  * 必须在事件[回调函数](/server/events)中使用`Client`。
  * `Server`可以用任何语言编写的 `socket client`来连接。同样`Client`也可以去连接任何语言编写的`socket server`

!> 在`Swoole4+`协程环境下使用此`Client`会导致退步为[同步模型](/learn?id=同步io异步io)。

### set()

设置客户端参数，必须在 [connect](/client?id=connect) 前执行。

```php
Swoole\Client->set(array $settings): bool
```

可用的配置选项参考 Client - [配置选项](/client?id=配置)

### connect()

连接到远程服务器。

```php
Swoole\Client->connect(string $host, int $port = 0, float $timeout = 0.5, int $sock_flag = 0): bool
```

* **参数** 

  * **`string $host`**
    * **功能**：服务器地址【支持自动异步解析域名，`$host`可直接传入域名】
    * **默认值**：无
    * **其它值**：无

  * **`int $port`**
    * **功能**：服务器端口
    * **默认值**：无
    * **其它值**：无

  * **`float $timeout`**
    * **功能**：设置超时时间
    * **值单位**：秒【支持浮点型，如`1.5`表示`1s`+`500ms`】
    * **默认值**：`0.5`
    * **其它值**：无

  * **`int $sock_flag`**
    - 在`UDP`类型时表示是否启用`udp_connect` 设定此选项后将绑定`$host`与`$port`，此`UDP`将会丢弃非指定`host/port`的数据包。
    - 在`TCP`类型，`$sock_flag=1`表示设置为非阻塞`socket`，之后此fd会变成[异步IO](/learn?id=同步io异步io)，`connect`会立即返回。如果将`$sock_flag`设置为`1`，那么在`send/recv`前必须使用[swoole_client_select](/client?id=swoole_client_select)来检测是否完成了连接。

* **返回值**

  * 成功返回`true`
  * 失败返回`false`，请检查`errCode`属性获取失败原因

* **同步模式**

`connect`方法会阻塞，直到连接成功并返回`true`。这时候就可以向服务器端发送数据或者收取数据了。

```php
if ($cli->connect('127.0.0.1', 9501)) {
      $cli->send("data");
} else {
      echo "connect failed.";
}
```

如果连接失败，会返回`false`

> 同步`TCP`客户端在执行`close`后，可以再次发起`Connect`创建新连接到服务器

* **失败重连**

`connect`失败后如果希望重连一次，必须先进行`close`关闭旧的`socket`，否则会返回`EINPROCESS`错误，因为当前的`socket`正在连接服务器，客户端并不知道是否连接成功，所以无法再次执行`connect`。调用`close`会关闭当前的`socket`，底层重新创建新的`socket`来进行连接。

!> 启用 [SWOOLE_KEEP](/client?id=swoole_keep) 长连接后，`close`调用的第一个参数要设置为`true`表示强行销毁长连接`socket`

```php
if ($socket->connect('127.0.0.1', 9502) === false) {
    $socket->close(true);
    $socket->connect('127.0.0.1', 9502);
}
```

* **UDP Connect**

默认底层并不会启用`udp connect`，一个`UDP`客户端执行`connect`时，底层在创建`socket`后会立即返回成功。这时此`socket`绑定的地址是`0.0.0.0`，任何其他对端均可向此端口发送数据包。

如`$client->connect('192.168.1.100', 9502)`，这时操作系统为客户端`socket`随机分配了一个端口`58232`，其他机器，如`192.168.1.101`也可以向这个端口发送数据包。

?> 未开启`udp connect`，调用`getsockname`返回的`host`项为`0.0.0.0`

将第`4`项参数设置为`1`，启用`udp connect`，`$client->connect('192.168.1.100', 9502, 1, 1)`。这时将会绑定客户端和服务器端，底层会根据服务器端的地址来绑定`socket`绑定的地址。如连接了`192.168.1.100`，当前`socket`会被绑定到`192.168.1.*`的本机地址上。启用`udp connect`后，客户端将不再接收其他主机向此端口发送的数据包。

### recv()

从服务器端接收数据。

```php
Swoole\Client->recv(int $size = 65536, int $flag = 0): string|false
```

* **参数** 

  * **`int $size`**
    * **功能**：接收数据的缓存区最大长度【此参数不要设置过大，否则会占用较大内存】
    * **默认值**：无
    * **其它值**：无

  * **`int $flag`**
    * **功能**：可设置额外的参数【如[Client::MSG_WAITALL](/client?id=swooleclientmsg_waitall)】,具体哪些参数参考[此节](/client?id=常量)
    * **默认值**：无
    * **其它值**：无

* **返回值**

  * 成功收到数据返回字符串
  * 连接关闭返回空字符串
  * 失败返回 `false`，并设置`$client->errCode`属性

* **EOF/Length协议**

  * 客户端启用了`EOF/Length`检测后，无需设置`$size`和`$waitall`参数。扩展层会返回完整的数据包或者返回`false`，参考[协议解析](/client?id=协议解析)章节。
  * 当收到错误的包头或包头中长度值超过[package_max_length](/server/setting?id=package_max_length)设置时，`recv`会返回空字符串，PHP代码中应当关闭此连接。

### send()

发送数据到远程服务器，必须在建立连接后，才可向对端发送数据。

```php
Swoole\Client->send(string $data, int $flag = 0): false|int
```

* **参数** 

  * **`string $data`**
    * **功能**：发送内容【支持二进制数据】
    * **默认值**：无
    * **其它值**：无

* **返回值**

  * 成功发送，返回已发数据长度
  * 失败返回`false`，并设置`errCode`属性

* **提示**

  * 如果未执行`connect`，调用`send`会触发警告
  * 发送的数据没有长度限制
  * 发送的数据太大Socket缓存区塞满，程序会阻塞等待可写

### sendfile()

发送文件到服务器，本函数是基于`sendfile`操作系统调用实现

```php
Swoole\Client->sendfile(string $filename, int $offset = 0, int $length = 0): bool
```

!> sendfile不能用于UDP客户端和SSL隧道加密连接

* **参数** 

  * **`string $filename`**
    * **功能**：指定要发送文件的路径
    * **默认值**：无
    * **其它值**：无

  * **`int $offset`**
    * **功能**：上传文件的偏移量【可以指定从文件的中间部分开始传输数据。此特性可用于支持断点续传。】
    * **默认值**：无
    * **其它值**：无

  * **`int $length`**
    * **功能**：发送数据的尺寸【默认为整个文件的尺寸】
    * **默认值**：无
    * **其它值**：无

* **返回值**

  * 如果传入的文件不存在，将返回`false`
  * 执行成功返回`true`

* **注意**

  * `sendfile`会一直阻塞直到整个文件发送完毕或者发生致命错误


### sendto()

向任意`IP:PORT`的主机发送`UDP`数据包，仅支持`SWOOLE_SOCK_UDP/SWOOLE_SOCK_UDP6`类型

```php
Swoole\Client->sendto(string $ip, int $port, string $data): bool
```

* **参数** 

  * **`string $ip`**
    * **功能**：目标主机的`IP`地址，支持`IPv4/IPv6`
    * **默认值**：无
    * **其它值**：无

  * **`int $port`**
    * **功能**：目标主机的端口
    * **默认值**：无
    * **其它值**：无

  * **`string $data`**
    * **功能**：要发送的数据内容【不得超过`64K`】
    * **默认值**：无
    * **其它值**：无

### enableSSL()

在已建立的明文 TCP 连接上进行 TLS 握手。服务端必须同时切换到 TLS。连接从一开始就使用 TLS 时，在构造客户端时指定 `SWOOLE_SSL`。

```php
Swoole\Client->enableSSL(?callable $onSslReady = null): bool
```

同步客户端会阻塞等待握手完成。成功返回 `true`，失败返回 `false`。在 6.3.3 中必须省略参数。显式传入回调或 `null` 都会抛出 `Swoole\Exception`，错误码为 `SWOOLE_ERROR_INVALID_PARAMS`。

示例要求本地服务回显第一行明文后立即进入 TLS 握手，服务端证书由 `ca/ca-cert.pem` 中的 CA 签发且适用于 `localhost`。

```php
<?php
$client = new Swoole\Client(SWOOLE_SOCK_TCP);
$client->set([
    'ssl_host_name' => 'localhost',
    'ssl_verify_peer' => true,
    'ssl_cafile' => __DIR__ . '/ca/ca-cert.pem',
]);
if (!$client->connect('127.0.0.1', 9501, 2.0)) {
    throw new RuntimeException("connect failed: {$client->errCode}");
}
try {
    $client->send("hello world\n");
    if ($client->recv(12, Swoole\Client::MSG_WAITALL) !== "hello world\n" || !$client->enableSSL()) {
        throw new RuntimeException('TLS upgrade failed');
    }
    $client->send("hello world\n");
    echo $client->recv();
} finally {
    $client->close();
}
```

### getPeerCert()

获取服务器端证书信息。

```php
Swoole\Client->getPeerCert(): string|bool
```

* **返回值**

  * 成功返回一个`X509`证书字符串信息
  * 失败返回`false`

!> 必须在SSL握手完成后才可以调用此方法。
  
可以使用`openssl`扩展提供的`openssl_x509_parse`函数解析证书的信息。


### verifyPeerCert()

验证服务器端证书。

```php
Swoole\Client->verifyPeerCert(): bool
```

### isConnected()

返回Client的连接状态

* 返回false，表示当前未连接到服务器
* 返回true，表示当前已连接到服务器

```php
Swoole\Client->isConnected(): bool
```

!> `isConnected`方法返回的是应用层状态，只表示`Client`执行了`connect`并成功连接到了`Server`，并且没有执行`close`关闭连接。`Client`可以执行`send`、`recv`、`close`等操作，但不能再次执行`connect` 。  
这不代表连接一定是可用的，当执行`send`或`recv`时仍然有可能返回错误，因为应用层无法获得底层`TCP`连接的状态，执行`send`或`recv`时应用层与内核发生交互，才能得到真实的连接可用状态。

### getSockName()

用于获取客户端socket的本地host:port。

!> 必须在连接之后才可以使用

```php
Swoole\Client->getsockname(): array|false
```

* **返回值**

```php
array('host' => '127.0.0.1', 'port' => 53652);
```

### getPeerName()

获取对端socket的IP地址和端口

!> 仅支持`SWOOLE_SOCK_UDP/SWOOLE_SOCK_UDP6/SWOOLE_SOCK_UNIX_DGRAM`类型

```php
Swoole\Client->getpeername(): array|false
```

`UDP`协议通信客户端向一台服务器发送数据包后，可能并非由此服务器向客户端发送响应。可以使用`getpeername`方法获取实际响应的服务器`IP:PORT`。

!> 此函数必须在`$client->recv()`之后调用

### close()

关闭连接。

```php
Swoole\Client->close(bool $force = false): bool
```

* **参数** 

  * **`bool $force`**
    * **功能**：强制关闭连接【可用于关闭 [SWOOLE_KEEP](/client?id=swoole_keep) 长连接】
    * **默认值**：无
    * **其它值**：无

当一个`swoole_client`连接被`close`后不要再次发起`connect`。正确的做法是销毁当前的`Client`，重新创建一个`Client`并发起新的连接。

`Client`对象在析构时会自动`close`。

### shutdown()

关闭客户端

```php
Swoole\Client->shutdown(int $how): bool
```

* **参数** 

  * **`int $how`**
    * **功能**：设置如何关闭客户端
    * **默认值**：无
    * **其它值**：Swoole\Client::SHUT_RDWR（关闭读写），SHUT_RD（关闭读），Swoole\Client::SHUT_WR（关闭写）

### getSocket()

成功返回 PHP `sockets` 扩展的 `\Socket` 对象，失败返回 `false`。

!> 此方法需要依赖`sockets`扩展，并且编译时需要开启[--enable-sockets](/environment?id=编译选项)选项

```php
Swoole\Client->getSocket(): \Socket|false
```

使用`socket_set_option`函数可以设置更底层的一些`socket`参数。

```php
$socket = $client->getSocket();
if (!socket_set_option($socket, SOL_SOCKET, SO_REUSEADDR, 1)) {
    echo 'Unable to set option on socket: '. socket_strerror(socket_last_error()) . PHP_EOL;
}
```

### swoole_client_select

同步等待一组描述符就绪，别名为 `swoole_select()`。等待会阻塞当前线程。

```php
function swoole_client_select(?array &$read, ?array &$write, ?array &$except, ?float $timeout = 0.5): false|int
```

* `$read`、`$write` 和 `$except` 分别检查可读、可写和挂断事件。传入数组变量，不关注的集合可用值为 `null` 的变量。支持已连接的 `Swoole\Client` 和套接字流。
* `$timeout` 单位为秒，默认 `0.5`，传入 `0` 立即检查。超时返回 `0`。没有有效描述符或系统调用失败时，发出警告并返回 `false`。
* 调用成功后，每个数组只保留对应事件已就绪的元素，键不变。返回值是就绪描述符的数量。同一个描述符出现在多个位置也只计一次。下一轮等待前请重新构造输入数组。

6.3.3 在 Linux 上使用 `poll()`，不受 `select()` 的 `FD_SETSIZE` 限制。可用描述符数量仍受系统及进程资源限制。

以下示例创建一对本地套接字。读取端在数组中出现两次，函数返回 `1`，两个键都保留。

```php
<?php
[$reader, $writer] = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, 0);
fwrite($writer, 'hello');
$read = ['first' => $reader, 'second' => $reader];
$write = $except = null;
$count = swoole_client_select($read, $write, $except, 1.0);
var_dump($count, array_keys($read));
if ($count > 0) {
    echo fread($read['first'], 5), PHP_EOL;
}
fclose($reader);
fclose($writer);
```

以下示例连接本机的 TCP 回显服务。每轮从未读到响应的连接中选取就绪项，超时或失败时退出等待并关闭剩余连接。

```php
<?php
$clients = [];
try {
    for ($i = 0; $i < 20; $i++) {
        $client = new Swoole\Client(SWOOLE_SOCK_TCP);
        if (!$client->connect('127.0.0.1', 9501, 2.0)) {
            throw new RuntimeException("connect failed: {$client->errCode}");
        }
        $clients[$i] = $client;
        if ($client->send("HELLO WORLD\n") === false) {
            throw new RuntimeException("send failed: {$client->errCode}");
        }
    }
    while ($clients) {
        $read = $clients;
        $write = $except = null;
        $count = swoole_client_select($read, $write, $except, 2.0);
        if ($count === false || !$read) {
            throw new RuntimeException('select failed or timed out');
        }
        foreach ($read as $key => $client) {
            $data = $client->recv();
            if ($data === false || $data === '') {
                throw new RuntimeException('receive failed or connection closed');
            }
            echo $data;
            $client->close();
            unset($clients[$key]);
        }
    }
} finally {
    foreach ($clients as $client) {
        $client->close();
    }
}
```

## 属性

### errCode

错误码

```php
Swoole\Client->errCode: int
```

当`connect/send/recv/close`失败时，会自动设置`$swoole_client->errCode`的值。

`errCode`的值等于`Linux errno`。可使用`socket_strerror`将错误码转为错误信息。

```php
echo socket_strerror($client->errCode);
```

可参考：[Linux错误码列表](/other/errno?id=linux)

### sock

socket连接的文件描述符。

```php
Swoole\Client->sock;
```

在PHP代码中可以使用

```php
$sock = fopen("php://fd/".$swoole_client->sock); 
```

* 将`Swoole\Client`的`socket`转换成一个`stream socket`。可以调用`fread/fwrite/fclose`等函数进程操作。

* [Swoole\Server](/server/methods?id=__construct) 中的`$fd`不能用此方法转换，因为`$fd`只是一个数字，`$fd`文件描述符属于主进程，参考	[SWOOLE_PROCESS](/learn?id=swoole_process)模式。

* `$swoole_client->sock`可以转换成int作为数组的`key`。

!> 这里需要注意的是：`$swoole_client->sock`属性值，仅在`$swoole_client->connect`后才能取到。在未连接服务器之前，此属性的值为`null`。

### reuse

表示此连接是新创建的还是复用已存在的。与[SWOOLE_KEEP](/client?id=swoole_keep)配合使用。

#### 使用场景

`WebSocket`客户端与服务器建立连接后需要进行握手，如果连接是复用的，那就不需要再次进行握手，直接发送`WebSocket`数据帧即可。

```php
if ($client->reuse) {
    $client->send($data);
} else {
    $client->doHandShake();
    $client->send($data);
}
```

### reuseCount

表示此连接的复用次数。与[SWOOLE_KEEP](/client?id=swoole_keep)配合使用。

```php
Swoole\Client->reuseCount;
```

### type

表示`socket`的类型，会返回`Swoole\Client::__construct()`的`$sock_type`的值

```php
Swoole\Client->type;
```

### id

返回`Swoole\Client::__construct()`的`$key`的值，与[SWOOLE_KEEP](/client?id=swoole_keep)配合使用

```php
Swoole\Client->id;
```

### setting

返回客户端`Swoole\Client::set()`设置的配置

```php
Swoole\Client->setting;
```

## 常量

### SWOOLE_KEEP

Swoole\Client支持在`PHP-FPM/Apache`中创建一个TCP长连接到服务器端。使用方法：

```php
$client = new Swoole\Client(SWOOLE_SOCK_TCP | SWOOLE_KEEP);
$client->connect('127.0.0.1', 9501);
```

启用`SWOOLE_KEEP`选项后，一个请求结束不会关闭`socket`，下一次再进行`connect`时会自动复用上次创建的连接。如果执行`connect`发现连接已经被服务器关闭，那么`connect`会创建新的连接。

?> SWOOLE_KEEP的优势

* `TCP`长连接可以减少`connect` `3`次握手/`close` `4`次挥手带来的额外IO消耗
* 降低服务器端`close`/`connect`次数

### Swoole\Client::MSG_WAITALL

  * 如果设定了Client::MSG_WAITALL参数就必须设定准确的`$size`，否则会一直等待，直到接收的数据长度达到$size
  * 未设置Client::MSG_WAITALL时，`$size`最大为`64K`
  * 如果设置了错误的`$size`，会导致`recv`超时，返回 `false`

### Swoole\Client::MSG_DONTWAIT

非阻塞接收数据，无论是否有数据都会立即返回。

### Swoole\Client::MSG_PEEK

窥视`socket`缓存区中的数据。设置`MSG_PEEK`参数后，`recv`读取数据不会修改指针，因此下一次调用`recv`仍然会从上一次的位置起返回数据。

### Swoole\Client::MSG_OOB

读取带外数据，请自行搜索"`TCP带外数据`"。

### Swoole\Client::SHUT_RDWR

关闭客户端的读写端。

### Swoole\Client::SHUT_RD

关闭客户端的读端。

### Swoole\Client::SHUT_WR

关闭客户端的写端。

## 配置

`Client`可以使用`set`方法设置一些选项，启用某些特性。

### 协议解析

?> 协议解析为了解决[TCP数据包边界问题](/learn?id=tcp数据包边界问题)，相关配置的意义和`Swoole\Server`一致，详情请移步到[Swoole\Server协议](/server/setting?id=open_eof_check)配置章节。

* **结束符检测**

```php
$client->set(array(
    'open_eof_check' => true,
    'package_eof' => "\r\n\r\n",
    'package_max_length' => 1024 * 1024 * 2,
));
```

* **长度检测**

```php
$client->set(array(
    'open_length_check' => true,
    'package_length_type' => 'N',
    'package_length_offset' => 0, //第N个字节是包长度的值
    'package_body_offset' => 4, //第几个字节开始计算长度
    'package_max_length' => 2000000, //协议最大长度
));
```

!> 目前支持 [open_length_check](/server/setting?id=open_length_check) 和 [open_eof_check](/server/setting?id=open_eof_check) 2种自动协议处理功能；  
配置好协议解析后，客户端的`recv()`方法将不接受长度参数，每次必然返回一个完整的数据包。

* **MQTT协议**

!> 启用`MQTT`协议解析，[onReceive](/server/events?id=onreceive)回调将收到完整的`MQTT`数据包。

```php
$client->set(array(
    'open_mqtt_protocol' => true,
));
```

* **Socket缓存区尺寸**	

!> 包括`socket`底层操作系统缓存区、应用层接收数据内存缓存区、应用层发送数据内存缓冲区。	

```php	
$client->set(array(	
    'socket_buffer_size' => 1024 * 1024 * 2, // 2M缓存区	
));	
```

* **关闭Nagle合并算法**

```php
$client->set(array(
    'open_tcp_nodelay' => true,
));
```

### SSL相关

* **SSL/TLS证书配置**

```php
$client->set(array(
    'ssl_cert_file' => $your_ssl_cert_file_path,
    'ssl_key_file' => $your_ssl_key_file_path,
));
```

* **ssl_verify_peer**

验证服务器端证书。

```php
$client->set([
    'ssl_verify_peer' => true,
]);
```

启用后会验证证书和主机域名是否对应，如果为否将自动关闭连接

* **自签名证书**

可设置`ssl_allow_self_signed`为`true`，允许自签名证书。

```php
$client->set([
    'ssl_verify_peer' => true,
    'ssl_allow_self_signed' => true,
]);
```

* **ssl_host_name**

设置服务器主机名称，与`ssl_verify_peer`配置配合使用或 [Client::verifyPeerCert](/client?id=verifypeercert) 配合使用。

```php
$client->set([
    'ssl_host_name' => 'www.google.com',
]);
```

* **ssl_cafile**

当设置`ssl_verify_peer`为`true`时，用来验证远端证书所用到的`CA`证书。本选项值为`CA`证书在本地文件系统的全路径及文件名。

```php
$client->set([
    'ssl_cafile' => '/etc/CA',
]);
```

* **ssl_capath**

如果未设置ssl_cafile，或者ssl_cafile所指的文件不存在时，会在ssl_capath所指定的目录搜索适用的证书。该目录必须是已经经过哈希处理的证书目录。

```php
$client->set([
    'ssl_capath' => '/etc/capath/',
]);
```

* **ssl_passphrase**

本地证书[ssl_cert_file](/server/setting?id=ssl_cert_file)文件的密码。

* **示例**

本例连接要求双向 TLS 的本地回显服务。将客户端证书、私钥和签发服务端证书的 CA 文件放入脚本旁的 `ca` 目录。服务端证书应适用于 `localhost`。

```php
<?php
$client = new Swoole\Client(SWOOLE_SOCK_TCP | SWOOLE_SSL);
$client->set([
    'ssl_cert_file' => __DIR__ . '/ca/client-cert.pem',
    'ssl_key_file' => __DIR__ . '/ca/client-key.pem',
    'ssl_verify_peer' => true,
    'ssl_host_name' => 'localhost',
    'ssl_cafile' => __DIR__ . '/ca/ca-cert.pem',
]);
if (!$client->connect('127.0.0.1', 9501, 2.0)) {
    throw new RuntimeException("connect failed: {$client->errCode}");
}
try {
    $client->send("hello world\n");
    echo $client->recv();
} finally {
    $client->close();
}
```

### package_length_func

与 [open_length_check](/server/setting?id=open_length_check) 一起使用。回调接收当前缓冲区中的数据，返回包含包头的完整包长。数据不足以解析包头时返回 `0`，格式无效时返回 `-1`。`recv()` 成功时返回包含包头的数据包。

本例请求本机 TCP 服务返回 `00000005hello`。前 8 字节是十进制正文长度。即使服务端分多次写入，客户端也能读到整包并输出 `hello`。

```php
<?php
$client = new Swoole\Client(SWOOLE_SOCK_TCP);
$client->set([
    'open_length_check' => true,
    'package_max_length' => 65536,
    'package_length_func' => static function (string $data): int {
        if (strlen($data) < 8) {
            return 0;
        }
        $header = substr($data, 0, 8);
        return preg_match('/^[0-9]{8}$/D', $header) ? 8 + (int) $header : -1;
    },
]);
if (!$client->connect('127.0.0.1', 9501, 2.0)) {
    throw new RuntimeException("connect failed: {$client->errCode}");
}
try {
    $client->send("hello world\n");
    $packet = $client->recv();
    if ($packet === false || $packet === '') {
        throw new RuntimeException('missing packet');
    }
    echo substr($packet, 8), PHP_EOL;
} finally {
    $client->close();
}
```

### socks5_proxy

配置socks5代理。

!> 仅设置一个选项是无效的, 每次必须设置`host`和`port`；`socks5_username`、`socks5_password`为可选参数。`socks5_port`、`socks5_password`不允许为`null`。

```php
$client->set(array(
    'socks5_host' => '192.168.1.100',
    'socks5_port' => 1080,
    'socks5_username' => 'username',
    'socks5_password' => 'password',
));
```

### http_proxy

用户名可使用 `http_proxy_username`，也兼容 `http_proxy_user`。同时提供时优先使用 `http_proxy_username`。

配置HTTP代理。

!> `http_proxy_port`、`http_proxy_password`不允许为`null`。

* **基础设置**

```php
$client->set(array(
    'http_proxy_host' => '192.168.1.100',
    'http_proxy_port' => 1080,
));
```

* **验证设置**

```php
$client->set(array(
    'http_proxy_user' => 'test',
    'http_proxy_password' => 'test_123456',
));
```

### bind

!> 仅设置bind_port是无效的，请同时设置bind_port和bind_address

?> 机器有多个网卡的情况下，设置`bind_address`参数可以强制客户端`Socket`绑定某个网络地址。  
设置`bind_port`可以使客户端`Socket`使用固定的端口连接到外网服务器。

```php
$client->set(array(
    'bind_address' => '192.168.1.100',
    'bind_port' => 36002,
));
```

### 作用范围

以上`Client`配置项对下面这些客户端同样生效

  * [Swoole\Coroutine\Client](/coroutine_client/client)
  * [Swoole\Coroutine\Http\Client](/coroutine_client/http_client)
  * [Swoole\Coroutine\Http2\Client](/coroutine_client/http2_client)
