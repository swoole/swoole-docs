# 协程 TCP/UDP 客户端

`Coroutine\Client` 封装了 [Coroutine\Socket](/coroutine_client/socket)，支持 TCP、UDP 和 Unix 域套接字。需要指定每次读取的字节数、分段读写或取消等待时，可通过 [exportSocket()](/coroutine_client/client?id=exportsocket) 访问底层套接字。

## 完整示例

先启动 [TCP 服务器](/start/start_tcp_server)。客户端发送一行文本，用换行符识别响应的结尾，收到一条响应后退出。

```php
<?php
use Swoole\Coroutine\Client;
use function Swoole\Coroutine\run;

run(function () {
    $client = new Client(SWOOLE_SOCK_TCP);
    $client->set([
        'connect_timeout' => 1.0,
        'write_timeout' => 2.0,
        'read_timeout' => 0.5,
        'open_eof_split' => true,
        'package_eof' => "\n",
        'package_max_length' => 8192,
    ]);
    if (!$client->connect('127.0.0.1', 9501)) {
        throw new RuntimeException($client->errMsg, $client->errCode);
    }
    try {
        $request = "hello world\n";
        if ($client->send($request) !== strlen($request)) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        $reply = $client->recv();
        if ($reply === false) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        echo $reply === '' ? "Connection closed\n" : $reply;
    } finally {
        $client->close();
    }
});
```

## 属性

| 属性 | 说明 |
| --- | --- |
| `type`、`setting` | 构造时传入的类型和 `set()` 合并保存的配置 |
| `socket`、`fd` | 创建套接字后可取得对象和文件描述符。释放后 `socket` 为 `null`，不要用 `fd` 判断连接状态 |
| `connected` | 本地记录的连接状态，参见 [isConnected()](/coroutine_client/client?id=isconnected) |
| `errCode`、`errMsg` | 网络操作失败时立即读取错误码和错误信息。后续成功的调用不一定清除旧错误 |

## 方法

### __construct()

```php
Swoole\Coroutine\Client->__construct(int $type)
```

在协程内创建。`$type` 可选 `SWOOLE_SOCK_TCP`、`SWOOLE_SOCK_TCP6`、`SWOOLE_SOCK_UDP`、`SWOOLE_SOCK_UDP6`、`SWOOLE_SOCK_UNIX_STREAM` 或 `SWOOLE_SOCK_UNIX_DGRAM`。未知类型抛出 `TypeError`。

### set()

```php
Swoole\Coroutine\Client->set(array $settings): bool
```

多次调用会合并配置，同名键以后一次为准。套接字尚未创建时先保存配置，在 `connect()` 或首次收发数据报时应用。已有套接字时立即应用本次传入的选项。成功返回 `true`。无效的套接字配置可能在应用时抛出 `Swoole\Exception`。

| 配置 | 用途 |
| --- | --- |
| `timeout` | 分别设置 DNS、连接、读、写超时，单位为秒。各阶段独立计时 |
| `connect_timeout`、`read_timeout`、`write_timeout` | 同一次配置中优先于 `timeout`。`0` 保留已有值 |
| `bind_address`、`bind_port` | 绑定本地地址和端口。端口为 `0` 时由系统分配 |
| `socket_buffer_size`、`open_tcp_nodelay` | 缓冲区大小须为正数。仅 TCP 和 TCP6 应用 `TCP_NODELAY` |
| `socks5_host`、`socks5_port` 或 `http_proxy_host`、`http_proxy_port` | TCP 代理需同时指定主机和端口。两组都提供时优先使用 SOCKS5 |

分包和 TLS 选项见 [setProtocol()](/coroutine_client/socket?id=setprotocol)。各项超时的默认值见[超时规则](/coroutine_client/init?id=超时规则)。

### connect()

```php
Swoole\Coroutine\Client->connect(string $host, int $port = 0, float $timeout = 0, int $sock_flag = 0): bool
```

TCP 使用域名或 IP 地址和端口。Unix 域套接字传入路径，如 `$client->connect('/tmp/rpc.sock')`。成功返回 `true`。`6.3.3` 中 `$sock_flag` 保留默认值即可。

!> `$timeout` 默认为 `0`，沿用已有设置。非零值用于本次连接，成功后还会覆盖后续的读写超时。要保留不同的读写超时，请在 `set()` 中设置 `connect_timeout` 并省略第三个参数。

连接被拒绝时返回 `false`，底层释放本次创建的套接字，可直接重试。已有套接字时再次调用会返回 `false` 并设置 `EISCONN`，需先 `close()`。以下示例先绑定端口，等第一次连接失败后再开始监听，两次检查均输出 `bool(true)`。

```php
<?php
use Swoole\Coroutine\Client;
use Swoole\Coroutine\Socket;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Socket(AF_INET, SOCK_STREAM);
    $client = new Client(SWOOLE_SOCK_TCP);
    try {
        if (!$server->bind('127.0.0.1', 0)) {
            throw new RuntimeException($server->errMsg, $server->errCode);
        }
        $port = $server->getsockname()['port'];
        var_dump(!$client->connect('127.0.0.1', $port, 1.0));
        if (!$server->listen()) {
            throw new RuntimeException($server->errMsg, $server->errCode);
        }
        var_dump($client->connect('127.0.0.1', $port, 1.0));
    } finally {
        if ($client->isConnected()) {
            $client->close();
        }
        $server->close();
    }
});
```

### isConnected()

```php
Swoole\Coroutine\Client->isConnected(): bool
```

返回本地连接状态。即使对端已关闭，仍可能返回 `true`。请检查实际收发结果。

### send()

```php
Swoole\Coroutine\Client->send(string $data, float $timeout = 0): int|false
```

发送非空字符串，支持二进制数据。返回实际写入的字节数。中途出错时可能只写入一部分，请与 `strlen($data)` 比较。失败返回 `false`。空字符串会触发警告并返回 `false`。

### recv()

```php
Swoole\Coroutine\Client->recv(float $timeout = 0): string|false
```

未配置分包时，一次读取可能只得到一部分数据，也可能读到多条消息。启用长度或 EOF 分包后，每次返回一个包，包含包头或结束符。长度分包示例见 [recvPacket()](/coroutine_client/socket?id=recvpacket)。

* 未启用分包时，流式连接返回 `''` 表示对端已结束发送。请用 `===` 区分空字符串、字符串 `'0'` 和 `false`
* 长度分包时，若 `package_length_func` 返回 `-1`，`recv()` 也会返回 `''`，且不会将底层的 `SWOOLE_ERROR_PACKAGE_LENGTH_NOT_FOUND` 复制到客户端的 `errCode`。不要仅凭空字符串判断对端正常关闭
* 声明的包长超过 `package_max_length` 时返回 `false`，`errCode` 为 `SWOOLE_ERROR_PACKAGE_LENGTH_TOO_LARGE`
* 失败返回 `false`。读超时会设置 `ETIMEDOUT`，连接不会自动关闭。长度或 EOF 分包超时后可再次调用 `recv()` 继续接收未完成的包

`send()` 和 `recv()` 的非零 `$timeout` 只影响本次操作。以下示例先让一次读操作超时，再接收对端补齐的数据，输出 `bool(true)` 和 `hello`。

```php
<?php
use Swoole\Coroutine\Client;
use Swoole\Coroutine\Socket;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Socket(AF_INET, SOCK_STREAM);
    $client = new Client(SWOOLE_SOCK_TCP);
    $client->set(['open_eof_split' => true, 'package_eof' => "\n"]);
    if (!$server->bind('127.0.0.1', 0) || !$server->listen()) {
        throw new RuntimeException($server->errMsg, $server->errCode);
    }
    if (!$client->connect('127.0.0.1', $server->getsockname()['port'], 1.0)) {
        throw new RuntimeException($client->errMsg, $client->errCode);
    }
    $peer = $server->accept(1.0);
    $server->close();
    if ($peer === false) {
        $client->close();
        throw new RuntimeException('accept failed');
    }
    try {
        $peer->sendAll('hel', 1.0);
        var_dump($client->recv(0.02) === false && $client->isConnected());
        $peer->sendAll("lo\n", 1.0);
        echo $client->recv();
    } finally {
        $peer->close();
        $client->close();
    }
});
```

### peek()

```php
Swoole\Coroutine\Client->peek(int $length = 65535): string|false
```

预读最多 `$length` 字节，保留数据供后续读取。没有可读数据时会挂起协程，受读超时限制。流结束返回 `''`，失败返回 `false`。长度必须大于 `0`，否则触发警告并返回 `false`。要立即尝试读取，可使用底层 [Socket::peek()](/coroutine_client/socket?id=peek) 的 `MSG_DONTWAIT` 标志。

### sendfile()

```php
Swoole\Coroutine\Client->sendfile(string $filename, int $offset = 0, int $length = 0): bool
```

仅用于 TCP、TCP6 和 Unix 域流式套接字。`$offset`、`$length` 为非负字节数，长度为 `0` 时发送到文件末尾。成功返回 `true`，失败返回 `false`。空文件及起点达到或超过文件末尾的情况均会失败。

指定的长度超过剩余字节数时，即使返回 `false` 也可能已经发送部分内容。以下示例保存为无 BOM 的 PHP 文件后运行，用 Unix 域套接字发送脚本开头 `<?php` 中的 `php`，输出 `php`。

```php
<?php
use Swoole\Coroutine\Client;
use Swoole\Coroutine\Socket;
use function Swoole\Coroutine\run;

run(function () {
    $path = sys_get_temp_dir() . '/swoole-' . bin2hex(random_bytes(8)) . '.sock';
    $server = new Socket(AF_UNIX, SOCK_STREAM);
    $client = new Client(SWOOLE_SOCK_UNIX_STREAM);
    try {
        if (!$server->bind($path) || !$server->listen()) {
            throw new RuntimeException($server->errMsg, $server->errCode);
        }
        if (!$client->connect($path, 0, 1.0)) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        $peer = $server->accept(1.0);
        if ($peer === false) {
            throw new RuntimeException($server->errMsg, $server->errCode);
        }
        if (!$client->sendfile(__FILE__, 2, 3)) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        echo $peer->recvAll(3, 1.0), PHP_EOL;
    } finally {
        if ($client->isConnected()) {
            $client->close();
        }
        if (isset($peer) && $peer !== false) {
            $peer->close();
        }
        $server->close();
    }
});
```

### sendto()

```php
Swoole\Coroutine\Client->sendto(string $address, int $port, string $data): bool
```

向指定目标发送一个数据报，无需先 `connect()`。成功返回 `true`，发送失败或 `$data` 为空字符串时返回 `false`。要发送空数据报，请用 [Socket::sendto()](/coroutine_client/socket?id=sendto)。

### recvfrom()

```php
Swoole\Coroutine\Client->recvfrom(int $length, mixed &$address, mixed &$port = 0): string|false
```

接收一个数据报，最多返回 `$length` 字节，超出的部分会被截断。成功时按引用写回来源地址和可选的端口，空数据报返回 `''`。长度非正、超时或接收失败时返回 `false`，不改写来源信息。

以下示例在本机交换两个 UDP 数据报，输出 `ping` 和 `pong`。

```php
<?php
use Swoole\Coroutine\Client;
use Swoole\Coroutine\Socket;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Socket(AF_INET, SOCK_DGRAM);
    $client = new Client(SWOOLE_SOCK_UDP);
    $client->set(['read_timeout' => 1.0]);
    try {
        if (!$server->bind('127.0.0.1', 0)) {
            throw new RuntimeException($server->errMsg, $server->errCode);
        }
        if (!$client->sendto('127.0.0.1', $server->getsockname()['port'], 'ping')) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        $request = $server->recvfrom($peer, 1.0);
        if ($request === false || $server->sendto($peer['address'], $peer['port'], 'pong') !== 4) {
            throw new RuntimeException($server->errMsg, $server->errCode);
        }
        $reply = $client->recvfrom(64, $address, $port);
        if ($reply === false) {
            throw new RuntimeException($client->errMsg, $client->errCode);
        }
        echo $request, PHP_EOL, $reply, PHP_EOL;
    } finally {
        $client->close();
        $server->close();
    }
});
```

### enableSSL()

```php
Swoole\Coroutine\Client->enableSSL(): bool
```

需要 OpenSSL。在已连接的 TCP 或 TCP6 套接字上启动 TLS 握手，成功返回 `true`。重复启用、套接字类型不支持或握手失败时返回 `false`。若从连接开始就使用 TLS，可用 `SWOOLE_SOCK_TCP | SWOOLE_SSL` 创建客户端，在连接前设置[证书和主机名校验](/coroutine_client/init?id=ssl_verify_host)。

### getPeerCert()

```php
Swoole\Coroutine\Client->getPeerCert(): string|false
```

获取对端证书字符串，无法取得时返回 `false`。

### verifyPeerCert()

```php
Swoole\Coroutine\Client->verifyPeerCert(bool $allow_self_signed = false): bool
```

返回对端证书校验结果。默认不允许自签名证书。

### exportSocket()

```php
Swoole\Coroutine\Client->exportSocket(): Swoole\Coroutine\Socket|false
```

返回客户端持有的同一个 `Coroutine\Socket` 对象。尚未创建套接字或已释放时返回 `false`。关闭导出的对象也会断开客户端。需要 PHP 流时参见 [Socket::export()](/coroutine_client/socket?id=export)。

### getsockname()

```php
Swoole\Coroutine\Client->getsockname(): array|false
```

返回本地地址，含 `address`、`port` 和兼容旧代码的 `host`（同 `address`）。失败返回 `false`。

### getpeername()

```php
Swoole\Coroutine\Client->getpeername(): array|false
```

返回相同格式的对端地址。没有关联的对端或查询失败时返回 `false`。无连接的 UDP 通信请从 `recvfrom()` 获取来源。

### close()

```php
Swoole\Coroutine\Client->close(): bool
```

关闭套接字，成功返回 `true`。没有可用套接字时返回 `false`，`errCode` 为 `SWOOLE_ERROR_CLIENT_NO_CONNECTION`。关闭时可能唤醒正在等待收发的协程。
