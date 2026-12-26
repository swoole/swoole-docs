# Runtime

!> `v6.3.0` 起，协程运行期间还会禁用 `pcntl_signal()`、`pcntl_sigprocmask()`、`pcntl_alarm()`、`pcntl_waitid()` 和 `pcntl_forkx()`。请使用 [Process::signal()](/process/process?id=signal) 注册信号回调，用 [Timer](/timer) 设置定时任务，用 [Coroutine\System](/coroutine/system) 等待子进程。

Runtime Hook 使部分 PHP 函数在协程遇到 I/O 等待时挂起，让其他协程继续运行。先按需选择 Hook，再启动[协程容器](/coroutine/scheduler)或[服务器](/server/setting?id=hook_flags)。Hook 不会自动为普通 PHP 代码创建协程。

## 函数原型

```php
Swoole\Runtime::enableCoroutine(int $flags = SWOOLE_HOOK_ALL): bool
```

`$flags` 为位掩码。使用 `|` 组合选项，传入 `0` 禁用 Hook。调用成功返回 `true`，失败返回 `false`。在协程中调用被 Hook 的函数。

在创建协程容器之前，可用 `Coroutine::set()` 配置初始值。运行时调用 `Runtime::enableCoroutine()` 会替换现有设置。

```php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_TCP | SWOOLE_HOOK_SLEEP]);
```

## 选项

`flags`支持的选项有：

### SWOOLE_HOOK_ALL

默认组合不包含 `SWOOLE_HOOK_MONGODB`。编译了原生 cURL 支持时选择 `SWOOLE_HOOK_NATIVE_CURL`，否则选择 `SWOOLE_HOOK_CURL`。排除单个标志时使用按位与和取反。

```php
Swoole\Runtime::enableCoroutine(SWOOLE_HOOK_ALL & ~SWOOLE_HOOK_SLEEP);
```

### SWOOLE_HOOK_TCP

这个标志让 PHP 流的 TCP 操作可以在协程中让出执行权。下面两个示例需要 `phpredis` 扩展和监听 `127.0.0.1:6379` 的本地 Redis 实例。在 Redis 中执行 `SET key hello` 后再运行示例。

```php
<?php
use Swoole\Coroutine;

Coroutine::set(['hook_flags' => SWOOLE_HOOK_TCP]);
Coroutine\run(function () {
    for ($i = 0; $i < 2; $i++) {
        Coroutine::create(function () {
            $redis = new Redis();
            $redis->connect('127.0.0.1', 6379, 1.0);
            echo $redis->get('key'), PHP_EOL;
            $redis->close();
        });
    }
});
```

在 [HTTP 服务器](/http_server) 中启用 `enable_coroutine` 后，请求回调已经在协程中运行。每个请求创建自己的 Redis 连接。访问 `http://127.0.0.1:9501/`，响应为 `hello`。

```php
<?php
$http = new Swoole\Http\Server('127.0.0.1', 9501);
$http->set([
    'worker_num' => 1,
    'enable_coroutine' => true,
    'hook_flags' => SWOOLE_HOOK_TCP,
]);
$http->on('request', function ($request, $response) {
    $redis = new Redis();
    $redis->connect('127.0.0.1', 6379, 1.0);
    try {
        $value = $redis->get('key');
        $response->end($value === false ? 'missing' : $value);
    } finally {
        $redis->close();
    }
});
$http->start();
```

### SWOOLE_HOOK_UNIX

`v4.2`开始支持。`Unix Stream Socket`类型的stream，示例：

```php
Co::set(['hook_flags' => SWOOLE_HOOK_UNIX]);

Co\run(function () {
    $socket = stream_socket_server(
        'unix://swoole.sock',
        $errno,
        $errstr,
        STREAM_SERVER_BIND | STREAM_SERVER_LISTEN
    );
    if (!$socket) {
        echo "$errstr ($errno)" . PHP_EOL;
        exit(1);
    }
    while (stream_socket_accept($socket)) {
    }
});
```

### SWOOLE_HOOK_UDP

`v4.2`开始支持。UDP Socket类型的stream，示例：

```php
Co::set(['hook_flags' => SWOOLE_HOOK_UDP]);

Co\run(function () {
    $socket = stream_socket_server(
        'udp://127.0.0.1:6666',
        $errno,
        $errstr,
        STREAM_SERVER_BIND
    );
    if (!$socket) {
        echo "$errstr ($errno)" . PHP_EOL;
        exit(1);
    }
    while (stream_socket_recvfrom($socket, 1, 0)) {
    }
});
```

### SWOOLE_HOOK_UDG

`v4.2`开始支持。Unix Dgram Socket类型的stream，示例：

```php
Co::set(['hook_flags' => SWOOLE_HOOK_UDG]);

Co\run(function () {
    $socket = stream_socket_server(
        'udg://swoole.sock',
        $errno,
        $errstr,
        STREAM_SERVER_BIND
    );
    if (!$socket) {
        echo "$errstr ($errno)" . PHP_EOL;
        exit(1);
    }
    while (stream_socket_recvfrom($socket, 1, 0)) {
    }
});
```

### SWOOLE_HOOK_SSL

`v4.2`开始支持。SSL Socket类型的stream，示例：

本例连接本机 `9443` 端口的 TLS 测试服务。证书应对 `localhost` 有效。将签发证书的 CA 文件保存为同目录的 `ca.pem`。

```php
<?php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_SSL]);
Swoole\Coroutine\run(function () {
    $context = stream_context_create(['ssl' => [
        'cafile' => __DIR__ . '/ca.pem',
        'peer_name' => 'localhost',
    ]]);
    $fp = stream_socket_client('ssl://127.0.0.1:9443', $errno, $errstr, 2,
        STREAM_CLIENT_CONNECT, $context);
    if (!$fp) {
        throw new RuntimeException($errstr, $errno);
    }
    echo "connected\n";
    fclose($fp);
});
```

### SWOOLE_HOOK_TLS

`v4.2`开始支持。`TLS Socket`类型的`stream`，[参考](https://www.php.net/manual/en/context.ssl.php)。

示例：

```php
Co::set(['hook_flags' => SWOOLE_HOOK_TLS]);
```

### SWOOLE_HOOK_SLEEP

`v4.2`开始支持。`sleep`函数的`Hook`，包括了`sleep`、`usleep`、`time_nanosleep`、`time_sleep_until`，由于底层的定时器最小粒度是`1ms`，因此使用`usleep`等高精度睡眠函数时，如果设置为低于`1ms`时，将直接使用`sleep`系统调用。可能会引起非常短暂的睡眠阻塞。示例：

```php
Co::set(['hook_flags' => SWOOLE_HOOK_SLEEP]);

Co\run(function () {
    go(function () {
        sleep(1);
        echo '1' . PHP_EOL;
    });
    go(function () {
        echo '2' . PHP_EOL;
    });
});
```
输出
```
2
1
```

### SWOOLE_HOOK_FILE

使本地文件读写在协程中可以让出执行权，包括 `fopen()`、`fread()`、`fwrite()`、`file_get_contents()` 和 `file_put_contents()`。示例读取当前脚本。

```php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_FILE]);
Swoole\Coroutine\run(function () {
    var_dump(file_get_contents(__FILE__) !== false);
});
```

自动加载和 `include` 也可能触发文件 I/O。需要保留同步文件操作时，在启动协程前排除这个标志。

```php
Swoole\Runtime::enableCoroutine(SWOOLE_HOOK_ALL & ~SWOOLE_HOOK_FILE);
```

如果仅需异步操作个别文件，可以使用 `async.file://` 流包装器和绝对路径。

```php
Swoole\Runtime::enableCoroutine(SWOOLE_HOOK_ALL & ~SWOOLE_HOOK_FILE);
Swoole\Coroutine\run(function () {
    $fp = fopen('async.file://' . __FILE__, 'r');
    if ($fp !== false) {
        echo fread($fp, 5), PHP_EOL;
        fclose($fp);
    }
});
```

#### flock()

`flock()` 由 `SWOOLE_HOOK_STDIO` 控制。只关闭 `SWOOLE_HOOK_FILE` 不会关闭文件锁的协程支持。

```php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_STDIO]);
Swoole\Coroutine\run(function () {
    $fp = tmpfile();
    if ($fp !== false) {
        if (flock($fp, LOCK_EX)) {
            fwrite($fp, "hello\n");
            fflush($fp);
            flock($fp, LOCK_UN);
            echo "written\n";
        }
        fclose($fp);
    }
});
```

同时关闭文件和标准 I/O 的 Hook。

```php
Swoole\Runtime::enableCoroutine(SWOOLE_HOOK_ALL & ~SWOOLE_HOOK_FILE & ~SWOOLE_HOOK_STDIO);
```

### SWOOLE_HOOK_STREAM_FUNCTION

启用 `stream_select()` 的协程支持。返回值是就绪的流数量，超时返回 `0`，出错返回 `false`。

```php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_STREAM_FUNCTION]);
Swoole\Coroutine\run(function () {
    [$reader, $writer] = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, 0);
    fwrite($writer, "hello\n");
    $read = [$reader];
    $write = $except = null;
    if (stream_select($read, $write, $except, 1) === 1) {
        echo fread($read[0], 8192);
    }
    fclose($reader);
    fclose($writer);
});
```

### SWOOLE_HOOK_NET_FUNCTION

`6.3.3` 使用此标志处理 `gethostbyname()`、`gethostbynamel()`、`gethostbyaddr()`、`dns_get_record()`、`checkdnsrr()`、`getmxrr()` 等网络函数。旧示例中的 `SWOOLE_HOOK_BLOCKING_FUNCTION` 在本版本中未定义。执行外部命令请使用 [System::exec()](/coroutine/system?id=exec) 或 [proc_open()](/coroutine/proc_open)。

```php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_NET_FUNCTION]);
Swoole\Coroutine\run(function () {
    echo gethostbyname('localhost'), PHP_EOL;
});
```

### SWOOLE_HOOK_PROC

`v4.4`开始支持。协程化 `proc*` 函数，包括了：`proc_open`、`proc_close`、`proc_get_status`、`proc_terminate`。

示例：

写完后关闭子进程的输入管道，再读取输出至 EOF。预期输出为 `HELLO` 和 `exit 0`。

```php
<?php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_PROC]);
Swoole\Coroutine\run(function () {
    $process = proc_open([PHP_BINARY, '-r', 'echo strtoupper(stream_get_contents(STDIN));'], [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
    ], $pipes);
    if (!is_resource($process)) {
        throw new RuntimeException('proc_open failed');
    }
    fwrite($pipes[0], "hello\n");
    fclose($pipes[0]);
    echo stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    echo 'exit ', proc_close($process), PHP_EOL;
});
```

### SWOOLE_HOOK_CURL

以下示例需要先启动[本地 HTTP 服务器](/start/start_http_server)。

[v4.4LTS](https://github.com/swoole/swoole-src/tree/v4.4.x)后或`v4.5`开始正式支持。

#### 支持的`CURL`函数包括：

* `curl_init`
* `curl_setopt`
* `curl_exec`
* `curl_multi_getcontent`
* `curl_setopt_array`
* `curl_error`
* `curl_getinfo`
* `curl_errno`
* `curl_close`
* `curl_reset`

示例：

```php
Co::set(['hook_flags' => SWOOLE_HOOK_CURL]);

Co\run(function () {
    $ch = curl_init();  
    curl_setopt($ch, CURLOPT_URL, "http://127.0.0.1:9501/");
    curl_setopt($ch, CURLOPT_HEADER, false);  
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, 1);
    $result = curl_exec($ch);  
    curl_close($ch);
    var_dump($result);
});
```

### SWOOLE_HOOK_NATIVE_CURL

启用基于 libcurl 的原生 cURL Hook。编译时需要 PHP cURL 扩展和 `--enable-swoole-curl`。它与 `SWOOLE_HOOK_CURL` 互斥。使用 `SWOOLE_HOOK_ALL` 时，支持原生 Hook 的构建会优先选择它。

先启动[本地 HTTP 服务](/start/start_http_server)，再运行以下脚本。

```php
<?php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_NATIVE_CURL]);
Swoole\Coroutine\run(function () {
    $ch = curl_init('http://127.0.0.1:9501/');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 3,
    ]);
    $body = curl_exec($ch);
    if ($body === false) {
        throw new RuntimeException(curl_error($ch));
    }
    echo $body;
});
```

### SWOOLE_HOOK_SOCKETS

对 `sockets` 扩展的`协程化处理`。

!> `Swoole`版本 >= `v4.6.0` 可用

```php
Co::set(['hook_flags' => SWOOLE_HOOK_SOCKETS]);
```

### SWOOLE_HOOK_STDIO

对 `STDIO` 的`协程化处理`。

!> Swoole版本 >= `v4.6.2` 可用

```php
Co::set(['hook_flags' => SWOOLE_HOOK_STDIO]);
```

示例：

```php
use Swoole\Process;
Co::set(['socket_read_timeout' => -1, 'hook_flags' => SWOOLE_HOOK_STDIO]);
$proc = new Process(function ($p) {
    Co\run(function () use($p) {
        $p->write('start'.PHP_EOL);
        go(function() {
            co::sleep(0.05);
            echo "sleep\n";
        });
        echo fread(STDIN, 1024);
    });
}, true, SOCK_STREAM);
$proc->start();
echo $proc->read();
usleep(100000);
$proc->write('hello world'.PHP_EOL);
echo $proc->read();
echo $proc->read();
Process::wait();
```

### SWOOLE_HOOK_PDO_PGSQL

使用 `--enable-swoole-pgsql` 编译，需要 libpq 和 PHP PDO。通过 `hook_flags` 启用 PostgreSQL 协程支持。`trace_flags` 只影响跟踪日志。

示例从环境变量 `PG_DSN` 读取连接字符串，例如 `pgsql:host=127.0.0.1;port=5432;dbname=test`。用户名和密码可通过 libpq 的连接环境配置提供。

```php
<?php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_PDO_PGSQL]);
Swoole\Coroutine\run(function () {
    $dsn = getenv('PG_DSN');
    if (!$dsn) {
        throw new RuntimeException('Set PG_DSN first');
    }
    $db = new PDO($dsn);
    echo $db->query('SELECT 42')->fetchColumn(), PHP_EOL;
});
```

### SWOOLE_HOOK_PDO_ODBC

启用 ODBC 的协程支持。使用 unixODBC 时以 `--with-swoole-odbc=unixODBC,目录` 编译，另需安装目标数据库的 ODBC 驱动。

将 `ODBC_DSN` 设为完整的 PDO 连接字符串，例如 `odbc:local-test`。以下查询适用于支持 `SELECT 42` 的驱动。

```php
<?php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_PDO_ODBC]);
Swoole\Coroutine\run(function () {
    $dsn = getenv('ODBC_DSN');
    if (!$dsn) {
        throw new RuntimeException('Set ODBC_DSN first');
    }
    $db = new PDO($dsn);
    echo $db->query('SELECT 42')->fetchColumn(), PHP_EOL;
});
```

### SWOOLE_HOOK_PDO_ORACLE

需要编译 Oracle 支持并配置可用的 Oracle 数据库。将 `ORACLE_DSN` 设置为 PDO OCI 数据源，另设 `ORACLE_USER` 和 `ORACLE_PASSWORD`。示例只读取常量，不修改数据。

```php
<?php
if (!defined('SWOOLE_HOOK_PDO_ORACLE')) {
    exit("Oracle support is required\n");
}
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_PDO_ORACLE]);
Swoole\Coroutine\run(function () {
    $dsn = getenv('ORACLE_DSN');
    if (!$dsn) {
        throw new RuntimeException('Set ORACLE_DSN first');
    }
    $db = new PDO($dsn, getenv('ORACLE_USER'), getenv('ORACLE_PASSWORD'));
    echo $db->query('SELECT 42 FROM dual')->fetchColumn(), PHP_EOL;
});
```

### SWOOLE_HOOK_PDO_SQLITE

需要 PHP PDO 和 `--enable-swoole-sqlite`。请使用支持线程安全的 SQLite 库，并在协程中创建连接。下面的示例只使用内存数据库，输出 `42`。

```php
<?php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_PDO_SQLITE]);
Swoole\Coroutine\run(function () {
    $db = new PDO('sqlite::memory:');
    $db->exec('CREATE TABLE numbers (value INTEGER)');
    $db->exec('INSERT INTO numbers VALUES (42)');
    $stmt = $db->query('SELECT value FROM numbers');
    echo $stmt->fetchColumn(), PHP_EOL;
});
```

* 协程中创建的连接使用串行化模式。SQLite 以单线程模式编译时，无法将数据库操作切换到工作线程。请参阅 [SQLite 线程模式](https://www.sqlite.org/threadsafe.html)
* `PDOStatement::getColumnMeta()` 的 `table` 字段取决于编译配置。6.3.3 中即使底层 SQLite 支持列元数据，该字段也可能缺失。使用 `$meta['table'] ?? null` 读取可选字段
* 使用 Swoole SQLite 驱动时，`Pdo\Sqlite` 中注册 PHP 回调的方法（如 `createFunction()`、`createAggregate()` 和 `createCollation()`）会抛出 `Error`

### SWOOLE_HOOK_PDO_FIREBIRD

编译时使用 `--with-swoole-firebird[=DIR]`。仅在构建包含 Firebird 支持时定义此常量。启用后为 PDO Firebird 驱动提供协程支持。

### SWOOLE_HOOK_MONGODB

`SWOOLE_HOOK_ALL` 不包含此标志。使用内置 Library 的 MongoDB 客户端时，在加载 `MongoDB\Client` 之前显式启用。只有当 `Swoole\MongoDB\Client` 可用且同名外部客户端尚未加载时，才能注册 `MongoDB\Client` 别名。已加载的类不会被替换。

## 方法

### setHookFlags()

通过`flags`设置要`Hook`的函数的范围

!> `Swoole`版本 >= `v4.5.0` 可用

```php
Swoole\Runtime::setHookFlags(int $flags): bool
```

### getHookFlags()

获取当前已`Hook`内容的`flags`，可能会与开启`Hook`时传入的`flags`不一致（由于未`Hook`成功的`flags`将会被清除）

!> `Swoole`版本 >= `v4.4.12` 可用

```php
Swoole\Runtime::getHookFlags(): int
```

## 常见的 Hook 列表

| 操作 | 要求 |
| --- | --- |
| Redis、MySQL | `phpredis` 使用流连接，`mysqli` 和 `pdo_mysql` 需要 `mysqlnd`。按连接类型选择 TCP 或 Unix Socket Hook |
| cURL | [原生 cURL](/runtime?id=swoole_hook_native_curl) 或 `SWOOLE_HOOK_CURL`，两者互斥 |
| PostgreSQL、ODBC、Oracle、SQLite、Firebird | 对应的 PDO 支持必须在编译时开启。使用 `defined()` 检查对应的 Hook 常量 |
| FTP、SSH2 | 使用 Swoole 的可选实现，详见[编译选项](/environment)和 [SSH2](/ssh2) |

第三方扩展直接调用阻塞式 C 库时，仅启用 TCP Hook 无法让这些调用自动让出执行权。

## API变更

迁移旧代码时移除第一个布尔参数。将 `enableCoroutine(true, $flags)` 改为 `enableCoroutine($flags)`，将 `enableCoroutine(false)` 改为 `enableCoroutine(0)`。
