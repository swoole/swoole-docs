# 安装 Swoole

?> 本页适用于 `Swoole 6.3` 和 `PHP 8.2–8.5 CLI`。其他版本请查看[支持计划](/version/supported)。

## 安装准备

在 Linux、macOS 或 FreeBSD 上准备 PHP 开发包、支持 C++14 的编译器、`make`、`autoconf` 和 OpenSSL 开发包。确认 `phpize` 和 `php-config` 对应运行程序的 PHP 版本。

```shell
php -v
phpize --version
php-config --version
```

## 快速安装

选择一种方式安装。若使用 [PECL](https://pecl.php.net/package/swoole)，请先确认所需版本已发布。

### PECL

```shell
pecl install swoole-6.3.3
```

### PIE

```shell
pie install swoole/swoole:6.3.3
```

### 从源码编译

从 [GitHub](https://github.com/swoole/swoole-src/releases/tag/v6.3.3) 下载发布包，或在空目录下执行以下命令。需要可选模块时，在 `./configure` 后追加[编译选项](/environment?id=编译选项)。

```shell
curl -fL https://github.com/swoole/swoole-src/archive/refs/tags/v6.3.3.tar.gz -o swoole.tar.gz
tar -xzf swoole.tar.gz
cd swoole-src-6.3.3
phpize
./configure
make
sudo make install
```

## 启用并验证

运行 `php --ini` 找到 CLI 加载的配置文件。如果安装工具没有自动启用扩展，添加下面一行。

```ini
extension=swoole.so
```

```shell
php --ri swoole
php -r 'echo swoole_version(), PHP_EOL;'
```

应输出 `6.3.3`。如版本不符，检查加载的 `php.ini`、扩展目录和[扩展冲突](/getting_started/extension)。现在可以[运行示例](/)。

## Windows

在 `WSL` 中按 Linux 步骤安装。原生 Windows 版本使用 `IOCP`，可运行[协程 HTTP 服务器](/coroutine/http_server)、协程客户端和定时器。经典异步服务器、`Process` 和 `Table` 不可用。线程模块需要 ZTS。详见[原生 Windows 支持列表](https://github.com/swoole/swoole-src/blob/v6.3.3/docs/windows-native-support.md)。

## Docker官方镜像

- GitHub: [https://github.com/swoole/docker-swoole](https://github.com/swoole/docker-swoole)  
- dockerhub: [https://hub.docker.com/r/phpswoole/swoole](https://hub.docker.com/r/phpswoole/swoole)

## 编译选项

这里是`./configure`编译配置的额外参数，用于开启某些特性

### 通用参数

#### --with-openssl-dir

`6.3` 已内置 SSL/TLS 和 HTTP/2 支持。使用 `--with-openssl-dir=/opt/openssl` 指定自定义安装路径。默认使用系统 OpenSSL 和内置的 HTTP/2 头部压缩库。

#### --with-nghttp2-dir

使用外部 `nghttp2` 库，例如 `--with-nghttp2-dir=/opt/nghttp2`。

#### --with-swoole-ssh2

启用[协程 SSH2](/ssh2)，需要 `libssh2 >= 1.9.0`。Swoole 会注册 `ssh2_*` 函数，与独立的 PHP `ssh2` 扩展冲突。请在运行 Swoole 的 PHP 环境中停用该扩展，保留系统的 `libssh2` 库。

#### --with-swoole-firebird

使用 `--with-swoole-firebird[=DIR]` 构建 [PDO Firebird 协程支持](/runtime?id=swoole_hook_pdo_firebird)。`DIR` 指向 Firebird 安装目录。

#### --enable-swoole-ftp

由 Swoole 提供 `ftp_*` 函数。若 PHP 已加载 `ftp` 扩展，Swoole 将无法加载。先用 `php -m` 检查模块列表。动态加载的 `ftp` 可在对应的 PHP 配置中停用。若 `php -n -m` 仍列出 `ftp`，请选择未静态编入 FTP 的 PHP，或重新编译 PHP 时省略 `--enable-ftp`。

通过 `php --ri swoole` 检查 `FTP support` 和 `FTPS support`。

#### --enable-swoole-curl

启用对[SWOOLE_HOOK_NATIVE_CURL](/runtime?id=swoole_hook_native_curl)的支持，开启这个需要确保`php`和`Swoole`使用相同的`libcurl`的共享库和头文件，否则会出现一些无法预知的问题。

> `v4.6.0`版本可用。如果编译报错`curl/curl.h: No such file or directory`，请查看[安装问题](/question/install?id=libcurl)

#### --enable-cares

启用对 `c-ares` 的支持

> 依赖`c-ares`库，`v4.7.0`版本可用。如果编译报错`ares.h: No such file or directory`，请查看[安装问题](/question/install?id=libcares)

#### --enable-brotli

启用对 `libbrotli` 压缩支持

#### --with-brotli-dir

启用`libbrotli`压缩支持并指定`libbrotli`库的路径, 需跟上路径参数，如: `--with-brotli-dir=/opt/brotli/`

#### --enable-swoole-pgsql

使用 libpq 和 PHP PDO 启用 [PostgreSQL 协程支持](/runtime?id=swoole_hook_pdo_pgsql)。6.3.3 中使用 PDO 连接 PostgreSQL，原 `Coroutine\PostgreSQL` 类已移除。

#### --with-swoole-odbc

使用 unixODBC 时指定安装前缀。还需安装对应数据库的驱动，参见 [ODBC 连接示例](/runtime?id=swoole_hook_pdo_odbc)。

```shell
./configure --with-swoole-odbc=unixODBC,/usr
```

#### --with-swoole-oracle

启用对`pdo_oci`的协程化，该参数启用之后，`oracle`数据库的增删改查都会触发协程操作。

>`v5.1.0`版本后可用

#### --enable-swoole-sqlite

使用 PHP PDO 和 SQLite 开发库启用 [SQLite 协程支持](/runtime?id=swoole_hook_pdo_sqlite)。使用 `PDO::getAvailableDrivers()` 检查 `sqlite` 驱动。`extension_loaded('pdo_sqlite')` 只检查独立的 PHP 扩展。

#### --enable-swoole-thread

启用 [Thread](/thread/thread) 和 `SWOOLE_THREAD` 模式。需要 PHP ZTS。编译选项使多线程可用，创建服务器时仍需显式选择 `SWOOLE_THREAD`，默认模式为 `SWOOLE_BASE`。

同一台机器安装了多个 PHP 时，使用同一套 ZTS 版本的 `phpize`、`php-config` 和 `php`。以下命令在 `swoole-src` 根目录执行，`$PHP_PREFIX` 指向已安装的 PHP ZTS。

```shell
"$PHP_PREFIX/bin/php" -r 'var_dump(PHP_ZTS);'
"$PHP_PREFIX/bin/phpize"
./configure --with-php-config="$PHP_PREFIX/bin/php-config" --enable-swoole-thread
make -j4
"$PHP_PREFIX/bin/php" -d extension="$PWD/modules/swoole.so" --ri swoole
```

`PHP_ZTS` 应为 `true` 或 `1`，扩展信息应显示 `thread => enabled`。若已有配置加载了 Swoole，测试新模块时请避免重复加载。

#### --enable-iouring

在 Linux 上启用 [io_uring](/coroutine/iouring)。6.3.3 的此选项通过 `pkg-config` 检查 `liburing >= 2.8`。部分操作仍由异步线程池处理。

#### --enable-uring-socket

为协程套接字启用 io_uring 后端，需同时启用 `--enable-iouring` 或指定 `--with-liburing-dir`。用 `php --ri swoole` 分别确认 `io_uring` 和 `uring_socket`。

#### --enable-zstd

启用 HTTP 响应的 Zstandard 压缩支持。需要 `libzstd >= 1.4.0`，使用 `php --ri swoole` 检查 `zstd` 版本。

### 特殊参数

!> **如无历史原因不建议启用**

#### --enable-mysqlnd

启用`mysqlnd`支持，启用`Coroutine\MySQL::escapse`方法。启用此参数后，`PHP`必须有`mysqlnd`模块，否则会导致`Swoole`无法运行。

> 依赖`mysqlnd`扩展

#### --enable-sockets

增加对PHP的`sockets`资源的支持。开启此参数，[Swoole\Event::add](/event?id=add)就可以添加`sockets`扩展创建的连接到`Swoole`的[事件循环](/learn?id=什么是eventloop)中。  
`Server`和`Client`的 [getSocket()](/server/methods?id=getsocket)方法也需要依赖此编译参数。

> 依赖`sockets`扩展, `v4.3.2`版本后该参数的作用被削弱了, 因为Swoole内置的[Coroutine\Socket](/coroutine_client/socket)可以完成大部分事情

### Debug参数

!> **生产环境不可以启用**

#### --enable-debug

打开调试模式。使用`gdb`跟踪需要在编译`Swoole`时增加此参数。

#### --enable-debug-log

打开内核DEBUG日志。**（Swoole版本 >= 4.2.0）**

#### --enable-trace-log

打开追踪日志，开启此选项后swoole将打印各类细节的调试日志，仅内核开发时使用

#### --enable-swoole-coro-time

启用对协程运行时间计算，此选项开启后，可以使用Swoole\Coroutine::getExecuteTime()计算协程执行时间，不包括I\O等待时间。

### PHP编译参数

#### --enable-swoole

静态编译 Swoole 扩展到 PHP 中，根据下面的操作，就能出现`--enable-swoole`这个选项。

```shell
cp -r /home/swoole-src /home/php-src/ext
cd /home/php-src
./buildconf --force
./configure --help | grep swoole
```

!> 此选项是在编译 PHP 而不是 Swoole 时使用的

## 常见问题

* [Swoole安装常见问题](/question/install)
