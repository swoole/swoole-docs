# Coroutine clients

* [TCP/UDP](/coroutine_client/client) · [Socket](/coroutine_client/socket) · [HTTP/WebSocket](/coroutine_client/http_client) · [HTTP/2](/coroutine_client/http2_client) · [FastCGI migration](/coroutine_client/fastcgi) · [SSH2](/ssh2)

In 6.3 use [runtime hooks](/runtime) with `pdo_mysql`, `mysqli`, `pdo_pgsql` or `phpredis`. The legacy coroutine MySQL, PostgreSQL and Redis clients have been removed.

## Timeout Rules

Timeouts are in seconds and may be fractional. Set global defaults before creating clients. Use `set()` for a particular client. Methods such as [recv()](/coroutine_client/client?id=recv) accept a timeout for a single operation.

### Client settings

For [Coroutine\Client](/coroutine_client/client?id=connect), set individual limits with `set()` and omit the third argument to `connect()`. A nonzero third argument replaces read and write timeouts after a successful connection. For [Coroutine\Socket](/coroutine_client/socket?id=connect), the timeout passed to `connect()` applies only during connection.

The following example configures a coroutine HTTP client.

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

## ssl_verify_host

Coroutine clients using OpenSSL can check the certificate chain and the server identity separately. Enable both before establishing a TLS connection.

```php
$client->set([
    'ssl_verify_peer' => true,
    'ssl_verify_host' => true,
    'ssl_host_name' => 'api.example.com',
]);
```

* `ssl_verify_peer` checks the certificate chain. An explicit `ssl_verify_host` of `true` independently checks the name, using `ssl_host_name` first and the connection target as a fallback. If you connect by IP to a service identified by a DNS name, set the service name from the certificate.
* If `ssl_verify_host` is omitted, the name is checked when `ssl_verify_peer` is enabled and a TLS host name is available. An explicit `false` skips the name check. A name mismatch fails the coroutine HTTP request with `errCode` set to `SWOOLE_ERROR_SSL_VERIFY_FAILED`.
