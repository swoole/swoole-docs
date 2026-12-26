# 协程客户端

* [TCP/UDP](/coroutine_client/client) · [Socket](/coroutine_client/socket) · [HTTP/WebSocket](/coroutine_client/http_client) · [HTTP/2](/coroutine_client/http2_client) · [FastCGI 迁移](/coroutine_client/fastcgi) · [SSH2](/ssh2)

`6.3` 中访问数据库请使用 [Runtime Hook](/runtime) 配合 `pdo_mysql`、`mysqli`、`pdo_pgsql` 或 `phpredis`。旧的协程 MySQL、PostgreSQL 和 Redis 客户端已移除。

## 超时规则

超时以秒为单位，支持小数。先设置全局默认值，再创建客户端。需要调整某个客户端时使用 `set()`。支持超时参数的方法（如 [recv()](/coroutine_client/client?id=recv)）可以为本次操作指定超时。

### 客户端配置

对 [Coroutine\Client](/coroutine_client/client?id=connect)，要分别控制连接、读和写超时，请通过 `set()` 指定各项，并省略 `connect()` 的第三个参数。非零的第三个参数会在连接成功后覆盖读写超时。[Coroutine\Socket](/coroutine_client/socket?id=connect) 的 `connect()` 超时只影响本次连接。

以下是协程 HTTP 客户端的配置示例。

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

### 全局默认值

| 配置 | 6.3.3 默认值（秒） | 用途 |
| --- | ---: | --- |
| `socket_dns_timeout` | 60 | 域名解析 |
| `socket_connect_timeout` | 10 | 建立连接 |
| `socket_read_timeout` | 60 | 读取，别名 `socket_recv_timeout` |
| `socket_write_timeout` | 60 | 写入，别名 `socket_send_timeout` |

```php
Swoole\Coroutine::set([
    'socket_connect_timeout' => 1.0,
    'socket_read_timeout' => 0.5,
    'socket_write_timeout' => 2.0,
]);
```

!> 同一次调用中，`socket_timeout` 最后生效，同时覆盖读写超时，与数组顺序无关。读写需要不同超时时请省略它。以上全局选项传入 `0` 或负值时，底层将超时设为 `INT_MAX` 秒。各方法的超时参数另有约定。

PHP 流函数使用 [Runtime Hook](/runtime) 时，还应检查函数的超时参数和 `default_socket_timeout`。

## ssl_verify_host

使用 OpenSSL 的协程客户端可分别校验证书信任链和服务器名称。建议在建立 TLS 连接前同时启用以下两项。

```php
$client->set([
    'ssl_verify_peer' => true,
    'ssl_verify_host' => true,
    'ssl_host_name' => 'api.example.com',
]);
```

* `ssl_verify_peer` 校验证书信任链。`ssl_verify_host` 显式设为 `true` 时独立校验名称，优先使用 `ssl_host_name`，未指定时使用连接目标。通过 IP 连接域名对应的服务时，请填写证书中的服务域名。
* 省略 `ssl_verify_host` 时，启用 `ssl_verify_peer` 且有可用的 TLS 主机名才会校验名称。显式设为 `false` 会跳过名称校验。名称不匹配时协程 HTTP 客户端请求失败，`errCode` 为 `SWOOLE_ERROR_SSL_VERIFY_FAILED`。
