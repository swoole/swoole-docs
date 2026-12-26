# Connection Pool

Swoole has provided a built-in coroutine connection pool since version `v4.4.13`. This section will explain how to use the corresponding connection pool.
## ConnectionPool

Pass a factory that returns a connection object. The pool creates connections on demand or eagerly with `fill()`. The embedded library in `v6.3` provides these methods.

```php
Swoole\ConnectionPool->__construct(callable $constructor, int $size = 64, ?string $proxy = null, ?callable $destructor = null)
Swoole\ConnectionPool->fill(): void
Swoole\ConnectionPool->get(float $timeout = -1): mixed
Swoole\ConnectionPool->withConnection(callable $callback, float $timeout = -1): mixed
Swoole\ConnectionPool->put(mixed $connection): void
Swoole\ConnectionPool->discard(object $connection): void
Swoole\ConnectionPool->close(): void
```

* `$size` must be positive. `get()` returns a connection on success or `false` on timeout. A closed pool throws `RuntimeException`
* `withConnection()` returns the callback result and returns the connection in `finally`. `$timeout` in seconds applies to checkout only. A timeout, cancellation or closed pool raises `RuntimeException`
* When calling `get()` manually, check for `false`. Use `put($connection)` once, or `discard($connection)` for a broken connection. Avoid duplicate returns and connections from a different pool
* `Database\PDOConfig` and `Database\MysqliConfig` offer `withRetryOnLostConnection(true)`. Retries default to off. Check whether an operation can safely run twice before opting in

Start the [local HTTP server](/start/start_http_server) before running this example.

```php
<?php
Swoole\Coroutine\run(function () {
    $pool = new Swoole\ConnectionPool(
        fn() => new Swoole\Coroutine\Http\Client('127.0.0.1', 9501),
        2
    );
    try {
        echo $pool->withConnection(function ($client) {
            if (!$client->get('/')) {
                throw new RuntimeException('GET failed');
            }
            return $client->body;
        }, 1.0);
    } finally {
        $pool->close();
    }
});
```

## Database

* `PDOConfig`, `PDOProxy`, `PDOPool`
* `MysqliConfig`, `MysqliProxy`, `MysqliPool`
* `RedisConfig`, `RedisProxy`, `RedisPool`

Commit or roll back before returning a connection. Call `discard($connection)` for a broken connection. With multiple outstanding loans `put(null)` can be ambiguous. Reconnecting cannot restore a transaction.

### PDOPool/MysqliPool/RedisPool :id=pool

Used to create connection pool objects, there are two parameters, corresponding to the Config object and the size of the connection pool.

```php
Swoole\Database\PDOPool->__construct(Swoole\Database\PDOConfig $config, int $size = 64)

Swoole\Database\MysqliPool->__construct(Swoole\Database\MysqliConfig $config, int $size = 64)

Swoole\Database\RedisPool->__construct(Swoole\Database\RedisConfig $config, int $size = 64)
```

  * **Parameters** 

    * **`$config`**
      * **Description**：Corresponding Config object, specific usage can be referred to the [example below](/coroutine/conn_pool?id=usage-example)
      * **Default value**：None
      * **Other values**：【[PDOConfig](https://github.com/swoole/library/blob/master/src/core/Database/PDOConfig.php)、[RedisConfig](https://github.com/swoole/library/blob/master/src/core/Database/RedisConfig.php)、[MysqliConfig](https://github.com/swoole/library/blob/master/src/core/Database/MysqliConfig.php)】
      
    * **`int $size`**
      * **Description**：Size of the connection pool
      * **Default value**：64
      * **Other values**：None
## Usage Example

Run each example as a separate PHP file. Each pool holds up to two connections and waits up to one second for a checkout. The examples issue read-only queries.

The PDO and MySQLi examples use a local MySQL or MariaDB server. Set `MYSQL_SOCKET`, `MYSQL_DB` and `MYSQL_USER`, plus `MYSQL_PASSWORD` if required. Both examples print `42`.

### PDO

Requires the PHP `pdo_mysql` driver.

```php
<?php
use Swoole\Coroutine;
use Swoole\Database\PDOConfig;
use Swoole\Database\PDOPool;

Coroutine::set(['hook_flags' => SWOOLE_HOOK_ALL]);
Coroutine\run(function () {
    $config = (new PDOConfig())
        ->withHost('localhost')
        ->withUnixSocket(getenv('MYSQL_SOCKET'))
        ->withDbname(getenv('MYSQL_DB'))
        ->withUsername(getenv('MYSQL_USER'))
        ->withPassword((string) getenv('MYSQL_PASSWORD'));
    $pool = new PDOPool($config, 2);
    try {
        $value = $pool->withConnection(function ($db) {
            return $db->query('SELECT 42')->fetchColumn();
        }, 1.0);
        echo $value, PHP_EOL;
    } finally {
        $pool->close();
    }
});
```

### Redis

Requires the PHP `redis` extension. Set `REDIS_SOCKET` to the Unix socket path of a local Redis test instance. The example sends `PING` to an instance that requires no authentication.

```php
<?php
use Swoole\Coroutine;
use Swoole\Database\RedisConfig;
use Swoole\Database\RedisPool;

Coroutine::set(['hook_flags' => SWOOLE_HOOK_ALL]);
Coroutine\run(function () {
    $config = (new RedisConfig())
        ->withHost(getenv('REDIS_SOCKET'))
        ->withPort(0)
        ->withTimeout(1.0);
    $pool = new RedisPool($config, 2);
    try {
        $reply = $pool->withConnection(fn ($redis) => $redis->ping(), 1.0);
        var_dump($reply);
    } finally {
        $pool->close();
    }
});
```

### Mysqli

Requires `mysqli` built with mysqlnd. Use `localhost` for a local Unix socket connection.

```php
<?php
use Swoole\Coroutine;
use Swoole\Database\MysqliConfig;
use Swoole\Database\MysqliPool;

Coroutine::set(['hook_flags' => SWOOLE_HOOK_ALL]);
Coroutine\run(function () {
    $config = (new MysqliConfig())
        ->withHost('localhost')
        ->withUnixSocket(getenv('MYSQL_SOCKET'))
        ->withDbname(getenv('MYSQL_DB'))
        ->withUsername(getenv('MYSQL_USER'))
        ->withPassword((string) getenv('MYSQL_PASSWORD'));
    $pool = new MysqliPool($config, 2);
    try {
        $value = $pool->withConnection(function ($db) {
            return $db->query('SELECT 42')->fetch_row()[0];
        }, 1.0);
        echo $value, PHP_EOL;
    } finally {
        $pool->close();
    }
});
```
