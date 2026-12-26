# Coroutine TCP/UDP client

`Coroutine\Client` wraps [Coroutine\Socket](/coroutine_client/socket) for TCP, UDP and Unix domain sockets. Use [exportSocket()](/coroutine_client/client?id=exportsocket) to control read sizes, use vector I/O or cancel a pending operation.

## Complete Example

Start the [TCP server](/start/start_tcp_server) first. The client sends one line, reads through the newline that terminates the response and exits.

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

## Properties

| Property | Description |
| --- | --- |
| `type`, `setting` | Constructor type and settings merged by `set()` |
| `socket`, `fd` | Socket object and file descriptor once created. On release `socket` becomes `null`. Do not infer connection state from `fd` |
| `connected` | Local connection state. See [isConnected()](/coroutine_client/client?id=isconnected) |
| `errCode`, `errMsg` | Read the error code and message immediately after a network failure. A later success may leave an earlier error in place |

## Methods

### __construct()

```php
Swoole\Coroutine\Client->__construct(int $type)
```

Create the client in a coroutine. Choose `SWOOLE_SOCK_TCP`, `SWOOLE_SOCK_TCP6`, `SWOOLE_SOCK_UDP`, `SWOOLE_SOCK_UDP6`, `SWOOLE_SOCK_UNIX_STREAM` or `SWOOLE_SOCK_UNIX_DGRAM`. An unknown type throws `TypeError`.

### set()

```php
Swoole\Coroutine\Client->set(array $settings): bool
```

Successive calls merge settings and replace matching keys. Before socket creation, settings are stored until `connect()` or the first datagram operation. With an existing socket, the new options take effect immediately. Returns `true` on success. Invalid socket settings can throw `Swoole\Exception` when applied.

| Setting | Effect |
| --- | --- |
| `timeout` | Sets separate DNS, connect, read and write timeouts in seconds. Each stage has its own timer |
| `connect_timeout`, `read_timeout`, `write_timeout` | Override `timeout` in the same call. Zero leaves the current value unchanged |
| `bind_address`, `bind_port` | Bind a local address and port. Port `0` lets the OS choose |
| `socket_buffer_size`, `open_tcp_nodelay` | The buffer size must be positive. Only TCP and TCP6 apply `TCP_NODELAY` |
| `socks5_host`, `socks5_port` or `http_proxy_host`, `http_proxy_port` | TCP proxies require both host and port. SOCKS5 takes precedence if both are supplied |

See [setProtocol()](/coroutine_client/socket?id=setprotocol) for framing and TLS options and [timeout rules](/coroutine_client/init?id=timeout-rules) for the defaults.

### connect()

```php
Swoole\Coroutine\Client->connect(string $host, int $port = 0, float $timeout = 0, int $sock_flag = 0): bool
```

For TCP, supply a host name or IP address and a port. For a Unix domain socket pass a path, as in `$client->connect('/tmp/rpc.sock')`. Returns `true` on success. Leave `$sock_flag` at its default in `6.3.3`.

!> The default `$timeout` of `0` keeps existing settings. A nonzero value sets the connection timeout and, on success, replaces both read and write timeouts for subsequent operations. To keep separate limits, set `connect_timeout` in `set()` and omit the third argument.

A refused connection returns `false` and releases the newly created socket, so you can retry directly. Calling `connect()` with an existing socket returns `false` with `EISCONN`. Close it first. This example binds a port and starts listening only after the first attempt fails. Both checks print `bool(true)`.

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

Returns the local connection state. It can still be `true` after the peer closes. Check the result of each send and receive.

### send()

```php
Swoole\Coroutine\Client->send(string $data, float $timeout = 0): int|false
```

Sends a nonempty string, including binary data. Returns the number of bytes written. An error can leave a partial write, so compare the result with `strlen($data)`. Failure returns `false`. An empty string raises a warning and returns `false`.

### recv()

```php
Swoole\Coroutine\Client->recv(float $timeout = 0): string|false
```

A raw read can return part of a message or several messages. With length or EOF framing each read returns one packet including its header or delimiter. See [recvPacket()](/coroutine_client/socket?id=recvpacket) for length framing.

* On an unframed stream, `''` means the peer has finished sending. Use `===` to distinguish an empty string, the string `'0'` and `false`
* With length framing, a `package_length_func` result of `-1` also makes `recv()` return `''`. The client does not copy `SWOOLE_ERROR_PACKAGE_LENGTH_NOT_FOUND` into its `errCode`. An empty string alone cannot confirm an orderly shutdown
* A declared packet length exceeding `package_max_length` returns `false` with `SWOOLE_ERROR_PACKAGE_LENGTH_TOO_LARGE`
* Failure returns `false`. A read timeout sets `ETIMEDOUT` and leaves the connection open. After a framing timeout, call `recv()` again to continue the incomplete length or EOF packet

A nonzero `$timeout` on `send()` or `recv()` applies only to that call. This example times out once, then reads the completed packet. It prints `bool(true)` and `hello`.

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

Previews up to `$length` bytes without consuming them. When no data is available, the coroutine can suspend until the read timeout. Returns `''` at stream EOF or `false` on failure. A nonpositive length raises a warning and returns `false`. For an immediate check use the `MSG_DONTWAIT` flag on the underlying [Socket::peek()](/coroutine_client/socket?id=peek).

### sendfile()

```php
Swoole\Coroutine\Client->sendfile(string $filename, int $offset = 0, int $length = 0): bool
```

Works with TCP, TCP6 and Unix domain streams. Both `$offset` and `$length` are nonnegative byte counts. Zero length sends through the end of the file. Returns `true` on success or `false` on failure, including an empty file or an offset at or beyond EOF.

If the requested length exceeds the remaining bytes, some data may be sent before the call returns `false`. Save this example as a PHP file without a byte order mark. It sends the three letters after `<?` in the opening tag over a Unix domain socket and prints `php`.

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

Sends a datagram to a destination without requiring `connect()`. Returns `true` on success or `false` on failure or empty input. Use [Socket::sendto()](/coroutine_client/socket?id=sendto) to send an empty datagram.

### recvfrom()

```php
Swoole\Coroutine\Client->recvfrom(int $length, mixed &$address, mixed &$port = 0): string|false
```

Receives one datagram, truncating it to `$length` bytes. On success, writes the source address and optional port by reference. An empty datagram returns `''`. A nonpositive length, timeout or receive error returns `false` without changing the output arguments.

This loopback UDP exchange prints `ping` and `pong`.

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

Requires OpenSSL. Starts a TLS handshake on a connected TCP or TCP6 socket. Returns `true` on success or `false` for an existing TLS session, an unsupported socket type or a failed handshake. For TLS from the start, construct the client with `SWOOLE_SOCK_TCP | SWOOLE_SSL` and configure [certificate and host verification](/coroutine_client/init?id=ssl_verify_host) before connecting.

### getPeerCert()

```php
Swoole\Coroutine\Client->getPeerCert(): string|false
```

Returns the peer certificate as a string or `false` if unavailable.

### verifyPeerCert()

```php
Swoole\Coroutine\Client->verifyPeerCert(bool $allow_self_signed = false): bool
```

Returns the peer certificate verification result. Self-signed certificates are disallowed by default.

### exportSocket()

```php
Swoole\Coroutine\Client->exportSocket(): Swoole\Coroutine\Socket|false
```

Returns the same `Coroutine\Socket` object the client holds. Returns `false` before socket creation or after release. Closing that object also disconnects the client. For a PHP stream see [Socket::export()](/coroutine_client/socket?id=export).

### getsockname()

```php
Swoole\Coroutine\Client->getsockname(): array|false
```

Returns the local `address` and `port`, plus `host` as a compatibility alias for `address`. Returns `false` on failure.

### getpeername()

```php
Swoole\Coroutine\Client->getpeername(): array|false
```

Returns the peer address in the same format or `false` if there is no associated peer or the lookup fails. Use `recvfrom()` for the sender of an unconnected UDP datagram.

### close()

```php
Swoole\Coroutine\Client->close(): bool
```

Closes the socket and returns `true` on success. Without an available socket it returns `false` with `SWOOLE_ERROR_CLIENT_NO_CONNECTION`. Closing can wake a coroutine waiting for I/O.
