# Function List

Swoole provides some functions for PHP programs to retrieve system information in addition to functions related to network communication.
## swoole_set_process_name()

Used to set the name of a process. After modifying the process name, what will be seen through the ps command will no longer be `php your_file.php`, but the specified string.

This function takes a string parameter.

This function is the same as the `cli_set_process_title` function provided by PHP 5.5. However, `swoole_set_process_name` can be used on any version above PHP 5.2. The compatibility of `swoole_set_process_name` is lower than that of `cli_set_process_title`, so if the `cli_set_process_title` function exists, it is preferable to use `cli_set_process_title`.

```php
function swoole_set_process_name(string $process_name): bool
```

Example of usage:

```php
swoole_set_process_name("swoole server");
```
### How to rename each process of Swoole Server <!-- {docsify-ignore} -->

* Modify the name of the main process when [onStart](/server/events?id=onstart) is called.
* Modify the name of the manager process when [onManagerStart](/server/events?id=onmanagerstart) is called.
* Modify the name of the worker process when [onWorkerStart](/server/events?id=onworkerstart) is called.

!> Older versions of the Linux kernel and Mac OSX do not support process renaming.
## swoole_strerror()

```php
function swoole_strerror(int $errno, int $error_type = SWOOLE_STRERROR_SYSTEM): string
```

Select `$error_type` according to the source of the error. The default also recognizes codes in Swoole's error range.

| Constant | Value | Error source |
| --- | --- | --- |
| `SWOOLE_STRERROR_SYSTEM` | `0` | System `errno` (default) |
| `SWOOLE_STRERROR_GAI` | `1` | `getaddrinfo()` |
| `SWOOLE_STRERROR_DNS` | `2` | Resolver `h_errno`, or a system error on Windows |
| `SWOOLE_STRERROR_SWOOLE` | `9` | [Swoole error codes](/other/errno?id=swoole) |

```php
<?php
echo swoole_strerror(SWOOLE_ERROR_INVALID_PARAMS, SWOOLE_STRERROR_SWOOLE), PHP_EOL;
// Invalid params
```

## swoole_version()

```php
function swoole_version(): string
```

Returns the loaded extension version, also available as `SWOOLE_VERSION`. In `6.3.3`, `SWOOLE_MAJOR_VERSION` is `6`, `SWOOLE_MINOR_VERSION` is `3`, `SWOOLE_RELEASE_VERSION` is `3` and the suffix `SWOOLE_EXTRA_VERSION` is an empty string.

Use `SWOOLE_VERSION_ID` for numeric comparisons and `version_compare()` to distinguish prereleases. Optional features depend on the build. Check their constants with `defined()`.

```php
<?php
printf("%s (%d)\n", swoole_version(), SWOOLE_VERSION_ID); // 6.3.3 (60303)
foreach (['SWOOLE_USE_HTTP2', 'SWOOLE_HAVE_COMPRESSION', 'SWOOLE_HAVE_ZLIB', 'SWOOLE_HAVE_BROTLI'] as $feature) {
    printf("%s %s\n", $feature, defined($feature) ? 'yes' : 'no');
}
```

## swoole_errno()

Get the error code of the most recent system call, equivalent to the `errno` variable in `C/C++`.

```php
function swoole_errno(): int
```

The value of the error code is system-dependent. You can use `swoole_strerror` to convert the error into an error message.
## swoole_get_local_ip()

Return the addresses of active network interfaces keyed by interface name, excluding loopback addresses. The default is IPv4. Pass `AF_INET6` for IPv6.

```php
function swoole_get_local_ip(int $family = 2): array
```

```php
$ipv4 = swoole_get_local_ip();
$ipv6 = swoole_get_local_ip(AF_INET6);
```

## swoole_clear_dns_cache()

Clears the built-in DNS cache of Swoole, which is effective for `swoole_client` and `swoole_async_dns_lookup`.

```php
function swoole_clear_dns_cache(): void
```
## swoole_get_local_mac()

Get the `Mac` addresses of the local network cards.

```php
function swoole_get_local_mac(): array
```

* Returns the `Mac` addresses of all network cards upon successful call.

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

Obtain the number of CPU cores on the local machine.

```php
function swoole_cpu_num(): int
```

* Returns the number of CPU cores if successful. For example:

```shell
php -r "echo swoole_cpu_num();"
```
## swoole_last_error()

Get the last error code from the Swoole underlying layer.

```php
function swoole_last_error(): int
```

You can use `swoole_strerror(swoole_last_error(), SWOOLE_STRERROR_SWOOLE)` to convert the error code to error information. For a complete list of error information, please refer to the [Swoole error code list](/other/errno?id=swoole).
## swoole_mime_type_add()

```php
function swoole_mime_type_add(string $suffix, string $mime_type): bool
```

Register a MIME type for a case-insensitive suffix. Returns `true` on success. An existing suffix returns `false` and retains its original mapping.

## swoole_mime_type_set()

```php
function swoole_mime_type_set(string $suffix, string $mime_type): void
```

Set or replace a mapping. This function returns no value.

## swoole_mime_type_delete()

```php
function swoole_mime_type_delete(string $suffix): bool
```

Returns `true` on removal or `false` if the suffix is absent.

## swoole_mime_type_get()

Also available as `swoole_get_mime_type()`.

```php
function swoole_mime_type_get(string $filename): string
```

Look up the MIME type by filename without reading the file.

## swoole_mime_type_exists()

```php
function swoole_mime_type_exists(string $filename): bool
```

Check whether the filename’s suffix is registered.

## swoole_mime_type_list()

```php
function swoole_mime_type_list(): array
```

Return the list of registered MIME types.

```php
if (swoole_mime_type_add('swtest', 'application/x-test')) {
    swoole_mime_type_set('SWTEST', 'application/x-updated');
    echo swoole_mime_type_get('file.SwTest'), PHP_EOL;
    swoole_mime_type_delete('swtest');
}
```

## swoole_substr_json_decode()

Zero-copy JSON deserialization, all parameters except `$offset` and `$length` are consistent with [json_decode](https://www.php.net/manual/en/function.json-decode.php).

?> JSON support is included in Swoole 6.3.

```php
function swoole_substr_json_decode(string $str, int $offset, int $length = 0, bool $associative = false, int $depth = 512, int $flags = 0): mixed
```

  * **Example**

```php
$val = json_encode(['hello' => 'swoole']);
$str = pack('N', strlen($val)) . $val . "\r\n";
$l = strlen($str) - 6;
var_dump(json_decode(substr($str, 4, $l), true));
var_dump(swoole_substr_json_decode($str, 4, $l, true));
```
## swoole_substr_unserialize()

Zero-copy PHP unserialization, all parameters are the same as [unserialize](https://www.php.net/manual/en/function.unserialize.php) except for `$offset` and `$length`.

!> Available starting from Swoole version >= `v4.5.6`. For usage scenarios, refer to [Swoole 4.5.6 supports zero-copy JSON or PHP unserialization](https://wenda.swoole.com/detail/107587)

```php
function swoole_substr_unserialize(string $str, int $offset, int $length = 0, array $options = []): mixed
```

  * **示例 (Example)**

```php
$val = serialize('hello');
$str = pack('N', strlen($val)) . $val . "\r\n";
$l = strlen($str) - 6;
var_dump(unserialize(substr($str, 4, $l)));
var_dump(swoole_substr_unserialize($str, 4, $l));
```
## swoole_error_log()

Outputs error information to the log. `$level` is the [log level](/consts?id=log-levels).

!> Available in Swoole version >= `v4.5.8`

```php
function swoole_error_log(int $level, string $msg): void
```
## swoole_clear_error()

Clear the error on the socket or the error code on the last error.

!> Available in Swoole version >= `v4.6.0`

```php
function swoole_clear_error(): void
```
## swoole_coroutine_socketpair()

Coroutine version of [socket_create_pair](https://www.php.net/manual/en/function.socket-create-pair.php).

!> Swoole version >= `v4.6.0` is required

```php
function swoole_coroutine_socketpair(int $domain, int $type, int $protocol): array|false
```
## swoole_async_set

Configure asynchronous I/O on the main thread before creating the event loop. Returns `true` on success. Throws an exception if the loop already exists.

```php
function swoole_async_set(array $settings): bool
```

* `aio_core_worker_num` and `aio_worker_num` set the core and maximum thread counts of the [AIO pool](/file/setting). This function also accepts `thread_num` or `min_thread_num` for the core count and `max_thread_num` for the maximum. Avoid combining the aliases.
* `dns_cache_refresh_time` sets the [dnsLookup()](/coroutine/system?id=dnslookup) cache lifetime in seconds, defaulting to `60`. `dns_lookup_random` enables random selection when a lookup returns multiple addresses.
* `wait_signal` controls whether to keep waiting when only signal listeners remain. `enable_signalfd` and `enable_kqueue` depend on platform support.
* `enable_coroutine` controls coroutine support for callbacks. See [enable_coroutine](/server/setting?id=enable_coroutine).
* `print_backtrace_on_error` defaults to `false`. Enable it to print native stack traces for certain event loop errors. Passing this option throws `Swoole\Exception` if the build has neither Boost.Stacktrace nor `execinfo.h`.
* In `6.3.3`, `use_async_resolver` stores a boolean but the lookup code does not read it. For custom resolution, use [swoole_name_resolver_add()](/functions?id=swoole_name_resolver_add).

## swoole_error_log_ex()

Write logs with specified level and error code.

```php
function swoole_error_log_ex(int $level, int $error, string $msg): void
```

!> Available since Swoole version `v4.8.1`
## swoole_ignore_error()

Ignore error log of specified error code.

```php
function swoole_ignore_error(int $error): void
```

!> Available since Swoole version >= `v4.8.1`

## swoole_hashcode()

```php
function swoole_hashcode(string $data, int $type = 0): false|int
```

Compute an integer hash of a string. `$type` selects the Zend hash function (`0`) or the One-at-a-time algorithm (`1`). Other values return `false`.

## swoole_name_resolver_add()

```php
function swoole_name_resolver_add(Swoole\NameResolver $ns): bool
```

Register a name resolver. Returns `true` on success or `false` on failure.

## swoole_name_resolver_remove()

```php
function swoole_name_resolver_remove(Swoole\NameResolver $ns): bool
```

Pass the same resolver object that was registered. Returns `true` on removal or `false` if the object was not found.

## swoole_name_resolver_lookup()

```php
Swoole\NameResolver\Context->__construct(int $family = AF_INET, bool $withPort = false)
```

Create a lookup context and pass it to the lookup function.

```php
function swoole_name_resolver_lookup(string $name, Swoole\NameResolver\Context $ctx): string
```

Look up a service name for the requested address family and return a string. The result can include a port when `$withPort` is `true`. An empty `$name` or an embedded null byte raises `ValueError`. Use a separate `Context` for each concurrent lookup. Reusing one that is in use raises `Error`.

`$family` accepts only `AF_INET` and `AF_INET6`. Other values throw `ValueError`. The return value of a custom resolver's `lookup()` determines how the lookup proceeds.

| Result | Behavior |
| --- | --- |
| `null` | Try the next resolver, allowing a fallback to system resolution |
| `''` | Stop the lookup and return an empty string |
| `['host' => '127.0.0.1', 'port' => 8080]` | Return the IP by default. With `$withPort`, return `127.0.0.1:8080` for IPv4 or `::1@8080` for IPv6 |
| `Swoole\NameResolver\Cluster` | Select a node within the lookup context |

An address family mismatch yields an empty string. Unsupported return types and invalid IP addresses or ports raise `TypeError` or `ValueError`. Exceptions from the resolver propagate to the caller.

### Swoole\NameResolver

The bundled library provides the abstract base class `Swoole\NameResolver`. Its constructor requires a registry URL and defaults to the prefix `swoole_service_`. The base class accepts `http` and `https`. Invalid URLs raise `InvalidArgumentException`.

| Method | Behavior and defaults |
| --- | --- |
| `withFilter($fn)` | Query only names for which the callback returns exactly `true`. A match with no nodes yields an empty string. A nonmatch yields `null` |
| `withTimeout($seconds)` | Defaults to `3.0` seconds. Must be finite and positive |
| `withCache($ttl, $capacity = 1024, $negativeTtl = 0.1)` | Cache hits for `1.0` second and misses for `0.1` second by default. Lifetimes must be finite and nonnegative. Zero disables that cache. Capacity must be at least `1` |
| `clearCache($name = null)` | Invalidate one name, or omit the argument to clear all entries |

The first three methods return the current instance for chaining. Invalid timeout or cache arguments raise `InvalidArgumentException`. This example supplies a local node without contacting the registry.

```php
<?php
use Swoole\NameResolver;
use Swoole\NameResolver\Cluster;
use Swoole\NameResolver\Context;

$resolver = new class('http://127.0.0.1:8500') extends NameResolver {
    public function join(string $name, string $ip, int $port, array $options = []): bool
    {
        return false;
    }

    public function leave(string $name, string $ip, int $port): bool
    {
        return false;
    }

    public function getCluster(string $name): ?Cluster
    {
        $cluster = new Cluster();
        $cluster->add('127.0.0.1', 8080);
        return $cluster;
    }
};

$resolver->withFilter(fn(string $name) => $name === 'orders')
    ->withTimeout(2.0)
    ->withCache(1.0);
swoole_name_resolver_add($resolver);
try {
    echo swoole_name_resolver_lookup('orders', new Context(AF_INET, true)), PHP_EOL;
    // 127.0.0.1:8080
} finally {
    $resolver->clearCache('orders');
    swoole_name_resolver_remove($resolver);
}
```

### Swoole\NameResolver\Registration

Call `$resolver->register($name, $ip, $port, $options = [], $interval = 5.0)` in a coroutine to register a service and obtain a `Registration`. The heartbeat interval in seconds must be finite and satisfy `0 < $interval <= 86400`, otherwise `InvalidArgumentException` is thrown. Starting a managed registration outside a coroutine raises `LogicException`.

The default `heartbeat()` calls `join()` again. Inspect the registration with `isRunning()`, `getLastHeartbeat()` and `getLastError()`. When the service ends, call `stop()` in a coroutine to stop renewals and deregister the node. Registrations cannot be cloned or serialized.

## swoole_get_vm_status()

!> This function is unavailable on native Windows.

```php
function swoole_get_vm_status(): array
```

Returns `object_num` and `resource_num`, the object and resource counts in the current PHP VM. When comparing samples from a long-running worker, take each sample after request processing finishes.

## swoole_get_objects()

!> This function is unavailable on native Windows.

```php
function swoole_get_objects(): array|false
```

Returns a list of live objects in the current VM. An empty object store can yield `false`. List indexes do not correspond to handles. Release the list after inspection because it holds references to the objects.

## swoole_get_object_by_handle()

!> This function is unavailable on native Windows.

```php
function swoole_get_object_by_handle(int $handle): object|false
```

Looks up an object in the current VM by its `spl_object_id()` handle. Returns `false` for an invalid handle. A handle may be reused after the object is destroyed.

```php
<?php
$item = new stdClass();
$handle = spl_object_id($item);
$objects = swoole_get_objects();
var_dump(in_array($item, $objects, true)); // bool(true)
var_dump(swoole_get_object_by_handle($handle) === $item); // bool(true)
unset($objects, $item);
var_dump(swoole_get_object_by_handle($handle)); // bool(false)
print_r(swoole_get_vm_status());
```

## swoole_tracer_prof_begin()

```php
function swoole_tracer_prof_begin(?array $options = null): bool
```

Start PHP with `swoole.profile=1`. Returns `true` when profiling starts or `false` if profiling is disabled or already active.

## swoole_tracer_prof_end()

```php
function swoole_tracer_prof_end(string $output_file): bool
```

End profiling and write the results to the specified file. Returns `true` on success or `false` if no profile is active or writing fails.

## swoole_tracer_leak_detect()

```php
function swoole_tracer_leak_detect(int $threshold = 64): void
```

Set `swoole.leak_detection=1` when starting PHP. Records are grouped by allocation site. `$threshold` is the minimum allocation count to report. This call has no effect when detection is disabled.
