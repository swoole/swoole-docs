# Coroutine\Socket

Use `Coroutine\Socket` to listen on a port, control read and write sizes, frame packets and cancel pending operations. For simple exchanges with a server, see the [coroutine client](/coroutine_client/client).

## Complete Example

Start the [TCP server](/start/start_tcp_server) first. This example performs one read. TCP can deliver a response in several parts. See [recvPacket()](/coroutine_client/socket?id=recvpacket) for framed reads.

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

## Coroutine Scheduling

Call these methods in a coroutine. I/O can complete immediately when ready. Otherwise the coroutine suspends. One coroutine can read while another writes, but only one coroutine should wait in each direction. Timeouts are in seconds. Zero keeps the [current timeout](/coroutine_client/init?id=timeout-rules).

## Error Code

Check the return value first. Read `errCode` and `errMsg` immediately after an I/O failure. A read timeout sets `ETIMEDOUT`. Framing errors can use Swoole error codes. Invalid arguments can throw exceptions.

The local examples below use `swoole_coroutine_socketpair(AF_UNIX, SOCK_STREAM, 0)` to create two connected `Coroutine\Socket` objects without a listening port. Creation failure returns `false`.

## Properties

### fd

The file descriptor. The properties `fd`, `domain` (address family), `type` (socket type) and `protocol` (protocol number) are read-only. Use `isClosed()` to check for closure.

### errCode

Error code. The corresponding `errMsg` describes the error.

## Methods

### __construct()

```php
Swoole\Coroutine\Socket->__construct(int $domain, int $type, int $protocol = IPPROTO_IP)
```

Choose an address family (`AF_INET`, `AF_INET6` or `AF_UNIX`) and a socket type such as `SOCK_STREAM` or `SOCK_DGRAM`. The default protocol number `0` lets the system choose. Creation failure throws `Swoole\Coroutine\Socket\Exception`. Use the exception's `getCode()` for the error number.

### getOption()

```php
Swoole\Coroutine\Socket->getOption(int $level, int $opt_name): mixed
```

Available since `v4.3.2`. Looks up an option at the given protocol level. The result type depends on the option. Returns `false` on failure. For example, `getOption(SOL_SOCKET, SO_RCVTIMEO)` returns an array with `sec` and `usec`.

### setOption()

```php
Swoole\Coroutine\Socket->setOption(int $level, int $opt_name, mixed $opt_value): bool
```

Available since `v4.3.2`. Returns `true` on success and `false` on failure. The option determines the type of `$opt_value`. At the `SOL_SOCKET` level, `SO_REUSEADDR` accepts an integer and `SO_LINGER` takes `l_onoff` and `l_linger`.

For `SO_RCVTIMEO` and `SO_SNDTIMEO`, supply an array or object with `sec` (seconds) and `usec` (microseconds). A missing field raises a warning and returns `false`. An invalid value type throws `TypeError`. The former sets the coroutine read timeout. The latter sets both connect and write timeouts. Two zero fields leave the current timeout unchanged.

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

Available since `v4.3.2`. Configures framing and TLS. Returns `true` on success. Invalid settings such as an unknown `package_length_type` throw `Swoole\Exception`. Framing applies to `recvPacket()`. A direct `recv()` still reads raw bytes.

| Framing | Options |
| --- | --- |
| Delimiter | `open_eof_check`, `package_eof`. Enabling `open_eof_split` also enables EOF checking |
| Length field | `open_length_check`, `package_length_type`, `package_length_offset`, `package_body_offset`. Both offsets are clamped to `0–65535` bytes |
| Custom length | Enable `open_length_check` and supply a `package_length_func` callback |
| Built-in protocols | `open_mqtt_protocol` or `open_fastcgi_protocol`. FastCGI lengths include the 8-byte header, content and padding |
| Packet limit | `package_max_length` counts the entire packet including the header. Updating unrelated options preserves this limit |

Choose one framing mode. When length and EOF checks are both enabled, `recvPacket()` uses length framing first. See [TCP message boundaries](/learn).

| TLS feature | Options |
| --- | --- |
| TLS and HTTP/2 negotiation | `open_ssl`, `open_http2_protocol`. The latter does not parse HTTP/2 frames |
| Certificate and key | Provide both `ssl_cert_file` and `ssl_key_file`, with `ssl_passphrase` if required |
| [Peer verification](/coroutine_client/init?id=ssl_verify_host) | `ssl_verify_peer`, `ssl_verify_host`, `ssl_host_name`, `ssl_cafile`, `ssl_capath`, `ssl_verify_depth`, `ssl_allow_self_signed`, `ssl_client_cert_file` |
| Protocols and algorithms | `ssl_protocols`, `ssl_ciphers`, `ssl_ecdh_curve`, `ssl_compress`, `ssl_disable_compression`. Only BoringSSL builds support `ssl_grease`, clamped to `0–255` |

### bind()

```php
Swoole\Coroutine\Socket->bind(string $address, int $port = 0): bool
```

Binds a local address. Returns `true` on success or `false` on failure. Port `0` lets the system choose a port. Retrieve it with [getsockname()](/coroutine_client/socket?id=getsockname). Unix domain sockets take a path.

### listen()

```php
Swoole\Coroutine\Socket->listen(int $backlog = 512): bool
```

Starts listening. Returns `true` on success or `false` on failure. The queue of connections awaiting `accept()` defaults to `512` entries and is subject to system limits such as `net.core.somaxconn` on Linux.

### accept()

```php
Swoole\Coroutine\Socket->accept(float $timeout = 0): Swoole\Coroutine\Socket|false
```

Accepts one connection on a listening socket and returns a new `Coroutine\Socket`. Returns `false` on timeout or failure. Run `nc 127.0.0.1 9601` in another terminal within five seconds to receive `hello`.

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

Supply a port with an IP address or host name. Use a path for a Unix domain socket. Returns `true` on success or `false` on timeout or failure. Here `$timeout` applies only during connection.

### checkLiveness()

```php
Swoole\Coroutine\Socket->checkLiveness(): bool
```

Available since `v4.5.0`. Probes the connection without blocking or consuming data. Returns `false` on detected EOF or closure. An idle socket can return `true`. Check subsequent I/O results.

### send()

```php
Swoole\Coroutine\Socket->send(string $data, float $timeout = 0): int|false
```

Sends text or binary data. Returns the byte count written, which may be less than `strlen($data)`, or `false` on failure.

### sendAll()

```php
Swoole\Coroutine\Socket->sendAll(string $data, float $timeout = 0): int|false
```

Available since `v4.3.0`. Writes until completion or error. A failure after progress can return the byte count already written. Failure before progress returns `false`. Compare the result strictly with `strlen($data)`.

### peek()

Inspect up to `$length` bytes without consuming them. The next `recv()` can read the same bytes.

```php
Swoole\Coroutine\Socket->peek(int $length = 65536, float $timeout = 0, int $flags = 0): string|false
```

`v6.3.0` added `$timeout` in seconds and `$flags`. Zero uses the current read timeout. The coroutine may suspend while waiting. Where supported, pass `MSG_DONTWAIT` for an immediate attempt. Failure returns `false` and sets `errCode`. An empty string on a stream indicates EOF.

### export()

?> Swoole >= `v6.3.0`

```php
Swoole\Coroutine\Socket->export(): resource|false
```

Export a PHP stream or return `false` on failure. Each call duplicates the descriptor. Close the stream with `fclose()` and the socket with `close()`. Both refer to one connection, so `shutdown()` affects both. Avoid competing reads or attempting to transfer an existing TLS session this way.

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

Both reads print `ping`.

### recv()

```php
Swoole\Coroutine\Socket->recv(int $length = 65536, float $timeout = 0): string|false
```

Returns up to `$length` bytes. A read can be short. Returns `''` at stream EOF or `false` on failure or timeout. A nonpositive length selects the default `65536` for `recv()`, `recvAll()`, `recvLine()`, `recvWithBuffer()` and `peek()`. Keep lengths bounded to limit memory use.

### recvAll()

```php
Swoole\Coroutine\Socket->recvAll(int $length = 65536, float $timeout = 0): false|string
```

Available since `v4.3.0`. Tries to read the requested length with one timeout for the whole operation. A timeout or EOF after progress returns the bytes already read. With no progress, timeout returns `false` and EOF returns `''`. Check the string length. The next call will not repeat bytes already returned.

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

The four vector I/O methods are available since `v4.5.7`. For reads, pass positive integer byte counts. The result is an array of strings filled in order. The last segment may be short. Returns `[]` at EOF without data or `false` on failure.

A read length other than a positive integer or a write item other than a nonempty string throws `Swoole\Coroutine\Socket\Exception`. Exceeding the system's `IOV_MAX` segment count returns `false` with `EINVAL`.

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

Tries to fill every segment. Early EOF can yield a partial result. For example, reading `[4, 4]` from a peer that sends `abcdef` and shuts down writes yields `['abcd', 'ef']`. EOF without data returns `[]`. Read failure returns `false`.

### writeVector()

```php
Swoole\Coroutine\Socket->writeVector(array $io_vector, float $timeout = 0): false|int
```

Writes an array of nonempty strings in order. Returns the total byte count written, possibly a partial write, or `false` on failure.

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

Tries to write all segments. Compare the byte count with the sum of the segment lengths. Returns `false` on failure before any bytes are written.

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

Available since `v4.4.0`. Returns one packet using the framing selected by [setProtocol()](/coroutine_client/socket?id=setprotocol), including its length header or delimiter. Without framing it reads raw bytes. Returns `''` at EOF or `false` on failure.

Length framing distinguishes two error cases.

* If `package_length_func` returns `-1`, `recvPacket()` returns `''` and sets `SWOOLE_ERROR_PACKAGE_LENGTH_NOT_FOUND`. In this case the empty string does not indicate normal EOF
* If the declared packet length exceeds `package_max_length`, the result is `false` with `SWOOLE_ERROR_PACKAGE_LENGTH_TOO_LARGE`

On a length or EOF framing timeout, the incomplete packet stays buffered. Here a four-byte unsigned big-endian integer gives the body length. After the first timeout the writer finishes the body and sends another packet. All three checks print `bool(true)`.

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

Reads through the first `\r` or `\n` or up to the length limit. The terminator is included, so `\r\n` spans two calls. EOF returns remaining data or `''` if none remains. A read error returns `false`.

### recvWithBuffer()

```php
Swoole\Coroutine\Socket->recvWithBuffer(int $length = 65536, float $timeout = 0): string|false
```

Returns up to `$length` bytes. It shares a read-ahead buffer with `recvLine()`, useful for frequent small reads. Returns `''` once the stream ends and the buffer is empty, or `false` on failure. Switching to `recv()` can bypass prefetched bytes.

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

Receive one datagram. The `$peername` argument is passed by reference. On a successful UDP receive, the method returns the payload and sets `$peername['address']` and `$peername['port']` to the sender's address and port. An empty datagram returns an empty string and still updates the sender information.

The timeout is in seconds. The default of `0` uses the socket's read timeout. A timeout or failure returns `false`, sets `errCode` and leaves `$peername` unchanged. Check the return value before reading the sender information.

This example sends an empty UDP datagram over loopback, then waits for a second one. The OS assigns the port.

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

Both checks should print `bool(true)`.

### sendto()

```php
Swoole\Coroutine\Socket->sendto(string $addr, int $port, string $data): int|false
```

Send one datagram through a `SOCK_DGRAM` socket. IPv4 and IPv6 sockets accept IP addresses or hostnames. Hostnames are resolved for the socket's address family. For Unix datagram sockets, pass the path and port `0`. Both name resolution and waiting for a write can suspend the coroutine.

Returns the byte count on success, including `0` for an empty datagram. Failure returns `false` and updates `errCode`. Test with `=== false`. See [recvfrom()](/coroutine_client/socket?id=recvfrom) for a round trip.

### getsockname()

```php
Swoole\Coroutine\Socket->getsockname(): false|array
```

Returns the local `address` and `port` in an array or `false` on failure.

### getpeername()

```php
Swoole\Coroutine\Socket->getpeername(): false|array
```

Returns the peer `address` and `port` in an array or `false` if no peer is associated or the lookup fails. For unconnected datagrams, use `recvfrom()` to identify the sender.

### getBoundCid()

```php
Swoole\Coroutine\Socket->getBoundCid(int $event): int
```

Pass `SWOOLE_EVENT_READ` or `SWOOLE_EVENT_WRITE` to query the coroutine ID waiting in that direction. Returns `0` if none is waiting.

### cancel()

```php
Swoole\Coroutine\Socket->cancel(int $event = SWOOLE_EVENT_READ): bool
```

Cancels a pending read (the default) or write. Returns `true` on success or `false` when no coroutine is waiting or cancellation fails. A canceled read reports `ECANCELED` in `errCode`. The socket remains usable.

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

Shut down reads (`0`), writes (`1`), or both (`2`). Returns whether the operation succeeded. Call `close()` to release the descriptor.

### sslHandshake()

```php
Swoole\Coroutine\Socket->sslHandshake(): bool
```

Requires OpenSSL. Performs a TLS handshake and returns `true` on success or `false` on failure. If you enable `open_ssl` with `setProtocol()` before connecting, `connect()` performs the handshake automatically.

### sendFile()

```php
Swoole\Coroutine\Socket->sendFile(string $file, int $offset = 0, int $length = 0): bool
```

Sends from byte `$offset`. A `$length` of `0` sends through EOF. Returns `true` on success or `false` on failure. Offset and length must be nonnegative. An empty file or an offset at or beyond EOF fails with `EINVAL`. A length exceeding the remaining bytes can cause a `false` result after a partial transfer.

### close()

```php
Swoole\Coroutine\Socket->close(): bool
```

Releases the socket. Returns `true` on success or `false` on failure. Closing can wake a waiting coroutine. Close explicitly in `finally`.

### isClosed()

```php
Swoole\Coroutine\Socket->isClosed(): bool
```

Reports whether the local socket has closed.

### import()

```php
Swoole\Coroutine\Socket::import($stream): Swoole\Coroutine\Socket|false
```

Import a PHP socket stream resource. Returns a `Socket` with a separate descriptor, or `false` on failure. Drain any unread data buffered by the PHP stream before importing it.

Import disables read buffering on the original stream. Both handles can be closed independently but share a receive queue. Read from one handle only. See [export()](/coroutine_client/socket?id=export) for the reverse operation.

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

## Constants

Constant values vary by platform. Refer to the names and avoid redefining them.

Purpose | Examples
---|---
Address family | `AF_INET`, `AF_INET6`, `AF_UNIX`
Socket type | `SOCK_STREAM`, `SOCK_DGRAM`
Protocol | `IPPROTO_IP`, `IPPROTO_TCP`, `IPPROTO_UDP`
Socket options | `SOL_SOCKET`, `SO_REUSEADDR`, `SO_KEEPALIVE`
