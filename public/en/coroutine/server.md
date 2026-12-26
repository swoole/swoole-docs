# TCP Server

`Swoole\Coroutine\Server` is a fully [coroutine](/coroutine) class used to create coroutine `TCP` servers, supporting both TCP and [unixSocket](/learn?id=what-is-ipc) types.

Differences from the `Server` module:

* Dynamically creating and destroying - ports can be dynamically listened to, and servers can be dynamically closed during runtime.
* The process of handling connections is fully synchronous, allowing programs to sequentially handle `Connect`, `Receive`, and `Close` events.

!> Available in version 4.4 and above.
## Short Name

You can use the short name `Co\Server`.
## Methods
### __construct()

```php
Swoole\Coroutine\Server->__construct(string $host, int $port = 0, bool $ssl = false, bool $reuse_port = false)
```

Construction binds the address and starts listening. Supported addresses include IPv4 (`127.0.0.1`), IPv6 (`::1`) and Unix domain sockets (`unix:/tmp/test.sock`). When the TCP port is `0`, read the assigned port immediately from `$server->port`. A failed `bind()` or `listen()` throws `Swoole\Exception` with the socket error code.

With `$ssl = true`, configure a certificate and private key before starting the server. The `$reuse_port` argument is available since `4.4.4`. Set it to `true` to enable `SO_REUSEPORT` on supported platforms.

### set()

?> **Set protocol processing parameters.**

```php
Swoole\Coroutine\Server->set(array $setting): void
```

  * **Configuration Parameters**

    * The parameter `$setting` must be a one-dimensional associative indexed array, exactly the same as the configuration items accepted by the [setprotocol](/coroutine_client/socket?id=setprotocol) method.

    !> Parameters must be set before calling the [start()](/coroutine/server?id=start) method.

    * **Length Protocol**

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

    * **SSL Certificate Settings**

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

Register the connection handler before `start()`. The server creates a coroutine for each new connection and passes a [Connection](/coroutine/server?id=coroutineserverconnection) to the handler. With TLS enabled, the handler runs only after a successful handshake.

This example uses an ephemeral port and echoes one newline-terminated message. The client and server run in the same process.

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

Stops accepting new connections and returns the listening socket's `cancel()` result. It does not wait for existing handlers to finish. The instance is marked as stopped even if no pending `accept()` can be canceled. To listen again, release the old instance and create a new server.

### start()

```php
Swoole\Coroutine\Server->start(): bool
```

Applies the protocol settings stored by [set()](/coroutine/server?id=set) and enters the accept loop. Returns `true` after a normal shutdown. Configuration validation can also throw `Swoole\Exception`.

| Condition | Return value | `$server->errCode` |
| --- | --- | --- |
| No handler registered | `false` | `SOCKET_EINVAL` |
| Already running | `false` | `SOCKET_EALREADY` |
| Instance already stopped | `false` | `SOCKET_EINVAL` |

If file descriptors run out or a handler coroutine cannot be created, the server waits `1` second before retrying. An `accept()` timeout resumes the loop. An unrecoverable accept error emits a warning, sets `errCode` and returns `false`.

## Objects
### Coroutine\Server\Connection

The `Swoole\Coroutine\Server\Connection` object provides four methods:
#### recv()

```php
function recv(float $timeout = 0)
```

Calls `Socket->recvPacket()` with the timeout in seconds. With framing enabled, it returns one complete packet. An empty string means the peer closed the connection. On error or timeout it returns `false`. Inspect `exportSocket()->errCode` for the cause. Exit the read loop or handle these conditions explicitly before reading again.

#### send()

```php
function send(string $data)
```

Calls `Socket->sendAll()` and returns the number of bytes sent, or `false` on failure. Compare the result strictly with `strlen($data)` to confirm a complete send.

#### close()

Close the connection

```php
function close(): bool
```
#### exportSocket()

Get the current connected Socket object. You can call more low-level methods, please refer to [Swoole\Coroutine\Socket](/coroutine_client/socket)

```php
function exportSocket(): Swoole\Coroutine\Socket
```
## Complete Example

This multiprocess example requires `SO_REUSEPORT`. Both processes listen on the same port and echo incoming data. A normal peer shutdown ends the handler. A read failure reports the error from the connection's socket.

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

!> If running in a Cygwin environment, please change to single process. `$pool = new Swoole\Process\Pool(1);`
