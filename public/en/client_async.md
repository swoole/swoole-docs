# Swoole\Async\Client

Available since `v6.0`, `Async\Client` provides event-driven TCP, UDP and Unix domain sockets. It extends [Client](/client) and inherits methods such as `set()`, `send()` and `sendfile()`. Register a `receive` callback for incoming data.

## Complete Example

Start the [TCP server](/start/start_tcp_server) first. The example reads one newline-terminated response and closes the connection. The `connect()` timeout limits connection setup. A separate timer limits the wait for a response.

```php
<?php
use Swoole\Async\Client;
use Swoole\Event;
use Swoole\Timer;

$client = new Client(SWOOLE_SOCK_TCP);
$client->set(['open_eof_split' => true, 'package_eof' => "\n"]);
$timer = null;
$client->on('connect', function (Client $client) use (&$timer) {
    $timer = Timer::after(2000, function () use ($client, &$timer) {
        $timer = null;
        echo "response timeout\n";
        $client->close();
    });
    $request = "hello world\n";
    if ($client->send($request) !== strlen($request)) {
        $client->close();
    }
});
$client->on('receive', function (Client $client, string $data) {
    echo $data;
    $client->close();
});
$client->on('error', function (Client $client) {
    echo "Connection failed: {$client->errCode}\n";
});
$client->on('close', function (Client $client) use (&$timer) {
    if ($timer !== null) {
        Timer::clear($timer);
        $timer = null;
    }
    echo "closed\n";
});
if (!$client->connect('127.0.0.1', 9501, 1.0)) {
    echo "connect() returned false\n";
}
Event::wait();
```

## Methods

### __construct()

```php
Swoole\Async\Client->__construct(int $type)
```

Pass just the socket type, such as `SWOOLE_SOCK_TCP` or `SWOOLE_SOCK_UDP`. An invalid type throws `TypeError`. Use `SWOOLE_SOCK_TCP | SWOOLE_SSL` for TLS from the start.

### on()

```php
Swoole\Async\Client->on(string $host, callable $callback): bool
```

The parameter named `$host` takes the event name. Use the full name. Matching is case-insensitive. Registering the same event again replaces the previous callback. Returns `true` on success. An unknown name raises a warning and returns `false`.

| Socket | Required before `connect()` | Optional events |
| --- | --- | --- |
| Stream (TCP, TCP6, Unix stream) | `connect`, `receive`, `error`, `close` | `bufferFull`, `bufferEmpty` |
| Datagram (UDP, UDP6, Unix datagram) | `receive` | `connect`, `error`, `close` |

!> After registering some callbacks, leaving out a required event causes a fatal error at `connect()`. Also register `connect` for UDP replies through the event loop. The client installs its read watcher in that branch.

### connect()

```php
Swoole\Async\Client->connect(string $host, int $port = 0, float $timeout = 0.5, int $sock_flag = 0): bool
```

For streams, `true` means the connection attempt has started. Send from the `connect` callback once connected. The timeout is in seconds and defaults to `0.5`. Check for an immediate `false` and register `error` for connection errors. Some paths can invoke `error` before the call returns, so avoid running cleanup twice.

Plain UDP has no handshake. Its `connect` callback can run before the method returns. Pass `1` as the fourth argument to associate a peer. Run this example with the [UDP server](/start/start_udp_server) to print `Server: ping`.

```php
<?php
use Swoole\Async\Client;
use Swoole\Event;
use Swoole\Timer;

$client = new Client(SWOOLE_SOCK_UDP);
$client->on('connect', function (Client $client) {
    if ($client->send('ping') === false) {
        $client->close();
    }
});
$client->on('receive', function (Client $client, string $data) {
    echo $data, PHP_EOL;
    $client->close();
});
$timer = Timer::after(2000, function () use ($client) {
    if ($client->isConnected()) {
        echo "response timeout\n";
        $client->close();
    }
});
$client->on('close', function (Client $client) use ($timer) {
    if (Timer::exists($timer)) {
        Timer::clear($timer);
    }
});
if (!$client->connect('127.0.0.1', 9502, 1.0, 1)) {
    Timer::clear($timer);
    echo "connect() returned false\n";
}
Event::wait();
```

### close()

```php
Swoole\Async\Client->close(bool $force = false): bool
```

Closes a connection or cancels a pending connection attempt. Returns `true` on success. With no connection it raises a warning and returns `false`. The signature retains `$force` for compatibility. Asynchronous connections do not enter the synchronous client pool. Release resets `sock` to `-1`.

### isConnected()

```php
Swoole\Async\Client->isConnected(): bool
```

Returns local connection state. A `true` result for UDP does not confirm that the peer is online.

### sleep()

```php
Swoole\Async\Client->sleep(): bool
```

Suspends read notifications while retaining pending write events. Returns `true` on success or `false` on failure. Also available as `pause()`.

### pause()

```php
Swoole\Async\Client->pause(): bool
```

Equivalent to `sleep()`. Resume reads from a timer or another callback.

### wakeup()

```php
Swoole\Async\Client->wakeup(): bool
```

Restores read notifications. Returns `true` on success or `false` on failure. Also available as `resume()`.

### resume()

```php
Swoole\Async\Client->resume(): bool
```

Equivalent to `wakeup()`. Replace the TCP example's `connect` callback with this snippet, keeping its other callbacks. The client sends while reads are paused and resumes reading after 50 milliseconds.

```php
$client->on('connect', function (Swoole\Async\Client $client) use (&$timer) {
    $timer = Swoole\Timer::after(2000, function () use ($client, &$timer) {
        $timer = null;
        $client->close();
    });
    if (!$client->pause() || $client->send("hello world\n") === false) {
        $client->close();
        return;
    }
    Swoole\Timer::after(50, function () use ($client) {
        if ($client->isConnected() && !$client->resume()) {
            $client->close();
        }
    });
});
```

### enableSSL()

```php
Swoole\Async\Client->enableSSL(?callable $onSslReady = null): bool
```

Starts a TLS handshake on an established plaintext TCP connection. The server must switch to TLS too. A `true` result means the handshake was initiated. Send encrypted data from `$onSslReady`, which runs after the handshake in place of a second `connect` event.

Although the signature marks the argument optional, the asynchronous client requires a callable. Omitting it throws `Swoole\Exception` with `SWOOLE_ERROR_INVALID_PARAMS`. Supplying a callback before connecting raises a warning and returns `false`. See [Client::enableSSL()](/client?id=enablessl) for synchronous use.

## Callback Events

### connect

Receives the client object. For streams this runs after connection setup, including proxy negotiation or TLS enabled at construction.

### error

Receives the client object. Read `$client->errCode` on connection failure. The client releases the connection automatically. Calling `close()` again inside this callback returns `false`.

### receive

Receives the client object and a data string. Raw TCP reads can deliver part of a message or several messages together. Enable [framing](/client?id=protocol-parsing) for packet callbacks. An empty UDP datagram can deliver an empty string.

### close

Receives the client object. Use it to clean up resources such as timers. The socket is released after the callback returns.

### bufferFull

For streams, this callback receives the client when queued bytes reach `buffer_high_watermark` after a send. With the event registered, an omitted or zero threshold defaults to `80%` of the socket buffer size. You can also register it after connecting. Pause producing data here.

### bufferEmpty

After `bufferFull`, this callback receives the client when the queue falls to or below `buffer_low_watermark`. The low watermark defaults to `0`. Register both events, set the low watermark below the high one and resume sending in `bufferEmpty`.

Replace the TCP example's `connect` callback with the following snippet. Use a server that initially delays reading, then drains the connection until EOF. The example attempts at most 256 writes of 16 KiB each. It stops at the high watermark, prints `drained` at the low watermark and ends the demonstration. Systems that buffer all the data may never reach the high watermark.

```php
$client->set([
    'socket_buffer_size' => 262144,
    'buffer_high_watermark' => 131072,
    'buffer_low_watermark' => 32768,
]);
$paused = false;
$client->on('bufferFull', function (Swoole\Async\Client $client) use (&$paused) {
    $paused = true;
    echo "paused\n";
});
$client->on('bufferEmpty', function (Swoole\Async\Client $client) {
    echo "drained\n";
    $client->close();
});
$client->on('connect', function (Swoole\Async\Client $client) use (&$paused, &$timer) {
    $timer = Swoole\Timer::after(3000, function () use ($client, &$timer) {
        $timer = null;
        $client->close();
    });
    $chunk = str_repeat('A', 16384);
    for ($i = 0; $i < 256 && !$paused; $i++) {
        if ($client->send($chunk) !== strlen($chunk)) {
            break;
        }
    }
    if (!$paused) {
        $client->close();
    }
});
```
