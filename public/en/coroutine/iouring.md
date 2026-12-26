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

At runtime, `liburing` must have the same major version as the build headers and at least the same minor version. For example, a build using `2.13` headers fails to initialize with `2.8` at runtime. Initialization also checks kernel support for `FUTEX_WAIT`, `FUTEX_WAKE` and `FTRUNCATE` when compiled in.

## Read a file

Save this example as `read.php`. With `SWOOLE_HOOK_FILE` enabled, PHP file functions can use io_uring for local files inside a coroutine. The example prints the size of its own source in bytes.

```php
<?php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_FILE]);
Swoole\Coroutine\run(function () {
    $contents = file_get_contents(__FILE__);
    if ($contents === false) {
        throw new RuntimeException('read failed');
    }
    echo strlen($contents), PHP_EOL;
});
```

On Linux, use `strace` to inspect the run. `io_uring_setup` creates the ring. In the default mode, `io_uring_enter` submits requests or waits for completions.

```shell
strace -f -e trace=io_uring_setup,io_uring_register,io_uring_enter php read.php
```

In 6.3.3, [System::readFile()](/coroutine/system?id=readfile) and [System::writeFile()](/coroutine/system?id=writefile) dispatch the entire operation to the asynchronous thread pool. Use the PHP file function above to check the io_uring path for file hooks.

## Files and sockets

Use the [file engine settings](/file/setting) to configure queue depth and workers. File operations without an io_uring path can still use the [thread pool](/file/engine).

Coroutine clients keep the [Coroutine\Socket](/coroutine_client/socket) PHP API and timeout parameters. `UringSocket` is an internal C++ implementation. The option does not replace the entire event loop of `Server`, `Event` or `Timer`.

See [iouring.cc](https://github.com/swoole/swoole-src/blob/v6.3.3/src/coroutine/iouring.cc) and [uring_socket.cc](https://github.com/swoole/swoole-src/blob/v6.3.3/src/coroutine/uring_socket.cc) for the implementation.
