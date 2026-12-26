# TCP服务器

?> `Swoole\Coroutine\Server` 是一个完全[协程](/coroutine)化的类，用于创建协程`TCP`服务器，支持TCP和[unixSocket](/learn?id=什么是IPC)类型。

与[Server](/server/tcp_init)模块不同之处：

* 动态创建销毁，在运行时可以动态监听端口，也可以动态关闭服务器
* 处理连接的过程是完全同步的，程序可以顺序处理`Connect`、`Receive`、`Close`事件

!> 在4.4以上版本中可用

## 短命名

可使用`Co\Server`短名。

## 方法

### __construct()

```php
Swoole\Coroutine\Server->__construct(string $host, int $port = 0, bool $ssl = false, bool $reuse_port = false)
```

构造时绑定地址并开始监听。支持 IPv4（`127.0.0.1`）、IPv6（`::1`）及 Unix 域套接字（`unix:/tmp/test.sock`）。TCP 端口为 `0` 时，可立即从 `$server->port` 读取系统分配的端口。`bind()` 或 `listen()` 失败会抛出 `Swoole\Exception`，异常码为 Socket 错误码。

设为 `$ssl = true` 时，请在启动前配置证书和私钥。`$reuse_port` 自 `4.4.4` 起可用，设为 `true` 时会在支持的平台上启用 `SO_REUSEPORT`。

### set()

?> **设置协议处理参数。** 

```php
Swoole\Coroutine\Server->set(array $setting): void
```

  * **配置参数**

    * 参数`$setting`必须为一维的关联索引数组，与 [setprotocol](/coroutine_client/socket?id=setprotocol) 方法接受的配置项完全一致。

    !> 必须在 [start()](/coroutine/server?id=start) 方法之前设置参数

    * **长度协议**

    ```php
    $server = new Swoole\Coroutine\Server('127.0.0.1', $port, $ssl);
    $server->set([
      'open_length_check' => true,
      'package_max_length' => 1024 * 1024,
      'package_length_type' => 'N',
      'package_length_offset' => 0,
      'package_body_offset' => 4,
    ]);
    ```

    * **SSL证书设置**

    ```php
    $server->set([
      'ssl_cert_file' => dirname(__DIR__) . '/ssl/server.crt',
      'ssl_key_file' => dirname(__DIR__) . '/ssl/server.key',
    ]);
    ```

### handle()

```php
Swoole\Coroutine\Server->handle(callable $fn): void
```

在 `start()` 之前注册连接处理函数。服务器为每个新连接创建一个协程，并传入 [Connection](/coroutine/server?id=coroutineserverconnection)。启用 TLS 时，只有握手成功后才会调用处理函数。

下例使用系统分配的端口，接收一条以换行符结束的消息并原样发回。客户端和服务器在同一个进程内运行。

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\Server;
use Swoole\Coroutine\Server\Connection;

Coroutine\run(function () {
    $server = new Server('127.0.0.1', 0);
    $server->set(['open_eof_split' => true, 'package_eof' => "\n"]);
    $server->handle(function (Connection $conn) use ($server) {
        try {
            $data = $conn->recv(2.0);
            if ($data === false) {
                echo $conn->exportSocket()->errMsg, PHP_EOL;
            } elseif ($data !== '' && $conn->send($data) !== strlen($data)) {
                echo "Incomplete send\n";
            }
        } finally {
            $conn->close();
            $server->shutdown();
        }
    });

    Coroutine::create(function () use ($server) {
        $client = new Coroutine\Client(SWOOLE_SOCK_TCP);
        try {
            if (!$client->connect('127.0.0.1', $server->port, 2.0)) {
                $server->shutdown();
                throw new RuntimeException($client->errMsg, $client->errCode);
            }
            $client->send("hello\n");
            echo $client->recv(2.0);
        } finally {
            $client->close();
        }
    });

    var_dump($server->start()); // bool(true)
    var_dump($server->start()); // bool(false)
});
```

### shutdown()

```php
Swoole\Coroutine\Server->shutdown(): bool
```

停止接收新连接，返回监听 Socket 的 `cancel()` 结果。此方法不会等待已经启动的连接协程结束。即使没有正在等待的 `accept()` 可以取消，该对象也会被标为已停止。要重新监听，请释放原实例并创建新的服务器。

### start()

```php
Swoole\Coroutine\Server->start(): bool
```

应用 [set()](/coroutine/server?id=set) 保存的协议配置并进入接收循环。正常停止后返回 `true`。配置校验也可能抛出 `Swoole\Exception`。

| 调用条件 | 返回值 | `$server->errCode` |
| --- | --- | --- |
| 尚未注册 `handle()` | `false` | `SOCKET_EINVAL` |
| 已在运行 | `false` | `SOCKET_EALREADY` |
| 实例已停止 | `false` | `SOCKET_EINVAL` |

文件描述符耗尽或创建连接协程失败时，服务器等待 `1` 秒后重试。`accept()` 超时后继续等待。其他无法恢复的接收错误会触发警告，设置 `errCode` 并返回 `false`。

## 对象

### Coroutine\Server\Connection

`Swoole\Coroutine\Server\Connection`对象提供了四个方法：
 
#### recv()

```php
function recv(float $timeout = 0)
```

调用 `Socket->recvPacket()`，超时单位为秒。启用拆包协议后返回一个完整的数据包。返回空字符串表示对端已经关闭连接，返回 `false` 表示出错或超时，可通过 `exportSocket()->errCode` 查看原因。两种情况都应退出当前接收循环或显式处理，不要立即重复读取。

#### send()

```php
function send(string $data)
```

调用 `Socket->sendAll()`，返回发送的字节数，失败时可能返回 `false`。需要确认完整发送时，请与 `strlen($data)` 严格比较。

#### close()

关闭连接

```php
function close(): bool
```

#### exportSocket()

得到当前连接的Socket对象。可调用更多底层的方法，请参考 [Swoole\Coroutine\Socket](/coroutine_client/socket)

```php
function exportSocket(): Swoole\Coroutine\Socket
```

## 完整示例

多进程示例要求系统支持 `SO_REUSEPORT`。两个进程监听同一端口，收到数据后原样发回。对端正常关闭时直接结束处理，读取失败时从当前连接的 Socket 获取错误。

```php
<?php
use Swoole\Coroutine\Server;
use Swoole\Coroutine\Server\Connection;
use Swoole\Process;

$pool = new Process\Pool(2);
$pool->set(['enable_coroutine' => true]);
$pool->on('WorkerStart', function () {
    $server = new Server('127.0.0.1', 9501, false, true);
    Process::signal(SIGTERM, function () use ($server) {
        $server->shutdown();
    });
    $server->handle(function (Connection $conn) {
        try {
            while (true) {
                $data = $conn->recv(5.0);
                if ($data === '') {
                    break;
                }
                if ($data === false) {
                    $socket = $conn->exportSocket();
                    echo $socket->errCode, ' ', $socket->errMsg, PHP_EOL;
                    break;
                }
                if ($conn->send($data) !== strlen($data)) {
                    break;
                }
            }
        } finally {
            $conn->close();
        }
    });
    $server->start();
});
$pool->start();
```

!> 如果在Cygwin环境下运行请修改为单进程。`$pool = new Swoole\Process\Pool(1);`
