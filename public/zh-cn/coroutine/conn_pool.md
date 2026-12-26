# 连接池

Swoole 从`v4.4.13`版本开始提供了内置协程连接池，本章节会说明如何使用对应的连接池。

## ConnectionPool

连接池接收一个创建连接对象的回调。按需创建连接，也可用 `fill()` 预先填充。`v6.3` 的内置 Library 提供以下方法。

```php
Swoole\ConnectionPool->__construct(callable $constructor, int $size = 64, ?string $proxy = null, ?callable $destructor = null)
Swoole\ConnectionPool->fill(): void
Swoole\ConnectionPool->get(float $timeout = -1): mixed
Swoole\ConnectionPool->withConnection(callable $callback, float $timeout = -1): mixed
Swoole\ConnectionPool->put(mixed $connection): void
Swoole\ConnectionPool->discard(object $connection): void
Swoole\ConnectionPool->close(): void
```

* `$size` 必须为正数。`get()` 成功返回连接，等待超时返回 `false`，池已关闭时抛出 `RuntimeException`
* `withConnection()` 返回回调的结果，并在 `finally` 中归还连接。`$timeout` 只限制等待借出连接的时间，单位为秒。超时、等待被取消或池已关闭时抛出 `RuntimeException`
* 手动调用 `get()` 时先检查 `false`。使用后调用一次 `put($connection)`。连接已损坏时改用 `discard($connection)`。不要重复归还或归还其他池的连接
* `Database\PDOConfig` 和 `Database\MysqliConfig` 的 `withRetryOnLostConnection(true)` 可开启断线重试，默认关闭。启用前确认业务能够承受重复执行

先启动[本地 HTTP 服务](/start/start_http_server)，再运行示例。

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

* `PDOConfig`、`PDOProxy`、`PDOPool`
* `MysqliConfig`、`MysqliProxy`、`MysqliPool`
* `RedisConfig`、`RedisProxy`、`RedisPool`

归还之前先提交或回滚事务。若连接已不可复用，使用 `discard($connection)` 指定要丢弃的连接。池中有多个借出的连接时，`put(null)` 无法准确指明是哪一个。断线重连不能恢复事务。

### PDOPool/MysqliPool/RedisPool :id=pool

用于创建连接池对象，存在两个参数，分别为对应的Config对象和连接池size

```php
Swoole\Database\PDOPool->__construct(Swoole\Database\PDOConfig $config, int $size = 64)

Swoole\Database\MysqliPool->__construct(Swoole\Database\MysqliConfig $config, int $size = 64)

Swoole\Database\RedisPool->__construct(Swoole\Database\RedisConfig $config, int $size = 64)
```

  * **参数** 

    * **`$config`**
      * **功能**：对应的Config对象，具体使用可参考下文的[使用示例](/coroutine/conn_pool?id=使用示例)
      * **默认值**：无
      * **其它值**：【[PDOConfig](https://github.com/swoole/library/blob/master/src/core/Database/PDOConfig.php)、[RedisConfig](https://github.com/swoole/library/blob/master/src/core/Database/RedisConfig.php)、[MysqliConfig](https://github.com/swoole/library/blob/master/src/core/Database/MysqliConfig.php)】
      
    * **`int $size`**
      * **功能**：连接池数量
      * **默认值**：64
      * **其它值**：无

## 使用示例

以下示例分别保存为 PHP 文件运行。每个池最多创建两个连接，单次借用最多等待一秒。示例只执行读取操作。

PDO 和 MySQLi 示例使用本地 MySQL 或 MariaDB 服务。设置 `MYSQL_SOCKET`、`MYSQL_DB`、`MYSQL_USER`，如需密码再设置 `MYSQL_PASSWORD`。两者均输出 `42`。

### PDO

需要 PHP 的 `pdo_mysql` 驱动。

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

需要 PHP 的 `redis` 扩展。将 `REDIS_SOCKET` 设为本地 Redis 的 Unix 套接字路径。示例向无需认证的本地测试实例发送 `PING`。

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

需要启用 mysqlnd 的 `mysqli` 扩展。用 `localhost` 指定本地 Unix 套接字连接。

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
