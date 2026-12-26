# io_uring

The Linux io_uring interface accepts I/O requests and reports their completion. Swoole can suspend the calling coroutine until a result is ready and run other coroutines in the meantime.

## Build and verify

* `--enable-iouring` enables file I/O support. In 6.3.3 the build checks for `liburing >= 2.8` using `pkg-config`
* `--enable-uring-socket` additionally enables the coroutine socket backend. Combine it with `--enable-iouring` or `--with-liburing-dir`

```shell
pkg-config --modversion liburing
php --ri swoole
```

Look for `io_uring => enabled` and `uring_socket => enabled`. The kernel and container policy must also allow the operations. A successful read alone does not identify the backend.

## Read a file

Save this example as a PHP file. [System::readFile()](/coroutine/system?id=readfile) returns the file contents on success or `false` on failure.

```php
<?php
Swoole\Coroutine\run(function () {
    $contents = Swoole\Coroutine\System::readFile(__FILE__);
    if ($contents === false) {
        throw new RuntimeException('read failed');
    }
    echo strlen($contents), PHP_EOL;
});
```

## Files and sockets

Use the [file engine settings](/file/setting) to configure queue depth and workers. File operations without an io_uring path can still use the [thread pool](/file/engine).

Coroutine clients keep the [Coroutine\Socket](/coroutine_client/socket) PHP API and timeout parameters. `UringSocket` is an internal C++ implementation. The option does not replace the entire event loop of `Server`, `Event` or `Timer`.

See [iouring.cc](https://github.com/swoole/swoole-src/blob/v6.3.3/src/coroutine/iouring.cc) and [uring_socket.cc](https://github.com/swoole/swoole-src/blob/v6.3.3/src/coroutine/uring_socket.cc) for the implementation.
