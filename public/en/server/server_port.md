# Swoole\Server\Port

Get a listener from [Server::listen()](/server/methods?id=listen) or `$server->ports`. Its constructor is private. The primary port is normally `$server->ports[0]`. See [multiple listeners](/server/port) for complete examples.

## Properties

### $host

```php
Swoole\Server\Port->host
```

The listening address or Unix domain socket path.

### $port

```php
Swoole\Server\Port->port
```

The bound port number. Read it here after requesting port `0`.

### $type

```php
Swoole\Server\Port->type
```

The base socket type, such as `SWOOLE_SOCK_TCP`, `SWOOLE_SOCK_TCP6`, `SWOOLE_SOCK_UDP`, `SWOOLE_SOCK_UDP6`, `SWOOLE_SOCK_UNIX_STREAM` or `SWOOLE_SOCK_UNIX_DGRAM`. Check `$ssl` separately for TLS.

### $sock

```php
Swoole\Server\Port->sock
```

The listening file descriptor. It cannot be used as a client connection ID.

### $ssl

```php
Swoole\Server\Port->ssl
```

A boolean indicating whether SSL/TLS is enabled on this port.

### $setting

```php
Swoole\Server\Port->setting
```

Stores merged settings. An unconfigured additional listener can have `null` here. The array stores supplied values, which can be clamped when applied.

### $connections

```php
Swoole\Server\Port->connections
```

A `Swoole\Connection\Iterator` for this port's connections only. See [connection traversal](/server/port?id=connection-traversal-under-multiple-ports).

## Methods

### set()

```php
Swoole\Server\Port->set(array $settings): bool
```

Configure the listener before [start()](/server/methods?id=start). Returns `true` on success. Successive calls merge settings and replace matching keys. Invalid framing or certificate settings can throw `Swoole\Exception`.

| Option | Behavior in 6.3.3 |
| --- | --- |
| `backlog`, `heartbeat_idle_time` | Clamped to `0–65535`. The former is a queue length and the latter is in seconds |
| `max_idle_time` | Seconds, with a minimum of `0.001` when specified |
| `buffer_high_watermark`, `buffer_low_watermark` | High and low send buffer watermarks in bytes |
| `socket_buffer_size` | A nonpositive value maps to `INT_MAX` |

Since `v6.3.1`, a call after startup throws `Swoole\Exception` (`SWOOLE_ERROR_INVALID_PARAMS`) and leaves existing settings intact. In thread mode a worker can register a thread-local `package_length_func`. That branch returns `false` without changing the shared port settings. See [Server settings](/server/setting) for more options.

### on()

```php
Swoole\Server\Port->on(string $event_name, callable $callback): bool
```

Event names are case-insensitive. Re-registering an event replaces its callback. Returns `true` on success. An unknown event or registration after startup in process mode raises a warning and returns `false`.

### getCallback()

```php
Swoole\Server\Port->getCallback(string $event_name): \Closure|null
```

Looks up the handler registered on this listener. It can return `null` even when dispatch falls back to the primary port. Unknown events also return `null`. Although the signature declares `Closure|null`, 6.3.3 returns the original callable, which can be a string for a function name.

### getSocket()

```php
Swoole\Server\Port->getSocket(): \Socket|false
```

Requires PHP's `sockets` extension and a build with `--enable-sockets`. Returns a PHP `\Socket` for the listener or `false` on failure.

This example checks the port, callbacks and settings before startup. All four checks print `bool(true)`.

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 0, SWOOLE_BASE);
$port = $server->listen('127.0.0.1', 0, SWOOLE_SOCK_TCP);
if ($port === false) {
    throw new RuntimeException('listen failed');
}
$echo = function (Server $server, int $fd, int $reactorId, string $data) {
    $server->send($fd, $data);
};
$server->on('receive', $echo);
var_dump($port->getCallback('receive') === null);
$port->on('receive', $echo);
var_dump($port->getCallback('Receive') === $echo);
$port->set(['backlog' => 128]);
$port->set(['open_tcp_nodelay' => true]);
var_dump($port->setting['backlog'] === 128);
$socket = $port->getSocket();
var_dump($socket !== false && socket_getsockname($socket, $host, $number)
    && $number === $port->port);
```
