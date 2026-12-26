# Asynchronous File Operations

Swoole's [one-click coroutineization](/runtime) can easily transform PHP's file operations from synchronous and blocking to asynchronous execution. Swoole has built-in support for two different types of file asynchronous strategies.

## Thread Pool

* The `Thread Pool` is Swoole's default file asynchronous operation. When a user initiates a file operation, Swoole will directly dispatch this operation to the `Thread Pool`, where a child thread is responsible for completing the file operation. After execution is complete, the coroutine is switched back.
* All PHP file operation functions can be implemented asynchronously through the `Thread Pool`, such as `file_get_contents`, `fopen`, etc.
* No dependencies are required, offering high compatibility and ease of use.

## io_uring

On Linux, `--enable-iouring` allows Swoole to submit file operations through io_uring. For this option, 6.3.3 requires `liburing` version `2.8` or later. Available operations depend on the kernel, build checks and runtime environment. Some operations still use the thread pool.

See the [build options and file example](/coroutine/iouring) and [file engine settings](/file/setting).
