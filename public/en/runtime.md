# Runtime

!> Since `v6.3.0`, the active coroutine runtime also disables `pcntl_signal()`, `pcntl_sigprocmask()`, `pcntl_alarm()`, `pcntl_waitid()` and `pcntl_forkx()`. Use [Process::signal()](/process/process?id=signal) for callbacks, [Timer](/timer) for timers and [Coroutine\System](/coroutine/system) to wait for children.

Runtime hooks let supported PHP functions suspend a coroutine during I/O so other coroutines can run. Select the hooks before starting a [coroutine scheduler](/coroutine/scheduler) or [server](/server/setting?id=hook_flags). Enabling hooks does not create a coroutine for ordinary PHP code.

## Function Prototype

```php
Swoole\Runtime::enableCoroutine(int $flags = SWOOLE_HOOK_ALL): bool
```

`$flags` is a bitmask. Combine options with `|`, or pass `0` to disable hooks. Returns `true` on success or `false` on failure. Call hooked functions inside a coroutine.

Use `Coroutine::set()` before starting the scheduler to set the initial flags. Calling `Runtime::enableCoroutine()` at runtime replaces the current flags.

```php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_TCP | SWOOLE_HOOK_SLEEP]);
```

## Options

The options supported by `flags` are:
### SWOOLE_HOOK_ALL

The default mask excludes `SWOOLE_HOOK_MONGODB`. It selects `SWOOLE_HOOK_NATIVE_CURL` when compiled with native cURL support and `SWOOLE_HOOK_CURL` otherwise. To exclude one flag, clear its bit.

```php
Swoole\Runtime::enableCoroutine(SWOOLE_HOOK_ALL & ~SWOOLE_HOOK_SLEEP);
```

### SWOOLE_HOOK_TCP

This flag allows TCP operations on PHP streams to yield inside coroutines. Both examples require `phpredis` and a local Redis instance listening on `127.0.0.1:6379`. Run `SET key hello` in Redis before testing.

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

With `enable_coroutine` enabled on the [HTTP server](/http_server), each request callback runs in its own coroutine. Here each request opens a separate Redis connection. Visit `http://127.0.0.1:9501/` to receive `hello`.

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

Supported since `v4.2`. Example of stream for `Unix Stream Socket` type:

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

Introduced since `v4.2`. Supports stream type of UDP Socket, for example:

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

Supported since `v4.2`. Stream for Unix Dgram Socket type, example:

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

Support since `v4.2`. Example of stream with SSL Socket type:

This example connects to a local TLS service on port `9443`. Use a certificate valid for `localhost` and save the issuing CA certificate as `ca.pem` beside the script.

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

Support was added in `v4.2`. For streams of TLS Socket type, refer to [this documentation](https://www.php.net/manual/en/context.ssl.php).

Example:

```php
Co::set(['hook_flags' => SWOOLE_HOOK_TLS]);
```
### SWOOLE_HOOK_SLEEP

Supported since `v4.2`. `Hook` for the `sleep` function, including `sleep`, `usleep`, `time_nanosleep`, `time_sleep_until`. Since the minimum granularity of the underlying timer is `1ms`, when using high-precision sleep functions such as `usleep`, if set to less than `1ms`, it will directly use the `sleep` system call. This may cause very brief sleep blocking. Example:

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
// Output
// 2
// 1
```
### SWOOLE_HOOK_FILE

Allows local file operations such as `fopen()`, `fread()`, `fwrite()`, `file_get_contents()` and `file_put_contents()` to yield in a coroutine. This example reads its own source.

```php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_FILE]);
Swoole\Coroutine\run(function () {
    var_dump(file_get_contents(__FILE__) !== false);
});
```

Autoloading and `include` can also trigger file I/O. To keep file operations synchronous, exclude this flag before starting coroutines.

```php
Swoole\Runtime::enableCoroutine(SWOOLE_HOOK_ALL & ~SWOOLE_HOOK_FILE);
```

To use asynchronous I/O only for selected files, use the `async.file://` stream wrapper with an absolute path.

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

`SWOOLE_HOOK_STDIO` controls `flock()`. Locking can still yield when `SWOOLE_HOOK_FILE` is disabled.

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

To disable both file and standard I/O hooks, use the following flags.

```php
Swoole\Runtime::enableCoroutine(SWOOLE_HOOK_ALL & ~SWOOLE_HOOK_FILE & ~SWOOLE_HOOK_STDIO);
```

### SWOOLE_HOOK_STREAM_FUNCTION

Enables coroutine support for `stream_select()`. It returns the number of ready streams, `0` on timeout or `false` on error.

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

In `6.3.3` this flag covers networking functions including `gethostbyname()`, `gethostbynamel()`, `gethostbyaddr()`, `dns_get_record()`, `checkdnsrr()` and `getmxrr()`. The old `SWOOLE_HOOK_BLOCKING_FUNCTION` constant is undefined in this version. Use [System::exec()](/coroutine/system?id=exec) or [proc_open()](/coroutine/proc_open) to run external commands.

```php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_NET_FUNCTION]);
Swoole\Coroutine\run(function () {
    echo gethostbyname('localhost'), PHP_EOL;
});
```

### SWOOLE_HOOK_PROC

Supported since `v4.4`. Coroutine `proc*` functions, including: `proc_open`, `proc_close`, `proc_get_status`, `proc_terminate`.

Example:

Close the input pipe to signal EOF to the child, then read its output to the end. Expect `HELLO` followed by `exit 0`.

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

Start the [local HTTP server](/start/start_http_server) before running this example.

Supported since [v4.4LTS](https://github.com/swoole/swoole-src/tree/v4.4.x) or officially starting from `v4.5`.

* **CURL hooks support the following functions:**

     * curl_init
     * curl_setopt
     * curl_exec
     * curl_multi_getcontent
     * curl_setopt_array
     * curl_error
     * curl_getinfo
     * curl_errno
     * curl_close
     * curl_reset

Example:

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

Enable native cURL hooks backed by libcurl. Requires PHP cURL and `--enable-swoole-curl` at build time. The native and `SWOOLE_HOOK_CURL` hooks are mutually exclusive. With `SWOOLE_HOOK_ALL`, a build with native support prefers the native hooks.

Start the [local HTTP server](/start/start_http_server) before running this script.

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

`Coroutine processing` for the sockets extension.

!> Available in Swoole version >= `v4.6.0`

```php
Co::set(['hook_flags' => SWOOLE_HOOK_SOCKETS]);
```
### SWOOLE_HOOK_STDIO

Coroutine processing for STDIO.

!> Available for Swoole version >= `v4.6.2`

```php
Co::set(['hook_flags' => SWOOLE_HOOK_STDIO]);
```

Example:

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

Build with `--enable-swoole-pgsql`, libpq and PHP PDO. Use `hook_flags` to enable coroutine support for PostgreSQL. `trace_flags` controls tracing.

Set `PG_DSN` to a connection string such as `pgsql:host=127.0.0.1;port=5432;dbname=test`. Supply credentials through the libpq connection environment as needed.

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

Enable coroutine support for ODBC. For unixODBC, build with `--with-swoole-odbc=unixODBC,prefix` and install the ODBC driver for the target database.

Set `ODBC_DSN` to a complete PDO connection string such as `odbc:local-test`. This example requires a driver that supports `SELECT 42`.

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

Build with Oracle support and configure an Oracle database. Set `ORACLE_DSN` to a PDO OCI data source and provide `ORACLE_USER` and `ORACLE_PASSWORD`. This example reads a constant without modifying data.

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

Requires PHP PDO and `--enable-swoole-sqlite`. Use a thread-safe SQLite library and create connections inside a coroutine. This example uses an in-memory database and prints `42`.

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

* Connections opened in coroutines use serialized mode. A single-threaded SQLite build cannot offload database operations to workers. See [SQLite threading modes](https://www.sqlite.org/threadsafe.html)
* The `table` field from `PDOStatement::getColumnMeta()` depends on the build. In 6.3.3 it can be absent even when SQLite supports column metadata. Use `$meta['table'] ?? null` for this optional field
* With the Swoole SQLite driver, `Pdo\Sqlite` methods that register PHP callbacks, such as `createFunction()`, `createAggregate()` and `createCollation()`, throw `Error`

## Methods
### SWOOLE_HOOK_PDO_FIREBIRD

Build with `--with-swoole-firebird[=DIR]`. The constant is defined only in builds with Firebird support. This flag enables coroutine support for the PDO Firebird driver.

### SWOOLE_HOOK_MONGODB

`SWOOLE_HOOK_ALL` excludes this flag. To use the bundled MongoDB client, enable it before loading `MongoDB\Client`. The hook registers the `MongoDB\Client` alias only if `Swoole\MongoDB\Client` is available and the external client class is not loaded. It cannot replace an existing class.

### setHookFlags()

Set the scope of functions to be hooked through `flags`.

!> Available for Swoole version >= `v4.5.0`

```php
Swoole\Runtime::setHookFlags(int $flags): bool
```
### getHookFlags()

Get the current `flags` of the `Hook` content, which may not be consistent with the `flags` passed in when enabling the `Hook` (because the `flags` that were not successfully `Hook`ed will be cleared)

!> Available in Swoole version >= `v4.4.12`

```php
Swoole\Runtime::getHookFlags(): int
```
## Common hook list

| Operation | Requirements |
| --- | --- |
| Redis and MySQL | `phpredis` uses streams. `mysqli` and `pdo_mysql` require `mysqlnd`. Choose TCP or Unix socket hooks according to the connection |
| cURL | [Native cURL](/runtime?id=swoole_hook_native_curl) or `SWOOLE_HOOK_CURL`. The two are mutually exclusive |
| PostgreSQL, ODBC, Oracle, SQLite and Firebird | Enable the corresponding PDO support at build time. Check the hook constant with `defined()` |
| FTP and SSH2 | Use the optional Swoole implementations. See [build options](/environment) and [SSH2](/ssh2) |

A TCP hook alone cannot make a third-party extension yield when it calls a blocking C library directly.

## API Changes

Remove the first boolean argument when migrating older code. Replace `enableCoroutine(true, $flags)` with `enableCoroutine($flags)` and `enableCoroutine(false)` with `enableCoroutine(0)`.
