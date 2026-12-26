# Install Swoole

?> This page covers Swoole 6.3 with PHP 8.2–8.5 CLI. See the [support policy](/version/supported) for older versions.

## Installation preparation

On Linux, macOS or FreeBSD, install PHP development files, a C++14 compiler, `make`, `autoconf` and OpenSSL development files. Check that `phpize` and `php-config` match the PHP binary that will run your application.

```shell
php -v
phpize --version
php-config --version
```

## Quick installation

Choose one installation method. Check [PECL](https://pecl.php.net/package/swoole) for availability before requesting a specific release.

### PECL

```shell
pecl install swoole-6.3.3
```

### PIE

```shell
pie install swoole/swoole:6.3.3
```

### Build from source

Download the [release archive](https://github.com/swoole/swoole-src/releases/tag/v6.3.3) or run these commands in an empty directory. Add any [build options](/environment?id=compilation-options) to `./configure`.

```shell
curl -fL https://github.com/swoole/swoole-src/archive/refs/tags/v6.3.3.tar.gz -o swoole.tar.gz
tar -xzf swoole.tar.gz
cd swoole-src-6.3.3
phpize
./configure
make
sudo make install
```

## Enable and verify

Run `php --ini` to locate the CLI configuration. Add the following line if the installer did not enable the extension.

```ini
extension=swoole.so
```

```shell
php --ri swoole
php -r 'echo swoole_version(), PHP_EOL;'
```

The second command should print `6.3.3`. If it does not, check the loaded `php.ini`, extension directory and [extension conflicts](/getting_started/extension). You can now [run an example](/).

## Windows

Follow the Linux instructions in WSL. Native Windows builds use IOCP and support the [coroutine HTTP server](/coroutine/http_server), coroutine clients and timers. Classic asynchronous servers, `Process` and `Table` are unavailable. Threads require ZTS. See the [native Windows support matrix](https://github.com/swoole/swoole-src/blob/v6.3.3/docs/windows-native-support.md).

## Official Docker Image

- GitHub: [https://github.com/swoole/docker-swoole](https://github.com/swoole/docker-swoole)
- Docker Hub: [https://hub.docker.com/r/phpswoole/swoole](https://hub.docker.com/r/phpswoole/swoole)
## Compilation options

Here are the additional parameters for `./configure` compilation configuration, used to enable certain features.
### General Parameters
#### --with-openssl-dir

Swoole 6.3 builds SSL/TLS and HTTP/2 support by default. Use `--with-openssl-dir=/opt/openssl` for a custom installation. The defaults use system OpenSSL and the bundled HTTP/2 header compression library.

#### --with-nghttp2-dir

Use an external nghttp2 installation, for example `--with-nghttp2-dir=/opt/nghttp2`.

#### --with-swoole-ssh2

Enable [coroutine SSH2](/ssh2) with `libssh2 >= 1.9.0`. Swoole registers the `ssh2_*` functions and conflicts with the standalone PHP `ssh2` extension. Disable that extension in the PHP environment running Swoole and keep the system `libssh2` library.

#### --with-swoole-firebird

Use `--with-swoole-firebird[=DIR]` to build [PDO Firebird coroutine support](/runtime?id=swoole_hook_pdo_firebird). `DIR` points to the Firebird installation.

#### --enable-swoole-ftp

Swoole provides the `ftp_*` functions. Swoole cannot load if the PHP `ftp` extension is already loaded. Check `php -m` first. Disable a shared `ftp` extension in the corresponding PHP configuration. If `php -n -m` still lists `ftp`, use a PHP binary without built-in FTP or rebuild PHP without `--enable-ftp`.

Check `FTP support` and `FTPS support` with `php --ri swoole`.

#### --enable-swoole-curl

Enable support for [SWOOLE_HOOK_NATIVE_CURL](/runtime?id=swoole_hook_native_curl)

> Available in `v4.6.0`. If you encounter the error `curl/curl.h: No such file or directory` during compilation, please refer to the [installation troubleshooting](/question/install?id=libcurl) section.
#### --enable-cares

Enable support for `c-ares`.

> Depends on the `c-ares` library, version `v4.7.0` is available. If you encounter the error `ares.h: No such file or directory` during compilation, please refer to the [installation problem](/question/install?id=libcares).
#### --enable-brotli

Enable compression support for `libbrotli`
#### --with-brotli-dir

Enable `libbrotli` compression support and specify the path of the `libbrotli` library. You should follow it with the path parameter, for example: `--with-brotli-dir=/opt/brotli/`
#### --enable-swoole-pgsql

Enable [PostgreSQL coroutine support](/runtime?id=swoole_hook_pdo_pgsql) with libpq and PHP PDO. Use PDO for PostgreSQL in 6.3.3. The former `Coroutine\PostgreSQL` class has been removed.

#### --with-swoole-odbc

For unixODBC, specify its installation prefix. Install the driver for your database as well. See the [ODBC connection example](/runtime?id=swoole_hook_pdo_odbc).

```shell
./configure --with-swoole-odbc=unixODBC,/usr
```

#### --with-swoole-oracle

Enable coroutine support for `pdo_oci`. After enabling this parameter, all operations such as insert, delete, update, and select on the `oracle` database will trigger coroutine operations.

> Available since version `v5.1.0`
#### --enable-swoole-sqlite

Enable [SQLite coroutine support](/runtime?id=swoole_hook_pdo_sqlite) with PHP PDO and the SQLite development library. Look for `sqlite` in `PDO::getAvailableDrivers()`. `extension_loaded('pdo_sqlite')` checks only the separate PHP extension.

### Special Parameters

!> **Not recommended to enable unless for historical reasons**
#### --enable-swoole-thread

Enable [Thread](/thread/thread) and the `SWOOLE_THREAD` server mode. Requires PHP ZTS. Select `SWOOLE_THREAD` explicitly in the server constructor. The default mode remains `SWOOLE_BASE`.

When multiple PHP builds are installed, use `phpize`, `php-config` and `php` from the same ZTS installation. Run these commands in the `swoole-src` root with `$PHP_PREFIX` set to that installation.

```shell
"$PHP_PREFIX/bin/php" -r 'var_dump(PHP_ZTS);'
"$PHP_PREFIX/bin/phpize"
./configure --with-php-config="$PHP_PREFIX/bin/php-config" --enable-swoole-thread
make -j4
"$PHP_PREFIX/bin/php" -d extension="$PWD/modules/swoole.so" --ri swoole
```

Expect `PHP_ZTS` to be `true` or `1` and look for `thread => enabled`. Avoid loading Swoole twice if an existing configuration already enables it.

#### --enable-iouring

Enable [io_uring](/coroutine/iouring) on Linux. In 6.3.3 this option uses `pkg-config` to check for `liburing >= 2.8`. Some operations still use the asynchronous thread pool.

#### --enable-uring-socket

Enable the io_uring backend for coroutine sockets. Also pass `--enable-iouring` or specify `--with-liburing-dir`. Check both `io_uring` and `uring_socket` with `php --ri swoole`.

#### --enable-zstd

Enable Zstandard compression for HTTP responses. Requires `libzstd >= 1.4.0`. Check the `zstd` version with `php --ri swoole`.

#### --enable-mysqlnd

Enables `mysqlnd` support and `Coroutine\MySQL::escape` method. After enabling this option, PHP must have the `mysqlnd` module, otherwise Swoole will not be able to run.

> Depends on the `mysqlnd` extension
#### --enable-sockets

Adds support for the `sockets` resource in PHP. Enabling this parameter allows [Swoole\Event::add](/event?id=add) to add connections created by the `sockets` extension to the [event loop](/learn?id=what-is-eventloop) of Swoole.
The [getSocket()](/server/methods?id=getsocket) methods of `Server` and `Client` also depend on this compilation parameter.

> Depending on the `sockets` extension, the role of this parameter has been reduced after version `v4.3.2`, as most tasks can be completed using the built-in [Coroutine\Socket](/coroutine_client/socket) in Swoole.
### Debug Parameters

!> **Do not enable in production environment**
#### --enable-debug

Enable debug mode. Use `gdb` to trace when compiling `Swoole`.
#### --enable-debug-log

Enable the kernel DEBUG log. **(Swoole version >= 4.2.0)**
#### --enable-trace-log

Enable trace logging. After enabling this option, Swoole will print various detailed debug logs. Only used for internal kernel development.
#### --enable-swoole-coro-time

Enable calculation of coroutine running time. After enabling this option, you can use Swoole\Coroutine::getExecuteTime() to calculate the execution time of coroutines, excluding I/O wait time.
### PHP Compilation Parameters
#### --enable-swoole

To statically compile the Swoole extension into PHP, follow the instructions below to enable the `--enable-swoole` option.

```shell
cp -r /home/swoole-src /home/php-src/ext
cd /home/php-src
./buildconf --force
./configure --help | grep swoole
```

!> This option is used when compiling PHP, not Swoole.
## Common Questions

* [Common Issues with Installing Swoole](/question/install)
