# Coroutine clients

* [TCP/UDP](/coroutine_client/client) · [Socket](/coroutine_client/socket) · [HTTP/WebSocket](/coroutine_client/http_client) · [HTTP/2](/coroutine_client/http2_client) · [FastCGI migration](/coroutine_client/fastcgi) · [SSH2](/ssh2)

In 6.3 use [runtime hooks](/runtime) with `pdo_mysql`, `mysqli`, `pdo_pgsql` or `phpredis`. The legacy coroutine MySQL, PostgreSQL and Redis clients have been removed.

## Timeout Rules

Timeouts are in seconds and may be fractional. Set global defaults before creating clients. Use `set()` for a particular client. Methods such as [recv()](/coroutine_client/client?id=recv) accept a timeout for a single operation.

### Client settings

```php
Swoole\Coroutine\run(function () {
    $client = new Swoole\Coroutine\Http\Client('127.0.0.1', 9501);
    $client->set([
        'connect_timeout' => 1.0,
        'write_timeout' => 2.0,
        'read_timeout' => 0.5,
    ]);
});
```

### Global defaults

| Option | 6.3.3 default (seconds) | Purpose |
| --- | ---: | --- |
| `socket_dns_timeout` | 60 | DNS resolution |
| `socket_connect_timeout` | 10 | Connecting |
| `socket_read_timeout` | 60 | Reading, also called `socket_recv_timeout` |
| `socket_write_timeout` | 60 | Writing, also called `socket_send_timeout` |

```php
Swoole\Coroutine::set([
    'socket_connect_timeout' => 1.0,
    'socket_read_timeout' => 0.5,
    'socket_write_timeout' => 2.0,
]);
```

!> Within one call, `socket_timeout` overrides both read and write timeouts regardless of array order. Omit it when the two timeouts differ. For these global settings, zero or negative values map to `INT_MAX` seconds. Individual methods have their own timeout conventions.

When using [runtime hooks](/runtime) with PHP streams, also check the function's timeout argument and `default_socket_timeout`.
