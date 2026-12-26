# Swoole\Client

`Client` 是同步的 TCP、UDP 和 Unix 域套接字客户端。等待连接、发送或接收时会阻塞当前线程。在协程中请使用 [Coroutine\Client](/coroutine_client/client)。需要事件回调时使用 [Async\Client](/client_async)。

## 完整示例

先启动 [TCP 服务器](/start/start_tcp_server)。客户端按换行符读取一条响应，输出 `Server: hello world`。

```php
<?php
$client = new Swoole\Client(SWOOLE_SOCK_TCP);
$client->set([
    'open_eof_check' => true,
    'package_eof' => "\n",
    'package_max_length' => 65536,
]);
if (!$client->connect('127.0.0.1', 9501, 2.0)) {
    throw new RuntimeException('connect failed', $client->errCode);
}
try {
    $request = "hello world\n";
    if ($client->send($request) !== strlen($request)) {
        throw new RuntimeException('send failed', $client->errCode);
    }
    $reply = $client->recv();
    if ($reply === false || $reply === '') {
        throw new RuntimeException('missing reply', $client->errCode);
    }
    echo $reply;
} finally {
    $client->close();
}
```

## 方法

### __construct()

```php
Swoole\Client->__construct(int $type, bool $async = SWOOLE_SOCK_SYNC, string $id = '')
```

`$type` 可选 `SWOOLE_SOCK_TCP`、`SWOOLE_SOCK_TCP6`、`SWOOLE_SOCK_UDP`、`SWOOLE_SOCK_UDP6`、`SWOOLE_SOCK_UNIX_STREAM` 或 `SWOOLE_SOCK_UNIX_DGRAM`。未知类型抛出 `TypeError`。可用按位或组合 `SWOOLE_SSL` 和 [SWOOLE_KEEP](/client?id=swoole_keep) 等标志。

`$async` 必须为 `false`（`SWOOLE_SOCK_SYNC`）。传入 `true` 抛出 `Error`。非空的 `$id` 用于区分同一目标的不同连接池。

### set()

```php
Swoole\Client->set(array $settings): bool
```

在 `connect()` 前调用，多次调用会合并[配置](/client?id=配置)，同名键以后一次为准。返回 `true` 表示配置已保存。新建连接时才应用并校验配置，未知的 `package_length_type` 等错误可在此时抛出 `Swoole\Exception`。连接后调用不会重新配置当前套接字。

### connect()

```php
Swoole\Client->connect(string $host, int $port = 0, float $timeout = 0.5, int $sock_flag = 0): bool
```

传入主机名或 IP 地址和端口。Unix 域套接字使用路径，端口传 `0`。默认同步连接成功返回 `true`。失败返回 `false`，可能同时触发警告。连接被拒绝后可在同一个对象上直接重试。已连接时重复调用会失败，请先 `close()`。

* `$timeout` 以秒为单位，默认 `0.5`。新建同步连接时也会设置读写超时。复用连接时沿用原来的超时
* TCP 的 `$sock_flag` 默认为 `0`。传入 `1` 发起非阻塞连接，返回 `true` 时连接可能仍在进行。可用 [swoole_client_select()](/client?id=swoole_client_select) 等待可写，仍需检查实际连接结果
* 普通 UDP 默认仅记录发送目标。传入 `1` 时由系统关联对端，过滤其他来源的数据报。两种方式都不能确认对端服务是否在线

### recv()

```php
Swoole\Client->recv(int $size = 65536, int $flag = 0): string|false
```

先用 `=== false` 检查读取失败。流结束时返回 `''`，空 UDP 数据报也返回 `''`。协议分包还有以下边界。

| 模式 | 返回值与边界 |
| --- | --- |
| 原始读取 | 返回实际读到的字节。签名中 `$size` 的默认值为 `65536`，6.3.3 实现省略参数时用 `65535`，未指定 `MSG_WAITALL` 时也将单次读取限制为 `65535` 字节 |
| EOF 分包 | 返回包含结束符的包。达到包长上限仍找不到结束符时发出警告并返回 `false` |
| 长度分包 | 返回含包头的完整包。包头无效、声明长度超过 `package_max_length` 或对端提前结束发送时可能返回 `''` |

!> [协议解析](/client?id=协议解析) 启用后由协议决定包长。同步客户端读取半包时超时可能丢弃已读部分，建议关闭连接后重新建立会话。不要假定下一次 `recv()` 会续读半包。

### send()

```php
Swoole\Client->send(string $data, int $flag = 0): false|int
```

发送非空字符串，支持二进制数据。返回写入的字节数，请与 `strlen($data)` 比较。失败返回 `false`。空字符串会触发警告并返回 `false`。

### sendfile()

```php
Swoole\Client->sendfile(string $filename, int $offset = 0, int $length = 0): bool
```

通过流式套接字发送文件。`$offset` 和 `$length` 均为非负字节数，长度 `0` 表示发送至文件末尾。成功返回 `true`。文件不存在、文件为空、范围越界或使用数据报套接字时返回 `false`。启用 OpenSSL 的同步 TCP 客户端也可通过 TLS 发送文件。

### sendto()

```php
Swoole\Client->sendto(string $ip, int $port, string $data): bool
```

支持 UDP、UDP6 和 Unix 域数据报。Unix 域使用路径和端口 `0`。无需先 `connect()` 即可指定目标发送，但直接 `sendto()` 创建套接字时不会应用 `set()` 保存的配置。需要绑定本地地址或设置读超时时请先 `connect()`。

成功返回 `true`，失败返回 `false`。空字符串会触发警告。端口超出 `0–65535` 时设置 `SWOOLE_ERROR_BAD_PORT`。主机名解析失败时检查 `errCode`（如 `SWOOLE_ERROR_DNSLOOKUP_RESOLVE_FAILED`），不要依赖警告文本。

先启动 [UDP 服务器](/start/start_udp_server)。示例输出 `127.0.0.1:9502 Server: ping`。

```php
<?php
$client = new Swoole\Client(SWOOLE_SOCK_UDP);
$client->set(['bind_address' => '127.0.0.1', 'bind_port' => 0]);
if (!$client->connect('127.0.0.1', 9502, 1.0)) {
    throw new RuntimeException('connect failed', $client->errCode);
}
try {
    if (!$client->sendto('127.0.0.1', 9502, 'ping')) {
        throw new RuntimeException('sendto failed', $client->errCode);
    }
    $reply = $client->recv();
    if ($reply === false || ($peer = $client->getpeername()) === false) {
        throw new RuntimeException('receive failed', $client->errCode);
    }
    printf("%s:%d %s\n", $peer['host'], $peer['port'], $reply);
} finally {
    $client->close();
}
```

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
    $reply = $client->recv(12, Swoole\Client::MSG_WAITALL);
    if ($reply !== "hello world\n") {
        throw new RuntimeException('unexpected echo');
    }
    echo $reply;
} finally {
    $client->close();
}
```

### getPeerCert()

```php
Swoole\Client->getPeerCert(): string|bool
```

TLS 握手完成后返回对端的 X.509 证书字符串，失败返回 `false`。可用 PHP 的 `openssl_x509_parse()` 解析。

### verifyPeerCert()

```php
Swoole\Client->verifyPeerCert(): bool
```

检查对端证书，成功返回 `true`，失败返回 `false`。建议在建连前配置 `ssl_verify_peer`，让握手阶段完成校验。

### isConnected()

```php
Swoole\Client->isConnected(): bool
```

返回本地记录的连接状态。即使返回 `true`，对端也可能已关闭。仍需检查每次收发结果。

### getsockname()

```php
Swoole\Client->getsockname(): array|false
```

返回本地地址数组，键为 `host` 和 `port`。失败返回 `false`。

### getpeername()

```php
Swoole\Client->getpeername(): array|false
```

流式连接返回对端地址。数据报套接字在 `recv()` 成功后可查询最近一次数据报的来源。结果包含 `host` 和 `port`，失败返回 `false`。

### close()

```php
Swoole\Client->close(bool $force = false): bool
```

成功返回 `true`。未连接时调用会触发警告并返回 `false`。正常关闭后可再次调用 `connect()`。启用 [SWOOLE_KEEP](/client?id=swoole_keep) 时，`close(true)` 强制关闭连接。

### shutdown()

```php
Swoole\Client->shutdown(int $how): bool
```

使用 `Client::SHUT_RD`、`Client::SHUT_WR` 或 `Client::SHUT_RDWR` 关闭读、写或两个方向。成功返回 `true`，无效方向或操作失败返回 `false`。仍需调用 `close()`。

### getSocket()

```php
Swoole\Client->getSocket(): \Socket|false
```

需要 PHP `sockets` 扩展和编译选项 `--enable-sockets`。成功返回 PHP 的 `\Socket` 对象。同一连接重复调用得到相同对象。失败返回 `false`，持久连接不支持该方法。

以下示例连接本机 [TCP 服务器](/start/start_tcp_server)，设置并读回 `SO_KEEPALIVE`。

```php
<?php
$client = new Swoole\Client(SWOOLE_SOCK_TCP);
if (!$client->connect('127.0.0.1', 9501, 1.0)) {
    throw new RuntimeException('connect failed', $client->errCode);
}
try {
    $socket = $client->getSocket();
    if ($socket === false || !socket_set_option($socket, SOL_SOCKET, SO_KEEPALIVE, 1)) {
        throw new RuntimeException('cannot set SO_KEEPALIVE');
    }
    var_dump(socket_get_option($socket, SOL_SOCKET, SO_KEEPALIVE));
} finally {
    $client->close();
}
```

### swoole_client_select

```php
function swoole_client_select(?array &$read, ?array &$write, ?array &$except, ?float $timeout = 0.5): false|int
```

同步等待一组描述符就绪，别名为 `swoole_select()`。`$read`、`$write` 和 `$except` 分别检查可读、可写和挂断。按引用传入数组变量，包含已连接的客户端或套接字流。不关注的集合传入值为 `null` 的变量。

`$timeout` 以秒为单位，默认 `0.5`。传入 `0` 立即检查。超时返回 `0`，无有效描述符或系统调用失败时发出警告并返回 `false`。Linux 下使用 `poll()`，不受 `select()` 的 `FD_SETSIZE` 限制。

返回就绪描述符的数量，同一个描述符只计一次。各数组原地保留就绪项和原键。每轮等待前应重新构建数组。下例返回 `1`，保留两个键。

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

以下示例对 [TCP 服务器](/start/start_tcp_server) 发起 20 个连接，逐个读取就绪连接的第一条响应。

```php
<?php
$clients = [];
try {
    for ($i = 0; $i < 20; $i++) {
        $client = new Swoole\Client(SWOOLE_SOCK_TCP);
        $client->set(['open_eof_check' => true, 'package_eof' => "\n"]);
        if (!$client->connect('127.0.0.1', 9501, 2.0)) {
            throw new RuntimeException("connect failed: {$client->errCode}");
        }
        $clients[$i] = $client;
        if ($client->send("HELLO WORLD\n") !== 12) {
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

初始值为 `0`。网络操作失败后立即读取，可能是系统错误或 Swoole 错误码，可用 `swoole_strerror()` 查看描述。成功调用不一定清除旧错误。

### sock

文件描述符，初始值为 `-1`。同步客户端关闭后仍可能保留原数值，请用 `isConnected()` 判断本地连接状态。需要 PHP 套接字对象时使用 [getSocket()](/client?id=getsocket)。

### reuse

本次 `connect()` 是否复用了已有连接。新连接为 `false`。

### reuseCount

当前连接累计复用次数。新连接为 `0`，第一次复用后为 `1`。

### type

构造时传入的类型和标志。

### id

构造时传入的连接池标识。省略第三个参数时，属性初始值为 `null`。

### setting

`set()` 合并保存的配置。首次调用前为 `null`。

## 常量

### SWOOLE_KEEP

允许同步客户端复用空闲连接。6.3.3 在 PHP 请求结束时清空本地连接池，即使后续请求由同一 PHP-FPM 工作进程处理，也不要依赖跨请求复用。连接池按套接字类型、主机、端口和非空 `$id` 区分连接，取用时还检查 TLS 和数据报连接模式是否兼容。

* `close()` 仅归还可复用的连接。已有未读数据、读到流结束、执行过 `shutdown()` 或通过 `enableSSL()` 升级的连接不会按原连接归还
* 复用时保留原有超时和协议配置。使用自定义长度回调的连接需要再次提供 `package_length_func`。对需要不同配置或会话状态的连接，请使用不同的 `$id`

以下示例只用本机临时端口。第一次连接输出 `new 0`，第二次输出 `reused 1`，最后强制关闭。

```php
<?php
$server = stream_socket_server('tcp://127.0.0.1:0');
if ($server === false) {
    throw new RuntimeException('listen failed');
}
$port = (int) explode(':', stream_socket_get_name($server, false))[1];
try {
    for ($i = 0; $i < 2; $i++) {
        $client = new Swoole\Client(SWOOLE_SOCK_TCP | SWOOLE_KEEP, false, 'demo');
        if (!$client->connect('127.0.0.1', $port, 1.0)) {
            throw new RuntimeException('connect failed', $client->errCode);
        }
        if (!$client->reuse) {
            $peer = stream_socket_accept($server, 1);
            if ($peer === false) {
                throw new RuntimeException('accept failed');
            }
        }
        printf("%s %d\n", $client->reuse ? 'reused' : 'new', $client->reuseCount);
        $client->close($i === 1);
    }
} finally {
    if (isset($peer) && is_resource($peer)) {
        fclose($peer);
    }
    fclose($server);
}
```

### Swoole\Client::MSG_WAITALL

尝试读满指定字节数。流提前结束可能只返回部分数据，超时可能返回 `false`。请检查实际长度。

### Swoole\Client::MSG_DONTWAIT

该标志传给底层接收调用。6.3.3 的同步读取仍可能等待可读事件，直至超时。需要立即检查时使用 [swoole_client_select()](/client?id=swoole_client_select) 并将超时设为 `0`。

### Swoole\Client::MSG_PEEK

预读原始数据，保留给下一次读取。

### Swoole\Client::MSG_OOB

套接字带外数据标志。注意 `recv()` 在 6.3.3 中将数值 `1` 解释为 `MSG_WAITALL`。平台上的 `MSG_OOB` 若为 `1`，也会触发此兼容行为。

### Swoole\Client::SHUT_RDWR

关闭读写两个方向。

### Swoole\Client::SHUT_RD

关闭读方向。

### Swoole\Client::SHUT_WR

关闭写方向。

## 配置

### 协议解析

在 `connect()` 前选择一种分包方式。`package_max_length` 限制完整包的字节数，默认 `2 MiB`。同时开启 EOF 和长度检查时，同步 `recv()` 先处理 EOF。

| 方式 | 设置 |
| --- | --- |
| 结束符 | 启用 `open_eof_check` 并指定 `package_eof`。启用 `open_eof_split` 也会打开 EOF 检查 |
| 长度 | 启用 `open_length_check`。`package_length_type` 对应 `pack()` 格式，`package_length_offset` 和 `package_body_offset` 分别指定长度字段和正文的起始偏移，限制在 `0–65535` 字节 |
| MQTT | `open_mqtt_protocol` 启用 MQTT 分包。业务代码仍需处理报文内容 |

以下脚本通过本机流发送两个连续的包。每个包以 4 字节大端无符号整数表示正文长度，输出 `hello` 和 `ok`。

```php
<?php
$server = stream_socket_server('tcp://127.0.0.1:0');
if ($server === false) {
    throw new RuntimeException('listen failed');
}
$port = (int) explode(':', stream_socket_get_name($server, false))[1];
$client = new Swoole\Client(SWOOLE_SOCK_TCP);
$client->set([
    'open_length_check' => true,
    'package_length_type' => 'N',
    'package_length_offset' => 0,
    'package_body_offset' => 4,
    'package_max_length' => 65536,
]);
if (!$client->connect('127.0.0.1', $port, 1.0)) {
    throw new RuntimeException('connect failed', $client->errCode);
}
try {
    $peer = stream_socket_accept($server, 1);
    if ($peer === false) {
        throw new RuntimeException('accept failed');
    }
    fwrite($peer, pack('N', 5) . 'hello' . pack('N', 2) . 'ok');
    for ($i = 0; $i < 2; $i++) {
        $packet = $client->recv();
        if ($packet === false || $packet === '') {
            throw new RuntimeException('missing packet', $client->errCode);
        }
        echo substr($packet, 4), PHP_EOL;
    }
} finally {
    if (isset($peer) && is_resource($peer)) {
        fclose($peer);
    }
    $client->close();
    fclose($server);
}
```

### package_length_func

启用 `open_length_check` 后，可指定自定义长度回调。传入当前已缓冲的数据。返回值为包含包头的完整包长，返回 `0` 请求更多头部数据，返回 `-1` 表示格式非法。回调内不要递归调用 `recv()`。回调关闭连接时，外层 `recv()` 返回 `false` 并设置 `SWOOLE_ERROR_CLIENT_NO_CONNECTION`。

本例需要本机 TCP 服务返回 `00000005hello`。前 8 字节是十进制正文长度，分次写入也能得到 `hello`。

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

### 缓冲区

`socket_buffer_size` 设置套接字缓冲区大小，单位为字节，最小按 `1` 处理。`open_tcp_nodelay` 控制 TCP 的 Nagle 算法，传入配置数组时默认启用 `TCP_NODELAY`，可设为 `false` 跳过。异步写缓冲区的高低水位见 [bufferFull](/client_async?id=bufferfull)。

### SSL相关

连接时使用 TLS 请在类型中加入 `SWOOLE_SSL`。已有明文连接见 [enableSSL()](/client?id=enablessl)。

| 配置 | 说明 |
| --- | --- |
| `ssl_verify_peer`、`ssl_host_name` | 开启对端校验时检查证书和目标名称。优先使用显式名称，否则使用连接目标，经过代理时使用隧道目标 |
| `ssl_cafile`、`ssl_capath` | 受信任的 CA 文件或已哈希的证书目录 |
| `ssl_cert_file`、`ssl_key_file`、`ssl_passphrase` | 本地证书和私钥须成对提供。加密私钥可指定口令 |
| `ssl_verify_depth`、`ssl_allow_self_signed` | 限制验证深度、控制是否接受自签名证书 |
| `ssl_protocols`、`ssl_ciphers`、`ssl_compress` | 设置协议、密码套件和压缩选项，实际支持取决于 TLS 库 |

本例需要双向 TLS 回显服务。将客户端证书、私钥和签发服务端证书的 CA 文件放入脚本旁的 `ca` 目录。服务端证书应适用于 `localhost`。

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
    $reply = $client->recv(12, Swoole\Client::MSG_WAITALL);
    if ($reply !== "hello world\n") {
        throw new RuntimeException('unexpected echo');
    }
    echo $reply;
} finally {
    $client->close();
}
```

### socks5_proxy

同时指定 `socks5_host`、`socks5_port`。需要认证时提供 `socks5_username` 和 `socks5_password`。同时配置两种代理时优先使用 SOCKS5。

### http_proxy

指定 `http_proxy_host` 和 `http_proxy_port`。用户名优先使用 `http_proxy_username`，兼容 `http_proxy_user`。密码使用 `http_proxy_password`。以下配置片段用于已有的 TCP 客户端，须在连接目标前调用，代理监听本机 `8080` 端口。

```php
$client->set([
    'http_proxy_host' => '127.0.0.1',
    'http_proxy_port' => 8080,
]);
```

### bind

使用 `bind_address` 选择本地地址。仅设置 `bind_port` 不会绑定，省略端口或设为 `0` 时由系统分配。见 [UDP 示例](/client?id=sendto)。

### 作用范围

本页配置也用于 [Async\Client](/client_async)。协程客户端有各自的超时和 TLS 选项，参见 [Coroutine\Client](/coroutine_client/client)、[HTTP](/coroutine_client/http_client) 和 [HTTP/2](/coroutine_client/http2_client)。
