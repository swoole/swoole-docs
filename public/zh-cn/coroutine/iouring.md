# io_uring

Linux 的 io_uring 接口允许应用提交 I/O 请求，并在操作完成后获取结果。Swoole 可在等待结果时挂起调用协程，让其他协程继续执行。

## 编译与检查

* `--enable-iouring` 启用文件 I/O 支持。6.3.3 使用 `pkg-config` 检查 `liburing >= 2.8`
* `--enable-uring-socket` 额外启用协程套接字后端。该选项需与 `--enable-iouring` 或 `--with-liburing-dir` 配合使用

```shell
pkg-config --modversion liburing
php --ri swoole
```

检查 `io_uring => enabled` 和 `uring_socket => enabled`。编译成功后，内核与容器策略仍需允许相应操作。文件读取成功本身不能证明使用了哪种后端。

运行时加载的 `liburing` 主版本必须与编译时的头文件一致，次版本不能更低。例如使用 `2.13` 头文件编译后，运行时加载 `2.8` 会在初始化时失败。若编译时启用了 `FUTEX_WAIT`、`FUTEX_WAKE` 或 `FTRUNCATE`，初始化时还会检查运行内核是否支持对应操作。

## 读取文件

将以下代码保存为 `read.php`。在协程中启用 `SWOOLE_HOOK_FILE` 后，PHP 文件函数可通过 io_uring 读写本地文件。示例读取当前脚本并输出字节数。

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

在 Linux 上可用 `strace` 检查这次运行。`io_uring_setup` 创建队列，默认模式下 `io_uring_enter` 提交请求或等待完成。

```shell
strace -f -e trace=io_uring_setup,io_uring_register,io_uring_enter php read.php
```

[System::readFile()](/coroutine/system?id=readfile) 和 [System::writeFile()](/coroutine/system?id=writefile) 在 6.3.3 中把整个操作交给异步线程池。要验证文件 Hook 的 io_uring 路径，请使用上面的 PHP 文件函数。

## 文件和套接字

通过 [文件引擎配置](/file/setting) 设置队列深度和工作线程。启用 io_uring 后，未覆盖的文件操作仍可能使用[线程池](/file/engine)。

协程客户端继续使用 [Coroutine\Socket](/coroutine_client/socket) 的 PHP 接口和超时参数。`UringSocket` 是内部 C++ 实现。该选项不会把 `Server`、`Event`、`Timer` 的事件循环整体替换为 io_uring。

实现细节见 [iouring.cc](https://github.com/swoole/swoole-src/blob/v6.3.3/src/coroutine/iouring.cc) 和 [uring_socket.cc](https://github.com/swoole/swoole-src/blob/v6.3.3/src/coroutine/uring_socket.cc)。
