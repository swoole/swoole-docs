# Swoole\Client

`Client` is a synchronous TCP, UDP and Unix domain socket client. Waiting for a connection, write or read blocks the current thread. Use [Coroutine\Client](/coroutine_client/client) in a coroutine or [Async\Client](/client_async) for event callbacks.

## Complete Example

Start the [TCP server](/start/start_tcp_server) first. The client reads one newline-terminated response and prints `Server: hello world`.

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

## Methods

### __construct()

```php
Swoole\Client->__construct(int $type, bool $async = SWOOLE_SOCK_SYNC, string $id = '')
```

Choose `SWOOLE_SOCK_TCP`, `SWOOLE_SOCK_TCP6`, `SWOOLE_SOCK_UDP`, `SWOOLE_SOCK_UDP6`, `SWOOLE_SOCK_UNIX_STREAM` or `SWOOLE_SOCK_UNIX_DGRAM`. An unknown type throws `TypeError`. Combine flags such as `SWOOLE_SSL` and [SWOOLE_KEEP](/client?id=swoole_keep) with bitwise OR.

`$async` must be `false` (`SWOOLE_SOCK_SYNC`). Passing `true` throws `Error`. A nonempty `$id` distinguishes pools for the same destination.

### set()

```php
Swoole\Client->set(array $settings): bool
```

Call before `connect()`. Repeated calls merge [settings](/client?id=configuration), replacing matching keys. A `true` result means the settings were stored. They are applied and validated when opening a new connection. An unknown `package_length_type`, for example, can throw `Swoole\Exception` at that point. Calling `set()` later does not reconfigure the active socket.

### connect()

```php
Swoole\Client->connect(string $host, int $port = 0, float $timeout = 0.5, int $sock_flag = 0): bool
```

Supply a host name or IP address and a port. For Unix domain sockets use a path and port `0`. A successful blocking connection returns `true`. Failure returns `false` and may raise a warning. You can retry on the same object after a refused connection. If already connected, call `close()` before reconnecting.

* `$timeout` is in seconds and defaults to `0.5`. It also sets read and write timeouts on a new synchronous connection. Reused connections keep their original timeouts
* TCP defaults to `$sock_flag = 0`. With `1` a nonblocking connection can still be pending when the call returns `true`. Use [swoole_client_select()](/client?id=swoole_client_select) to wait for writability and check the connection result
* Plain UDP stores a send destination by default. With `1` the OS associates a peer and filters datagrams from other sources. Neither mode confirms that a remote service is running

### recv()

```php
Swoole\Client->recv(int $size = 65536, int $flag = 0): string|false
```

Check for `=== false` on read failure. Stream EOF and an empty UDP datagram both return `''`. Framing adds the following cases.

| Mode | Result and limits |
| --- | --- |
| Raw | Returns the bytes read. The signature advertises `65536` for `$size`, but 6.3.3 uses `65535` when omitted and caps each read at `65535` bytes without `MSG_WAITALL` |
| Delimiter | Returns a packet including the delimiter. Reaching the packet limit without a delimiter raises a warning and returns `false` |
| Length | Returns a complete packet including its header. An invalid header, a length above `package_max_length` or premature EOF can return `''` |

!> With [framing](/client?id=protocol-parsing), the protocol determines the packet length. A synchronous read timeout can discard part of a frame. Close the connection and start a new session instead of relying on the next `recv()` to resume that frame.

### send()

```php
Swoole\Client->send(string $data, int $flag = 0): false|int
```

Sends a nonempty string, including binary data. Compare the returned byte count with `strlen($data)`. Failure returns `false`. An empty string raises a warning and returns `false`.

### sendfile()

```php
Swoole\Client->sendfile(string $filename, int $offset = 0, int $length = 0): bool
```

Sends a file over a stream socket. Both `$offset` and `$length` are nonnegative byte counts. Zero length sends through EOF. Returns `true` on success. A missing or empty file, an out-of-range request or a datagram socket returns `false`. A synchronous TCP client built with OpenSSL can also send files over TLS.

### sendto()

```php
Swoole\Client->sendto(string $ip, int $port, string $data): bool
```

Supports UDP, UDP6 and Unix domain datagrams. Use a path and port `0` for Unix sockets. You can send directly to a destination, but a socket created by `sendto()` does not apply settings stored by `set()`. Call `connect()` first to bind a local address or configure a read timeout.

Returns `true` on success or `false` on failure. Empty data raises a warning. A port outside `0–65535` sets `SWOOLE_ERROR_BAD_PORT`. On name resolution failure check `errCode` (for example, `SWOOLE_ERROR_DNSLOOKUP_RESOLVE_FAILED`) instead of relying on warning text.

Start the [UDP server](/start/start_udp_server) first. The example prints `127.0.0.1:9502 Server: ping`.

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

Start a TLS handshake on an established plain TCP connection. The server must switch to TLS at the same point. For TLS from the start, pass `SWOOLE_SSL` when constructing the client.

```php
Swoole\Client->enableSSL(?callable $onSslReady = null): bool
```

The synchronous client blocks until the handshake completes. It returns `true` on success and `false` on failure. In 6.3.3 omit the argument entirely. Passing a callback or even an explicit `null` throws `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS`.

The local service must echo the first plain line and then immediately start a TLS handshake. Its certificate must be valid for `localhost` and issued by the CA in `ca/ca-cert.pem`.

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

After the TLS handshake, returns the peer's X.509 certificate as a string or `false` on failure. Use PHP's `openssl_x509_parse()` to inspect it.

### verifyPeerCert()

```php
Swoole\Client->verifyPeerCert(): bool
```

Checks the peer certificate and returns `true` on success or `false` on failure. Set `ssl_verify_peer` before connecting to verify the peer during the handshake.

### isConnected()

```php
Swoole\Client->isConnected(): bool
```

Reports local connection state. The peer may have closed even if this returns `true`. Check each I/O result.

### getsockname()

```php
Swoole\Client->getsockname(): array|false
```

Returns the local `host` and `port` in an array or `false` on failure.

### getpeername()

```php
Swoole\Client->getpeername(): array|false
```

For streams, returns the connected peer. For datagrams, call after a successful `recv()` to identify the most recent sender. Returns `host` and `port` or `false` on failure.

### close()

```php
Swoole\Client->close(bool $force = false): bool
```

Returns `true` on success. Calling it without a connection raises a warning and returns `false`. You can call `connect()` again after closing. With [SWOOLE_KEEP](/client?id=swoole_keep), `close(true)` forces the connection to close.

### shutdown()

```php
Swoole\Client->shutdown(int $how): bool
```

Use `Client::SHUT_RD`, `Client::SHUT_WR` or `Client::SHUT_RDWR` to shut down reads, writes or both. Returns `true` on success or `false` for an invalid direction or failure. Still call `close()`.

### getSocket()

```php
Swoole\Client->getSocket(): \Socket|false
```

Requires PHP's `sockets` extension and a build with `--enable-sockets`. Returns a PHP `\Socket` object, the same object on repeated calls for one connection. Returns `false` on failure. Persistent connections do not support this method.

This example connects to the local [TCP server](/start/start_tcp_server), sets `SO_KEEPALIVE` and reads it back.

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

Waits synchronously for descriptors. Also available as `swoole_select()`. The `$read`, `$write` and `$except` sets check for readable, writable and hung-up descriptors. Pass array variables of connected clients or socket streams by reference. Use a variable containing `null` for an unused set.

`$timeout` is in seconds and defaults to `0.5`. Pass `0` to poll immediately. A timeout returns `0`. No valid descriptors or a system call failure raises a warning and returns `false`. On Linux the implementation uses `poll()`, avoiding the `FD_SETSIZE` limit of `select()`.

Returns the number of distinct ready descriptors. Each array retains only ready entries with their original keys. Rebuild the arrays before each wait. This example returns `1` and preserves both keys.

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

This example opens 20 connections to the [TCP server](/start/start_tcp_server) and reads the first response from each ready connection.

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

## Properties

### errCode

Initially `0`. Read it immediately after an I/O failure. It can hold a system or Swoole error code. Use `swoole_strerror()` for the description. A successful call may leave an earlier error in place.

### sock

The file descriptor, initially `-1`. A synchronous client can retain the number after closing. Use `isConnected()` for local connection state and [getSocket()](/client?id=getsocket) for a PHP socket object.

### reuse

Whether this `connect()` reused an existing connection. A new connection reports `false`.

### reuseCount

The number of times the connection has been reused. Starts at `0` and becomes `1` on first reuse.

### type

The type and flags passed to the constructor.

### id

The pool identifier passed to the constructor. The property starts as `null` when the third argument is omitted.

### setting

Settings merged by `set()`. Initially `null`.

## Constants

### SWOOLE_KEEP

Allows a synchronous client to reuse an idle connection. In 6.3.3 the local pool is cleared at PHP request shutdown. Do not rely on reuse across requests, even in the same PHP-FPM worker. The pool distinguishes socket type, host, port and nonempty `$id`. Checkout also checks TLS and datagram connection mode compatibility.

* `close()` returns only reusable connections to the pool. Pending input, EOF, `shutdown()` or a TLS upgrade through `enableSSL()` prevent return under the original pool key
* Reuse preserves the original timeouts and framing. Supply `package_length_func` again for a connection using a custom length callback. Use separate IDs for different configurations or session state

This example uses a temporary loopback port. It prints `new 0` and then `reused 1` before forcing the connection to close.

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

Tries to read the requested byte count. Early EOF can give a short read. A timeout can return `false`. Check the actual length.

### Swoole\Client::MSG_DONTWAIT

This flag reaches the underlying receive call. The synchronous read loop in 6.3.3 can still wait for readability until timeout. To check immediately, use [swoole_client_select()](/client?id=swoole_client_select) with a zero timeout.

### Swoole\Client::MSG_PEEK

Previews raw data without consuming it.

### Swoole\Client::MSG_OOB

Socket flag for out-of-band data. In 6.3.3 `recv()` interprets the value `1` as `MSG_WAITALL` for compatibility. This also applies where `MSG_OOB` equals `1`.

### Swoole\Client::SHUT_RDWR

Shuts down reads and writes.

### Swoole\Client::SHUT_RD

Shuts down reads.

### Swoole\Client::SHUT_WR

Shuts down writes.

## Configuration

### Protocol Parsing

Choose one framing mode before `connect()`. The default `package_max_length` is `2 MiB` for the entire packet. If both EOF and length checks are enabled, synchronous `recv()` checks EOF first.

| Mode | Settings |
| --- | --- |
| Delimiter | Enable `open_eof_check` and set `package_eof`. Enabling `open_eof_split` also enables EOF checking |
| Length | Enable `open_length_check`. `package_length_type` uses a `pack()` format. `package_length_offset` and `package_body_offset` locate the length field and the body, with offsets clamped to `0–65535` bytes |
| MQTT | `open_mqtt_protocol` enables MQTT framing. The application still interprets the messages |

This script sends two consecutive packets over a local stream. Each starts with a four-byte unsigned big-endian body length. It prints `hello` and `ok`.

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

With `open_length_check`, a custom callback receives the bytes buffered so far. Return the total length including the header, `0` for more header bytes or `-1` for invalid input. Avoid recursive `recv()` calls. If the callback closes the connection, the outer `recv()` returns `false` with `SWOOLE_ERROR_CLIENT_NO_CONNECTION`.

This example expects a local TCP service to reply with `00000005hello`. The first eight bytes give the decimal body length. The client prints `hello` even if the reply arrives in fragments.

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

### Buffers

`socket_buffer_size` sets the socket buffer size in bytes with a minimum of `1`. When applying a settings array, TCP clients enable `TCP_NODELAY` by default. Set `open_tcp_nodelay` to `false` to skip this step. For asynchronous write watermarks see [bufferFull](/client_async?id=bufferfull).

### SSL-related

For TLS from the start, include `SWOOLE_SSL` in the socket type. For an existing plaintext connection see [enableSSL()](/client?id=enablessl).

| Setting | Description |
| --- | --- |
| `ssl_verify_peer`, `ssl_host_name` | Peer verification checks the certificate and target name. The explicit name takes precedence, followed by the connection target or tunnel destination when using a proxy |
| `ssl_cafile`, `ssl_capath` | Trusted CA file or hashed certificate directory |
| `ssl_cert_file`, `ssl_key_file`, `ssl_passphrase` | Provide the local certificate and key together. Supply a passphrase for an encrypted key |
| `ssl_verify_depth`, `ssl_allow_self_signed` | Limit verification depth and control acceptance of self-signed certificates |
| `ssl_protocols`, `ssl_ciphers`, `ssl_compress` | Configure protocols, ciphers and compression subject to TLS library support |

Use a local echo server requiring mutual TLS. Place the client certificate, private key and issuing CA file for the server certificate in a `ca` directory beside the script. The server certificate must cover `localhost`.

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

Set `socks5_host` and `socks5_port` together. For authentication supply `socks5_username` and `socks5_password`. SOCKS5 takes precedence if both proxy types are configured.

### http_proxy

Set `http_proxy_host` and `http_proxy_port` together. `http_proxy_username` takes precedence over its alias `http_proxy_user`. Use `http_proxy_password` for the password. Apply the following snippet to a TCP client before connecting to the destination, with a local proxy on port `8080`.

```php
$client->set([
    'http_proxy_host' => '127.0.0.1',
    'http_proxy_port' => 8080,
]);
```

### bind

Use `bind_address` to choose a local address. Setting only `bind_port` does not bind. Omit the port or use `0` to let the OS select it. See the [UDP example](/client?id=sendto).

### Scope

These settings also apply to [Async\Client](/client_async). For coroutine-specific timeouts and TLS options see [Coroutine\Client](/coroutine_client/client), [HTTP](/coroutine_client/http_client) and [HTTP/2](/coroutine_client/http2_client).
