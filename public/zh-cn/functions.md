# 函数列表

Swoole 除了网络通信相关的函数外，还提供了一些获取系统信息的函数供PHP程序使用。

## swoole_set_process_name()

用于设置进程的名称。修改进程名称后，通过ps命令看到的将不再是`php your_file.php`，而是设定的字符串。

此函数接受一个字符串参数。

此函数与PHP5.5提供的[cli_set_process_title](https://www.php.net/manual/zh/function.cli-set-process-title.php)功能是相同的。但`swoole_set_process_name`可用于PHP5.2之上的任意版本。`swoole_set_process_name`兼容性比`cli_set_process_title`要差，如果存在`cli_set_process_title`函数则优先使用`cli_set_process_title`。

```php
function swoole_set_process_name(string $process_name): bool
```

使用示例：

```php
swoole_set_process_name("swoole server");
```

### 如何为Swoole Server重命名各个进程名称 <!-- {docsify-ignore} -->

* [onStart](/server/events?id=onstart)调用时修改主进程名称
* [onManagerStart](/server/events?id=onmanagerstart)调用时修改管理进程(`manager`)的名称
* [onWorkerStart](/server/events?id=onworkerstart)调用时修改worker进程名称
 
!> 低版本Linux内核和Mac OSX不支持进程重命名  

## swoole_strerror()

将错误码转换成错误信息。

函数原型：

```php
function swoole_strerror(int $errno, int $error_type = SWOOLE_STRERROR_SYSTEM): string
```

错误类型:

* `1`：标准的`Unix Errno`，由系统调用错误产生，如`EAGAIN`、`ETIMEDOUT`等
* `2`：`getaddrinfo`错误码，由`DNS`操作产生
* `9`：`Swoole`底层错误码，使用`swoole_last_error()`得到

使用示例：

```php
var_dump(swoole_strerror(swoole_last_error(), 9));
```

## swoole_version()

获取swoole扩展的版本号，如`1.6.10`

```php
function swoole_version(): string
```

使用示例：

```php
var_dump(SWOOLE_VERSION, swoole_version());
// string(5) "6.3.3"
// string(5) "6.3.3"
```

## swoole_errno()

获取最近一次系统调用的错误码，等同于`C/C++`的`errno`变量。

```php
function swoole_errno(): int
```

错误码的值与操作系统有关。可使用`swoole_strerror`将错误转换为错误信息。

## swoole_get_local_ip()

获取本机启用的网络接口地址，以接口名称为键，过滤回环地址。默认查询 IPv4，使用 `AF_INET6` 查询 IPv6。

```php
function swoole_get_local_ip(int $family = 2): array
```

```php
$ipv4 = swoole_get_local_ip();
$ipv6 = swoole_get_local_ip(AF_INET6);
```

## swoole_clear_dns_cache()

清除swoole内置的DNS缓存，对`swoole_client`和`swoole_async_dns_lookup`有效。

```php
function swoole_clear_dns_cache(): void
```

## swoole_get_local_mac()

获取本机网卡`Mac`地址。

```php
function swoole_get_local_mac(): array
```

* 调用成功返回所有网卡的`Mac`地址

```text
array(4) {
  ["lo"]=>
  string(17) "00:00:00:00:00:00"
  ["eno1"]=>
  string(17) "64:00:6A:65:51:32"
  ["docker0"]=>
  string(17) "02:42:21:9B:12:05"
  ["vboxnet0"]=>
  string(17) "0A:00:27:00:00:00"
}
```

## swoole_cpu_num()

获取本机CPU核数。

```php
function swoole_cpu_num(): int
```

* 调用成功返回CPU核数，例如：

```shell
php -r "echo swoole_cpu_num();"
```

## swoole_last_error()

获取最近一次Swoole底层的错误码。

```php
function swoole_last_error(): int
```

可使用`swoole_strerror(swoole_last_error(), 9)`将错误转换为错误信息, 完整错误信息列表看 [Swoole错误码列表](/other/errno?id=swoole)

## swoole_mime_type_add()

```php
function swoole_mime_type_add(string $suffix, string $mime_type): bool
```

添加文件后缀到 MIME 类型的映射。后缀不区分大小写。添加成功返回 `true`，已存在时返回 `false` 并保留原值。

## swoole_mime_type_set()

```php
function swoole_mime_type_set(string $suffix, string $mime_type): void
```

设置或替换映射，没有返回值。

## swoole_mime_type_delete()

```php
function swoole_mime_type_delete(string $suffix): bool
```

成功删除返回 `true`，后缀不存在时返回 `false`。

## swoole_mime_type_get()

```php
function swoole_mime_type_get(string $filename): string
```

按文件名查询 MIME 类型，无需读取文件。

## swoole_mime_type_exists()

```php
function swoole_mime_type_exists(string $filename): bool
```

检查文件名的后缀是否已注册。

## swoole_mime_type_list()

```php
function swoole_mime_type_list(): array
```

返回已注册的 MIME 类型列表。

```php
if (swoole_mime_type_add('swtest', 'application/x-test')) {
    swoole_mime_type_set('SWTEST', 'application/x-updated');
    echo swoole_mime_type_get('file.SwTest'), PHP_EOL;
    swoole_mime_type_delete('swtest');
}
```

## swoole_substr_json_decode()

零拷贝 JSON 反序列化，除去`$offset`和`$length`以外，其他参数和 [json_decode](https://www.php.net/manual/en/function.json-decode.php) 一致。

?> Swoole 6.3 默认提供 JSON 支持。

```php
function swoole_substr_json_decode(string $str, int $offset, int $length = 0, bool $associative = false, int $depth = 512, int $flags = 0): mixed
```

  * **示例**

```php
$val = json_encode(['hello' => 'swoole']);
$str = pack('N', strlen($val)) . $val . "\r\n";
$l = strlen($str) - 6;
var_dump(json_decode(substr($str, 4, $l), true));
var_dump(swoole_substr_json_decode($str, 4, $l, true));
```

## swoole_substr_unserialize()

零拷贝 PHP 反序列化，除去`$offset`和`$length`以外，其他参数和 [unserialize](https://www.php.net/manual/en/function.unserialize.php) 一致。

!> Swoole 版本 >= `v4.5.6` 可用。使用场景参考[Swoole 4.5.6 支持零拷贝 JSON 或 PHP 反序列化](https://wenda.swoole.com/detail/107587)

```php
function swoole_substr_unserialize(string $str, int $offset, int $length = 0, array $options = []): mixed
```

  * **示例**

```php
$val = serialize('hello');
$str = pack('N', strlen($val)) . $val . "\r\n";
$l = strlen($str) - 6;
var_dump(unserialize(substr($str, 4, $l)));
var_dump(swoole_substr_unserialize($str, 4, $l));
```

## swoole_error_log()

输出错误信息到日志中。`$level`为[日志等级](/consts?id=日志等级)。

!> Swoole 版本 >= `v4.5.8` 可用

```php
function swoole_error_log(int $level, string $msg): void
```

## swoole_clear_error()

清除 socket 的错误或者最后的错误代码上的错误。

!> Swoole 版本 >= `v4.6.0` 可用

```php
function swoole_clear_error(): void
```

## swoole_coroutine_socketpair()

协程版本的 [socket_create_pair](https://www.php.net/manual/en/function.socket-create-pair.php) 。

!> Swoole 版本 >= `v4.6.0` 可用

```php
function swoole_coroutine_socketpair(int $domain, int $type, int $protocol): array|false
```

## swoole_async_set

在主线程、创建事件循环之前设置异步 I/O 相关选项。成功返回 `true`。事件循环已经创建时会抛出异常。

```php
function swoole_async_set(array $settings): bool
```

* `aio_core_worker_num` 与 `aio_worker_num` 控制 [AIO 线程池](/file/setting)的常驻线程数和线程上限。使用此函数时，`thread_num` 或 `min_thread_num` 也能设置前者，`max_thread_num` 设置后者。避免混用新旧名称。
* `dns_cache_refresh_time` 设置 [dnsLookup()](/coroutine/system?id=dnslookup) 的缓存有效期，单位为秒，默认 `60`。`dns_lookup_random` 控制多地址解析时是否随机选取结果。
* `wait_signal` 控制仅剩信号监听器时是否继续等待。`enable_signalfd` 和 `enable_kqueue` 取决于平台支持。
* `enable_coroutine` 控制回调的协程支持，见 [enable_coroutine](/server/setting?id=enable_coroutine)。

## swoole_error_log_ex()

写入指定等级和错误码的日志。

```php
function swoole_error_log_ex(int $level, int $error, string $msg): void
```

!> Swoole 版本 >= `v4.8.1` 可用

## swoole_ignore_error()

忽略指定的错误码的错误日志。

```php
function swoole_ignore_error(int $error): void
```

!> Swoole 版本 >= `v4.8.1` 可用

## swoole_hashcode()

```php
function swoole_hashcode(string $data, int $type = 0): false|int
```

计算字符串的整数散列值。`$type` 为 `0` 时使用 Zend 的散列函数，为 `1` 时使用 One-at-a-time 算法，其他值返回 `false`。

## swoole_name_resolver_add()

```php
function swoole_name_resolver_add(Swoole\NameResolver $ns): bool
```

注册名称解析器，成功返回 `true`，失败返回 `false`。

## swoole_name_resolver_remove()

```php
function swoole_name_resolver_remove(Swoole\NameResolver $ns): bool
```

移除注册时使用的同一个解析器对象。移除成功返回 `true`，未找到时返回 `false`。

## swoole_name_resolver_lookup()

```php
Swoole\NameResolver\Context->__construct(int $family = AF_INET, bool $withPort = false)
```

创建查询上下文，再将它传给查询函数。

```php
function swoole_name_resolver_lookup(string $name, Swoole\NameResolver\Context $ctx): string
```

按指定地址族查询服务名称，返回字符串。`$withPort` 为 `true` 时可包含端口。`$name` 不能为空或包含空字节，否则抛出 `ValueError`。每个并发查询使用独立的 `Context`，同时复用正在查询的对象会抛出 `Error`。

## swoole_tracer_prof_begin()

```php
function swoole_tracer_prof_begin(?array $options = null): bool
```

启动 PHP 时设置 `swoole.profile=1`。成功开始性能分析时返回 `true`，功能未启用或已在分析时返回 `false`。

## swoole_tracer_prof_end()

```php
function swoole_tracer_prof_end(string $output_file): bool
```

结束分析并将结果写入指定文件。成功返回 `true`，没有活动分析或写入失败时返回 `false`。

## swoole_tracer_leak_detect()

```php
function swoole_tracer_leak_detect(int $threshold = 64): void
```

启动 PHP 时设置 `swoole.leak_detection=1`。按分配位置汇总记录，`$threshold` 为报告所需的最小分配次数。未启用检测时调用无效果。
