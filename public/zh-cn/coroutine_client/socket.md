# Coroutine\Socket

使用 `Coroutine\Socket` 可以监听端口、控制读写长度、按协议分包和取消正在等待的操作。只需连接服务器收发消息时，也可以使用[协程客户端](/coroutine_client/client)。

## 完整示例

先启动 [TCP 服务器](/start/start_tcp_server)。示例只读取一次响应。TCP 可能分多次交付数据，按协议读取完整响应见 [recvPacket()](/coroutine_client/socket?id=recvpacket)。

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\Socket;

Coroutine\run(function () {
    $socket = new Socket(AF_INET, SOCK_STREAM, 0);
    try {
        if (!$socket->connect('127.0.0.1', 9501, 1.0)) {
            throw new RuntimeException($socket->errMsg, $socket->errCode);
        }
        if ($socket->sendAll("hello\n", 1.0) !== strlen("hello\n")) {
            throw new RuntimeException($socket->errMsg, $socket->errCode);
        }
        $reply = $socket->recv(8192, 1.0);
        if ($reply === false) {
            throw new RuntimeException($socket->errMsg, $socket->errCode);
        }
        echo $reply;
    } finally {
        $socket->close();
    }
});
```

## 协程调度

在协程中调用。数据就绪时可以直接完成读写，需要等待时挂起当前协程。一个套接字可由两个协程分别读和写，同一方向请保持只有一个协程等待。超时以秒为单位，`0` 沿用[当前超时设置](/coroutine_client/init?id=超时规则)。

## 错误码

请先检查返回值。网络操作失败后立即读取 `errCode` 和 `errMsg`，例如读超时对应 `ETIMEDOUT`。协议错误也可能返回 Swoole 错误码。参数错误可能抛出异常。

后面的本机收发示例使用 `swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0)` 创建一对已连接的 `Coroutine\Socket`，无需监听端口。创建失败时返回 `false`。

## 属性

### fd

文件描述符。`fd`、`domain`（地址族）、`type`（套接字类型）和 `protocol`（协议号）均为只读属性。检查关闭状态请用 `isClosed()`。

### errCode

错误码，配套的 `errMsg` 提供错误描述。

## 方法

### __construct()

```php
Swoole\Coroutine\Socket->__construct(int $domain, int $type, int $protocol = IPPROTO_IP)
```

选择地址族 `AF_INET`、`AF_INET6` 或 `AF_UNIX`，以及套接字类型，如 `SOCK_STREAM` 或 `SOCK_DGRAM`。协议号默认 `0`，由系统选择。创建失败抛出 `Swoole\Coroutine\Socket\Exception`，可通过异常的 `getCode()` 取得错误码。

### getOption()

```php
Swoole\Coroutine\Socket->getOption(int $level, int $opt_name): mixed
```

自 `v4.3.2` 起可用。按协议级别和选项名查询，返回值类型取决于选项。查询失败返回 `false`。例如 `getOption(SOL_SOCKET, SO_RCVTIMEO)` 返回含 `sec` 和 `usec` 的数组。

### setOption()

```php
Swoole\Coroutine\Socket->setOption(int $level, int $opt_name, mixed $opt_value): bool
```

自 `v4.3.2` 起可用。成功返回 `true`，失败返回 `false`。`$opt_value` 的类型取决于选项。例如 `SOL_SOCKET` 下的 `SO_REUSEADDR` 接受整数，`SO_LINGER` 使用 `l_onoff` 和 `l_linger`。

对于 `SO_RCVTIMEO` 和 `SO_SNDTIMEO`，传入包含 `sec`（秒）和 `usec`（微秒）的数组或对象。缺少字段会触发警告并返回 `false`，类型不符抛出 `TypeError`。前者设置协程读超时，后者同时设置连接和写超时。两项都为零时保留当前超时。

```php
<?php
use Swoole\Coroutine\Socket;
use function Swoole\Coroutine\run;

run(function () {
    $socket = new Socket(AF_INET, SOCK_STREAM);
    try {
        $timeout = ['sec' => 0, 'usec' => 250000];
        if (!$socket->setOption(SOL_SOCKET, SO_RCVTIMEO, $timeout)) {
            throw new RuntimeException($socket->errMsg, $socket->errCode);
        }
        var_dump($socket->getOption(SOL_SOCKET, SO_RCVTIMEO) === $timeout);
    } finally {
        $socket->close();
    }
});
```

### setProtocol()

```php
Swoole\Coroutine\Socket->setProtocol(array $settings): bool
```

自 `v4.3.2` 起可用。设置分包方式和 TLS 选项。成功返回 `true`。无效的 `package_length_type` 等配置会抛出 `Swoole\Exception`。分包设置用于 `recvPacket()`，直接调用 `recv()` 仍读取原始字节。

| 分包方式 | 配置 |
| --- | --- |
| 结束符 | `open_eof_check`、`package_eof`。`open_eof_split` 为 `true` 时自动启用 EOF 检查 |
| 长度字段 | `open_length_check`、`package_length_type`、`package_length_offset`、`package_body_offset`。两项偏移量限制在 `0–65535` 字节 |
| 自定义长度 | 启用 `open_length_check` 并提供 `package_length_func` 回调 |
| 内置协议 | `open_mqtt_protocol` 或 `open_fastcgi_protocol`。FastCGI 包长包含 8 字节头、内容和填充 |
| 包长上限 | `package_max_length` 按完整包计算，含包头。仅更新其他选项时保留已设置的上限 |

每次选择一种分包方式。长度和 EOF 检查同时启用时，`recvPacket()` 优先按长度读取。另见 [TCP 数据包边界问题](/learn?id=tcp数据包边界问题)。

| TLS 用途 | 配置 |
| --- | --- |
| 启用 TLS 和 HTTP/2 协商 | `open_ssl`、`open_http2_protocol`。后者不负责解析 HTTP/2 帧 |
| 证书及私钥 | `ssl_cert_file` 和 `ssl_key_file` 成对提供，可用 `ssl_passphrase` 指定口令 |
| [校验对端](/coroutine_client/init?id=ssl_verify_host) | `ssl_verify_peer`、`ssl_verify_host`、`ssl_host_name`、`ssl_cafile`、`ssl_capath`、`ssl_verify_depth`、`ssl_allow_self_signed`、`ssl_client_cert_file` |
| 协议和算法 | `ssl_protocols`、`ssl_ciphers`、`ssl_ecdh_curve`、`ssl_compress`、`ssl_disable_compression`。仅 BoringSSL 构建支持 `ssl_grease`，取值限制在 `0–255` |

### bind()

```php
Swoole\Coroutine\Socket->bind(string $address, int $port = 0): bool
```

绑定本地地址，成功返回 `true`，失败返回 `false`。端口 `0` 由系统分配，使用 [getsockname()](/coroutine_client/socket?id=getsockname) 查询。Unix 域套接字使用路径。

### listen()

```php
Swoole\Coroutine\Socket->listen(int $backlog = 512): bool
```

开始监听，成功返回 `true`，失败返回 `false`。`$backlog` 为等待 `accept()` 的连接队列长度，默认 `512`，实际值受系统上限约束，如 Linux 的 `net.core.somaxconn`。

### accept()

```php
Swoole\Coroutine\Socket->accept(float $timeout = 0): Swoole\Coroutine\Socket|false
```

监听后接受一个连接，返回新的 `Coroutine\Socket`。超时或失败返回 `false`。运行示例后，另一个终端在 5 秒内执行 `nc 127.0.0.1 9601` 可收到 `hello`。

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\Socket;

Coroutine\run(function () {
    $server = new Socket(AF_INET, SOCK_STREAM, 0);
    if (!$server->bind('127.0.0.1', 9601) || !$server->listen(128)) {
        throw new RuntimeException($server->errMsg, $server->errCode);
    }
    $client = $server->accept(5.0);
    if ($client !== false) {
        $client->sendAll("hello\n");
        $client->close();
    }
    $server->close();
});
```

### connect()

```php
Swoole\Coroutine\Socket->connect(string $host, int $port = 0, float $timeout = 0): bool
```

连接 IP 地址或域名时指定端口，Unix 域套接字使用路径。成功返回 `true`，超时或失败返回 `false`。这里的 `$timeout` 只在连接期间生效。

### checkLiveness()

```php
Swoole\Coroutine\Socket->checkLiveness(): bool
```

自 `v4.5.0` 起可用。以非阻塞方式探测连接，不消耗数据。检测到流结束或连接关闭时返回 `false`。暂时没有数据也可返回 `true`，后续读写仍需检查返回值。

### send()

```php
Swoole\Coroutine\Socket->send(string $data, float $timeout = 0): int|false
```

发送文本或二进制数据。返回实际写入的字节数，可能小于 `strlen($data)`。失败返回 `false`。

### sendAll()

```php
Swoole\Coroutine\Socket->sendAll(string $data, float $timeout = 0): int|false
```

自 `v4.3.0` 起可用。持续写入直到全部发送或出错。中途失败可能返回已写入的字节数，未写入就失败时返回 `false`。请与 `strlen($data)` 严格比较。

### peek()

读取最多 `$length` 字节，数据仍留在接收缓冲区，下一次 `recv()` 可以再次读取。

```php
Swoole\Coroutine\Socket->peek(int $length = 65536, float $timeout = 0, int $flags = 0): string|false
```

`v6.3.0` 增加 `$timeout` 和 `$flags`。超时单位为秒，`0` 沿用当前读超时。没有数据时可能挂起当前协程。平台支持 `MSG_DONTWAIT` 时可传入此标志立即尝试读取。失败返回 `false`，检查 `errCode`。对于流式连接，空字符串表示对端已结束发送。

### export()

?> Swoole >= `v6.3.0`

```php
Swoole\Coroutine\Socket->export(): resource|false
```

导出为 PHP 流，失败返回 `false`。每次调用都复制描述符，`fclose()` 和 `close()` 分别关闭各自的描述符。两端共享同一条连接，`shutdown()` 会影响两者。不要同时从两个接口读取，也不要用导出的流接管已有 TLS 会话。

```php
<?php
Swoole\Coroutine\run(function () {
    $listener = new Swoole\Coroutine\Socket(AF_INET, SOCK_STREAM, 0);
    $listener->bind('127.0.0.1', 0);
    $listener->listen();
    $client = new Swoole\Coroutine\Socket(AF_INET, SOCK_STREAM, 0);
    $client->connect('127.0.0.1', $listener->getsockname()['port'], 1.0);
    $peer = $listener->accept(1.0);
    $listener->close();
    $peer->sendAll('ping');
    echo $client->peek(4, 1.0), PHP_EOL;
    $stream = $client->export();
    $client->close();
    if ($stream !== false) {
        echo fread($stream, 4), PHP_EOL;
        fclose($stream);
    }
    $peer->close();
});
```

两次都输出 `ping`。

### recv()

```php
Swoole\Coroutine\Socket->recv(int $length = 65536, float $timeout = 0): string|false
```

返回最多 `$length` 字节，可能短于请求的长度。流结束返回 `''`，失败或超时返回 `false`。`recv()`、`recvAll()`、`recvLine()`、`recvWithBuffer()` 和 `peek()` 的长度非正时均使用默认值 `65536`。按需指定大小，避免分配过多内存。

### recvAll()

```php
Swoole\Coroutine\Socket->recvAll(int $length = 65536, float $timeout = 0): false|string
```

自 `v4.3.0` 起可用。尝试读满指定长度，整个操作共用一次超时。中途超时或遇到流结束时，返回已读到的字节。没有读到数据时，超时返回 `false`，流结束返回 `''`。请检查字符串长度，已返回的部分不会在下次调用中重复出现。

```php
<?php
Swoole\Coroutine\run(function () {
    $pair = swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0);
    if ($pair === false) {
        throw new RuntimeException('socketpair failed');
    }
    [$writer, $reader] = $pair;
    try {
        $writer->sendAll('AB', 1.0);
        $first = $reader->recvAll(4, 0.02);
        var_dump($first === 'AB');
        $writer->sendAll('CD', 1.0);
        var_dump($reader->recvAll(2, 1.0) === 'CD');
    } finally {
        $writer->close();
        $reader->close();
    }
});
```

### readVector()

```php
Swoole\Coroutine\Socket->readVector(array $io_vector, float $timeout = 0): false|array
```

自 `v4.5.7` 起支持以下四个分段读写方法。读取时传入正整数数组，表示各段的字节数。返回按顺序填充的字符串数组，最后一段可能不满。无数据且流已结束时返回 `[]`，失败返回 `false`。

读入长度不是正整数、写入项不是非空字符串时抛出 `Swoole\Coroutine\Socket\Exception`。分段数量超过系统 `IOV_MAX` 时返回 `false` 并设置 `EINVAL`。

```php
<?php
Swoole\Coroutine\run(function () {
    $pair = swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0);
    if ($pair === false) {
        throw new RuntimeException('socketpair failed');
    }
    [$writer, $reader] = $pair;
    try {
        $writer->sendAll('helloworld', 1.0);
        var_dump($reader->readVector([5, 5], 1.0));
    } finally {
        $writer->close();
        $reader->close();
    }
});
```

### readVectorAll()

```php
Swoole\Coroutine\Socket->readVectorAll(array $io_vector, float $timeout = 0): false|array
```

尽量填满所有段。流提前结束时可能只返回部分数据，例如请求 `[4, 4]` 而对端发送 `abcdef` 后关闭写端，得到 `['abcd', 'ef']`。无数据的流结束返回 `[]`，读取失败返回 `false`。

### writeVector()

```php
Swoole\Coroutine\Socket->writeVector(array $io_vector, float $timeout = 0): false|int
```

按顺序发送非空字符串数组。返回写入的总字节数，可能只写入部分数据。失败返回 `false`。

```php
<?php
Swoole\Coroutine\run(function () {
    $pair = swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0);
    if ($pair === false) {
        throw new RuntimeException('socketpair failed');
    }
    [$writer, $reader] = $pair;
    try {
        $sent = $writer->writeVector(['hello', 'world'], 1.0);
        if ($sent > 0) {
            echo $reader->recvAll($sent, 1.0), PHP_EOL;
        }
    } finally {
        $writer->close();
        $reader->close();
    }
});
```

### writeVectorAll()

```php
Swoole\Coroutine\Socket->writeVectorAll(array $io_vector, float $timeout = 0): false|int
```

尝试写完所有段。请将实际字节数与各段长度之和比较。未写入就失败时返回 `false`。

```php
<?php
Swoole\Coroutine\run(function () {
    $pair = swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0);
    if ($pair === false) {
        throw new RuntimeException('socketpair failed');
    }
    [$writer, $reader] = $pair;
    try {
        $sent = $writer->writeVectorAll(['hello', 'world'], 1.0);
        if ($sent === 10) {
            var_dump($reader->readVectorAll([5, 5], 1.0));
        }
    } finally {
        $writer->close();
        $reader->close();
    }
});
```

### recvPacket()

```php
Swoole\Coroutine\Socket->recvPacket(float $timeout = 0): false|string
```

自 `v4.4.0` 起可用。按 [setProtocol()](/coroutine_client/socket?id=setprotocol) 选择的方式返回一个包，包含长度头或结束符。未启用分包时按原始字节读取。流结束返回 `''`，失败返回 `false`。

长度分包时请区分以下两种情况。

* `package_length_func` 返回 `-1` 时，`recvPacket()` 返回 `''` 并设置 `SWOOLE_ERROR_PACKAGE_LENGTH_NOT_FOUND`。此时空字符串不代表正常的流结束
* 声明的包长超过 `package_max_length` 时返回 `false`，错误码为 `SWOOLE_ERROR_PACKAGE_LENGTH_TOO_LARGE`

长度或 EOF 分包超时时，已收到的半包保留在内部缓冲区。下例用 4 字节大端无符号整数表示正文长度。第一次读取超时后补齐正文并写入第二个包，三次检查都输出 `bool(true)`。

```php
<?php
Swoole\Coroutine\run(function () {
    $pair = swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0);
    if ($pair === false) {
        throw new RuntimeException('socketpair failed');
    }
    [$writer, $reader] = $pair;
    try {
        $reader->setProtocol([
            'open_length_check' => true,
            'package_length_type' => 'N',
            'package_length_offset' => 0,
            'package_body_offset' => 4,
            'package_max_length' => 1024 * 1024,
        ]);
        $writer->sendAll(pack('N', 5) . 'he', 1.0);
        var_dump($reader->recvPacket(0.02) === false);
        $writer->sendAll('llo' . pack('N', 2) . 'ok', 1.0);
        var_dump($reader->recvPacket(1.0) === pack('N', 5) . 'hello');
        var_dump($reader->recvPacket(1.0) === pack('N', 2) . 'ok');
    } finally {
        $writer->close();
        $reader->close();
    }
});
```

### recvLine()

```php
Swoole\Coroutine\Socket->recvLine(int $length = 65536, float $timeout = 0): string|false
```

读取至 `\r`、`\n` 或长度上限，包含读到的结束字符。`\r\n` 会分两次返回。对端结束发送时返回剩余内容，没有剩余内容时返回 `''`，读取失败返回 `false`。

### recvWithBuffer()

```php
Swoole\Coroutine\Socket->recvWithBuffer(int $length = 65536, float $timeout = 0): string|false
```

最多返回 `$length` 字节。与 `recvLine()` 共用预读缓冲区，适合频繁的小块读取。流结束且缓冲区已空时返回 `''`，失败返回 `false`。直接改用 `recv()` 可能跳过已预读的数据。

```php
<?php
Swoole\Coroutine\run(function () {
    $pair = swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0);
    if ($pair === false) {
        throw new RuntimeException('socketpair failed');
    }
    [$writer, $reader] = $pair;
    try {
        $writer->sendAll("ab\r\ncd", 1.0);
        var_dump($reader->recvLine(16, 1.0) === "ab\r");
        var_dump($reader->recvLine(16, 1.0) === "\n");
        var_dump($reader->recvWithBuffer(2, 1.0) === 'cd');
    } finally {
        $writer->close();
        $reader->close();
    }
});
```

### recvfrom()

```php
Swoole\Coroutine\Socket->recvfrom(mixed &$peername, float $timeout = 0): string|false
```

接收一个数据报。`$peername` 按引用传递。接收 UDP 数据报成功时，返回内容并将来源地址和端口写入 `$peername['address']` 和 `$peername['port']`。空数据报返回空字符串，仍会更新来源信息。

`$timeout` 单位为秒，默认 `0` 使用套接字的读取超时。超时或失败返回 `false`，设置 `errCode` 并保留 `$peername` 原值。请先检查返回值，再读取来源信息。

以下示例在本机发送一个空 UDP 数据报，再等待第二个数据报。端口由系统分配。

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\Socket;

Coroutine\run(function () {
    $receiver = new Socket(AF_INET, SOCK_DGRAM, 0);
    $sender = new Socket(AF_INET, SOCK_DGRAM, 0);
    try {
        if (!$receiver->bind('127.0.0.1', 0)) {
            throw new RuntimeException($receiver->errMsg);
        }
        $port = $receiver->getsockname()['port'];
        if ($sender->sendto('127.0.0.1', $port, '') === false) {
            throw new RuntimeException($sender->errMsg);
        }
        $peer = null;
        $data = $receiver->recvfrom($peer, 1);
        var_dump($data === '' && $peer['address'] === '127.0.0.1');
        $previous = $peer;
        var_dump($receiver->recvfrom($peer, 0.01) === false && $peer === $previous);
    } finally {
        $sender->close();
        $receiver->close();
    }
});
```

两次检查都应输出 `bool(true)`。

### sendto()

```php
Swoole\Coroutine\Socket->sendto(string $addr, int $port, string $data): int|false
```

通过 `SOCK_DGRAM` 套接字发送一个数据报。IPv4 和 IPv6 套接字接受 IP 地址或主机名。传入主机名时会尝试解析对应地址族的地址。Unix 域数据报套接字使用路径，端口传 `0`。名称解析和等待写入都可能挂起当前协程。

成功返回发送的字节数。空数据报成功时返回 `0`。失败返回 `false` 并更新 `errCode`。请用 `=== false` 判断失败。参见 [recvfrom()](/coroutine_client/socket?id=recvfrom) 的收发示例。

### getsockname()

```php
Swoole\Coroutine\Socket->getsockname(): false|array
```

返回含 `address` 和 `port` 的本地地址数组。失败返回 `false`。

### getpeername()

```php
Swoole\Coroutine\Socket->getpeername(): false|array
```

返回含 `address` 和 `port` 的对端地址数组。没有关联的对端或查询失败时返回 `false`。无连接的数据报请使用 `recvfrom()` 获取来源信息。

### getBoundCid()

```php
Swoole\Coroutine\Socket->getBoundCid(int $event): int
```

传入 `SWOOLE_EVENT_READ` 或 `SWOOLE_EVENT_WRITE` 查询等待该方向的协程 ID。没有协程等待时返回 `0`。

### cancel()

```php
Swoole\Coroutine\Socket->cancel(int $event = SWOOLE_EVENT_READ): bool
```

取消等待中的读或写，默认取消读。成功返回 `true`，无等待者或取消失败时返回 `false`。被取消的读操作可通过 `errCode` 识别 `ECANCELED`。套接字仍可继续使用。

```php
<?php
use Swoole\Coroutine;

Coroutine\run(function () {
    $pair = swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0);
    if ($pair === false) {
        throw new RuntimeException('socketpair failed');
    }
    [$writer, $reader] = $pair;
    try {
        $cid = Coroutine::create(function () use ($reader) {
            var_dump($reader->recv(1, 1.0) === false);
        });
        var_dump($reader->getBoundCid(SWOOLE_EVENT_READ) === $cid);
        $reader->cancel();
        $writer->sendAll('A', 1.0);
        var_dump($reader->recv(1, 1.0) === 'A');
    } finally {
        $writer->close();
        $reader->close();
    }
});
```

### shutdown()

```php
Swoole\Coroutine\Socket->shutdown(int $how = 2): bool
```

关闭指定方向，`0` 为读，`1` 为写，`2` 为双向。返回操作是否成功，仍需调用 `close()` 释放描述符。

### sslHandshake()

```php
Swoole\Coroutine\Socket->sslHandshake(): bool
```

需要 OpenSSL。执行 TLS 握手，成功返回 `true`，失败返回 `false`。连接前已通过 `setProtocol()` 启用 `open_ssl` 时，`connect()` 会自动执行握手。

### sendFile()

```php
Swoole\Coroutine\Socket->sendFile(string $file, int $offset = 0, int $length = 0): bool
```

从 `$offset` 字节处开始发送，`$length` 为 `0` 时发送到文件末尾。成功返回 `true`，失败返回 `false`。偏移和长度不能为负。空文件、偏移达到或超过文件末尾时失败并设置 `EINVAL`。指定的长度超过剩余字节数时，可能已经发送了部分数据才返回 `false`。

### close()

```php
Swoole\Coroutine\Socket->close(): bool
```

释放套接字，成功返回 `true`，失败返回 `false`。关闭可能唤醒正在等待的协程。建议在 `finally` 中显式关闭。

### isClosed()

```php
Swoole\Coroutine\Socket->isClosed(): bool
```

检查本地套接字是否已关闭。

### import()

```php
Swoole\Coroutine\Socket::import($stream): Swoole\Coroutine\Socket|false
```

将 PHP 的 socket 流资源导入协程。成功时返回使用独立描述符的 `Socket`，失败返回 `false`。若 PHP 流中还有已缓冲但未读取的数据，导入会失败，需先读完这些数据。

成功后原流关闭读缓冲。两者可以分别关闭，但共享同一个接收队列，避免交替读取。反向转换请使用 [export()](/coroutine_client/socket?id=export)。

```php
<?php
Swoole\Coroutine\run(function () {
    [$reader, $writer] = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, 0);
    $socket = Swoole\Coroutine\Socket::import($reader);
    fclose($reader);
    if ($socket !== false) {
        fwrite($writer, 'hello');
        echo $socket->recvAll(5, 1.0), PHP_EOL;
        $socket->close();
    }
    fclose($writer);
});
```

## 常量

常量的数值因平台而异。使用名称，避免硬编码或重新定义常量。

用途 | 常量示例
---|---
地址族 | `AF_INET`、`AF_INET6`、`AF_UNIX`
套接字类型 | `SOCK_STREAM`、`SOCK_DGRAM`
协议 | `IPPROTO_IP`、`IPPROTO_TCP`、`IPPROTO_UDP`
套接字选项 | `SOL_SOCKET`、`SO_REUSEADDR`、`SO_KEEPALIVE`
