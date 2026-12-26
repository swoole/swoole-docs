# Coroutine\System

Coroutine encapsulation of system-related APIs. This module is available after the official release of `v4.4.6`. Most APIs are implemented based on an AIO thread pool.

!> For versions before `v4.4.6`, please use `Co` alias or `Swoole\Coroutine` for calls, such as `Co::sleep` or `Swoole\Coroutine::sleep`.  
Starting from `v4.4.6`, it is **recommended** to use `Co\System::sleep` or `Swoole\Coroutine\System::sleep`.  
This change aims to standardize the namespace, but also ensures backward compatibility (meaning the previous syntax before `v4.4.6` is still valid, no need to modify).
## Methods
### statvfs()

Get file system information.

!> Available in Swoole version >= v4.2.5

```php
Swoole\Coroutine\System::statvfs(string $path): array|false
```

  * **Parameters** 

    * **`string $path`**
      * **Description**: Directory where the file system is mounted (e.g., `/`, can be obtained using `df` and `mount -l` commands)
      * **Default**: None
      * **Other values**: None

  * **Usage Example**

    ```php
    Swoole\Coroutine\run(function () {
        var_dump(Swoole\Coroutine\System::statvfs('/'));
    });
    
    // array(11) {
    //   ["bsize"]=>
    //   int(4096)
    //   ["frsize"]=>
    //   int(4096)
    //   ["blocks"]=>
    //   int(61068098)
    //   ["bfree"]=>
    //   int(45753580)
    //   ["bavail"]=>
    //   int(42645728)
    //   ["files"]=>
    //   int(15523840)
    //   ["ffree"]=>
    //   int(14909927)
    //   ["favail"]=>
    //   int(14909927)
    //   ["fsid"]=>
    //   int(1002377915335522995)
    //   ["flag"]=>
    //   int(4096)
    //   ["namemax"]=>
    //   int(255)
    // }
    ```
### fread()

6.3.3 no longer provides `System::fread()`, `System::fwrite()` or `System::fgets()`. Enable [SWOOLE_HOOK_FILE](/runtime?id=swoole_hook_file) and use PHP stream functions for regular files in coroutines. To read the entire file, use [readFile()](/coroutine/system?id=readfile).

```php
<?php
Swoole\Coroutine::set(['hook_flags' => SWOOLE_HOOK_FILE]);
Swoole\Coroutine\run(function () {
    $file = tmpfile();
    if ($file === false) {
        return;
    }
    try {
        fwrite($file, "hello\nworld\n");
        rewind($file);
        echo fread($file, 6);
        echo fgets($file);
    } finally {
        fclose($file);
    }
});
```

### fwrite()

Use `fwrite($file, $data)`. It returns the number of bytes written or `false` on failure. Check for zero progress when retrying partial writes.

### fgets()

Read a line with `fgets($file)`. The string includes the newline if one was read. It returns `false` on error or when no data remains at EOF.

### readFile()

Coroutine way of reading a file.

```php
Swoole\Coroutine\System::readFile(string $filename, int $flag = 0): false|string
```

  * **Parameters**

    * **`string $filename`**
      * **Function**: File name
      * **Default value**: None
      * **Other values**: None

  * **Return Value**

    * Returns the content of the file as a string on success, returns `false` on failure, error information can be obtained using [swoole_last_error](/functions?id=swoole_last_error)
    * The `readFile` method does not have a size limit. The read content will be stored in memory, so reading very large files may consume too much memory.

  * **Usage Example**

```php
Swoole\Coroutine\run(function () {
    $contents = Swoole\Coroutine\System::readFile(__FILE__);
    if ($contents !== false) {
        echo strlen($contents), PHP_EOL;
    }
});
```
### writeFile()

Write to file using coroutines.

```php
Swoole\Coroutine\System::writeFile(string $filename, string $fileContent, int $flags = 0): false|int
```

  * **Parameters** 

    * **`string $filename`**
      * **Description**：File name【must have write permission, will automatically create the file if it does not exist. Returns `false` immediately if failed to open the file】
      * **Default Value**：None
      * **Other Values**：None

    * **`string $fileContent`**
      * **Description**：Content to write to the file【maximum `4M` can be written】
      * **Default Value**：None
      * **Other Values**：None

    * **`int $flags`**
      * **Description**：Options for writing【by default, it clears the current file content. Can use `FILE_APPEND` to append to the end of the file】
      * **Default Value**：`0`
      * **Other Values**：None

  * **Return Value** 

    * Returns the byte count on success. Writing an empty string can return `0`
    * Returns `false` on failure to write

  * **Usage Example**  

```php
Swoole\Coroutine\run(function () {
    $path = tempnam(sys_get_temp_dir(), 'swoole-');
    if ($path === false) {
        throw new RuntimeException('tempnam failed');
    }
    try {
        var_dump(Swoole\Coroutine\System::writeFile($path, "hello\n"));
    } finally {
        unlink($path);
    }
});
```
### sleep()

```php
Swoole\Coroutine\System::sleep(float $seconds): bool
```

Suspend the current coroutine so others can run. The duration is in seconds with a minimum of `0.001`. A smaller value raises a warning and returns `false`. The method returns `true` when the delay completes normally.

When [Coroutine::cancel()](/coroutine/coroutine?id=cancel) interrupts the delay without requesting an exception, `sleep()` returns `false`. With io_uring in 6.3.3, `swoole_last_error()` may retain its previous value. Check `Coroutine::isCanceled()` in the interrupted coroutine.

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\System;

Coroutine\run(function () {
    $cid = Coroutine::getCid();
    Coroutine::create(function () use ($cid) {
        System::sleep(0.01);
        Coroutine::cancel($cid);
    });
    var_dump(System::sleep(2), Coroutine::isCanceled());
});
```

The example prints `bool(false)` and `bool(true)`.

### exec()

Execute a shell command. Automatically performs [coroutine scheduling](/coroutine?id=coroutine-scheduling) at the underlying level.

```php
Swoole\Coroutine\System::exec(string $command, bool $get_error_stream = false): array|false
```

  * **Parameters** 

    * **`string $command`**
      * **Function**: The shell command to be executed
      * **Default Value**: None
      * **Other Values**: None

  * **Return Value**

    * Returns an array containing the process's exit status code, signal, and output content if successful, or `false` if failed.

    ```php
    array(
        'code'   => 0,  // Process exit status code
        'signal' => 0,  // Signal
        'output' => '', // Output content
    );
    ```

  * **Usage Example**  

    ```php
    Swoole\Coroutine\run(function() {
        $ret = Swoole\Coroutine\System::exec("md5sum ".__FILE__);
    });
    ```

  * **Note**

  !>If the execution of the script command takes too long, it will result in a timeout and exit. In this case, you can solve this problem by increasing the [socket_read_timeout](/coroutine_client/init?id=timeout-rules).
### gethostbyname()

Resolve a domain name to an IP address. Simulate implementation based on synchronous thread pools, automatically underlying [coroutine scheduling](/coroutine?id=coroutine-scheduling).

```php
Swoole\Coroutine\System::gethostbyname(string $domain_name, int $type = AF_INET, float $timeout = -1): false|string
```

  * **Parameters** 

    * **`string $domain_name`**
      * **Purpose**: Domain name
      * **Default value**: None
      * **Other values**: None

    * **`int $type`**
      * **Purpose**: Address family [`AF_INET` returns `IPv4` address, using `AF_INET6` returns `IPv6` address]
      * **Default value**: `AF_INET`
      * **Other values**: `AF_INET6`

    * **`float $timeout`**
      * **Purpose**: Timeout value
      * **Unit**: Seconds with minimum precision of milliseconds (`0.001` seconds)
      * **Default value**: `-1`
      * **Other values**: None

  * **Return Value**

    * Returns the IP address corresponding to the domain name on success, `false` on failure. Error message can be retrieved using [swoole_last_error](/functions?id=swoole_last_error).

    ```php
    array(
        'code'   => 0,  // Exit status code
        'signal' => 0,  // Signal
        'output' => '', // Output content
    );
    ```

  * **Extensions**

    * **Timeout Control**

      The `$timeout` parameter can control the coroutine waiting time. If no result is returned within the specified time, the coroutine will immediately return `false` and continue executing downstream. In the underlying implementation, this asynchronous task will be marked as `cancel`, and `gethostbyname` will continue to execute in the `AIO` thread pool.

      You can modify `/etc/resolv.conf` to set the timeout for the underlying `C` functions of `gethostbyname` and `getaddrinfo`. For details, please refer to [Setting DNS Resolution Timeout and Retries](/learn_other?id=setting-dns-resolution-timeout-and-retry)

  * **Usage Example**  

    ```php
    Swoole\Coroutine\run(function () {
        $ip = Swoole\Coroutine\System::gethostbyname("localhost", AF_INET, 0.5);
        echo $ip;
    });
    ```  
### getaddrinfo()

Perform DNS resolution to obtain the `IP` address corresponding to a domain name.

Different from `gethostbyname`, `getaddrinfo` supports more parameter settings and can return multiple `IP` results.

```php
Swoole\Coroutine\System::getaddrinfo(string $domain, int $family = AF_INET, int $socktype = SOCK_STREAM, int $protocol = STREAM_IPPROTO_TCP, ?string $service = null, float $timeout = -1): array|bool
```

  * **Parameters** 

    * **`string $domain`**
      * **Function**: domain name
      * **Default value**: none
      * **Other values**: none

    * **`int $family`**
      * **Function**: domain family [`AF_INET` returns `IPv4` addresses, `AF_INET6` returns `IPv6` addresses]
      * **Default value**: `AF_INET`
      * **Other values**: none
      
      !> Refer to the `man getaddrinfo` document for other parameter settings

    * **`int $socktype`**
      * **Function**: protocol type
      * **Default value**: `SOCK_STREAM`
      * **Other values**: `SOCK_DGRAM`, `SOCK_RAW`

    * **`int $protocol`**
      * **Function**: protocol
      * **Default value**: `STREAM_IPPROTO_TCP`
      * **Other values**: `STREAM_IPPROTO_UDP`, `STREAM_IPPROTO_STCP`, `STREAM_IPPROTO_TIPC`, `0`

    * **`string $service`**
      * **Function**:
      * **Default value**: `null`
      * **Other values**: none

    * **`float $timeout`**
      * **Function**: timeout duration
      * **Value unit**: seconds, with a minimum precision of milliseconds (`0.001` seconds)
      * **Default value**: `-1`
      * **Other values**: none

  * **Return Value**

    * Returns an array of multiple `IP` addresses on success, `false` on failure.

  * **Usage Example**  

    ```php
    Swoole\Coroutine\run(function () {
        $ips = Swoole\Coroutine\System::getaddrinfo("localhost");
        var_dump($ips);
    });
    ```
### dnsLookup()

The global function `swoole_async_dns_lookup_coro()` shares this implementation, including argument order, caching and return values.

Resolve a domain using `AF_INET` or `AF_INET6`. Omitting `$timeout` uses the current DNS timeout, initially `60` seconds.

```php
Swoole\Coroutine\System::dnsLookup(string $domain_name, float $timeout = 60, int $type = AF_INET): string|false
```

  * **Parameters**

    * **`string $domain_name`**
      * **Function**: domain name
      * **Default Value**: none
      * **Other Values**: none

    * **`float $timeout`**
      * **Function**: timeout duration
      * **Unit**: seconds, with minimum precision as milliseconds (`0.001` seconds)
      * **Default Value**: `60`
      * **Other Values**: none

    * **`int $type`**
        * **Unit**: seconds, with minimum precision as milliseconds (`0.001` seconds)
        * **Default Value**: `AF_INET`
        * **Other Values**: `AF_INET6`

    !> The `$type` parameter is available in Swoole version >= `v4.7`.

  * **Return Value**

    * Returns the corresponding IP address upon successful resolution
    * Returns `false` upon failure, and you can retrieve error information using [swoole_last_error](/functions?id=swoole_last_error)

  * **Common Errors**

    * `SWOOLE_ERROR_DNSLOOKUP_RESOLVE_FAILED`: Unable to resolve this domain name, query failed
    * `SWOOLE_ERROR_DNSLOOKUP_RESOLVE_TIMEOUT`: Resolution timed out, the DNS server may be malfunctioning, and unable to return results within the specified time

  * **Usage Example**  

    ```php
    Swoole\Coroutine\run(function () {
        $ip = Swoole\Coroutine\System::dnsLookup("www.baidu.com");
        echo $ip;
    });
    ```  
### wait()

?> Swoole >= `v4.5.0`

```php
Swoole\Coroutine\System::wait(float $timeout = -1): array|false
```

Wait for any child process to exit in a coroutine on the main thread. Other coroutines can run while it waits. The timeout is in seconds and defaults to `-1` for no deadline. Success returns an array with `pid`, `code` (exit status) and `signal` (terminating signal). A timeout or failure returns `false`.

Start child processes before entering the coroutine context. Each child's exit status can be collected only once. A timeout leaves the child running, so arrange to reap it later.

!> In ZTS builds of 6.3.3, use `wait()`, `waitPid()` and `waitSignal()` only on the main thread. In a child thread these methods return `true` immediately and set `SWOOLE_ERROR_OPERATION_NOT_SUPPORT`. This result differs from the declared return type.

### waitPid()

?> Swoole >= `v4.5.0`

```php
Swoole\Coroutine\System::waitPid(int $pid, float $timeout = -1): array|false
```

`$pid` is required. Pass a child PID to wait for that process, or `-1` for the equivalent of [wait()](/coroutine/system?id=wait). Values outside the signed 32-bit range raise a warning and return `false`. Timeout and return semantics match `wait()`.

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\System;
use Swoole\Process;

$child = new Process(static function () {
    usleep(50000);
    exit(3);
}, false, 0);
$pid = $child->start();
if ($pid === false) {
    throw new RuntimeException('start failed');
}

Coroutine\run(function () use ($pid) {
    $status = System::waitPid($pid);
    if ($status === false) {
        throw new RuntimeException('wait failed');
    }
    var_dump($status['pid'] === $pid, $status['code']);
});
```

The example prints `bool(true)` and `int(3)`.

!> On Linux builds of 6.3.3 with [io_uring](/coroutine/iouring), `Coroutine::cancel()` can return `false` even when it interrupts `wait()` or `waitPid()`. The interrupted call returns `false` and `swoole_last_error()` may report the system error `ECANCELED`. Check `Coroutine::isCanceled()` in the waiting coroutine and arrange to reap the child later.

### waitSignal()

Wait for one of the specified signals in a coroutine on the main thread.

```php
Swoole\Coroutine\System::waitSignal(int|array $signals, float $timeout = -1): int|false
```

* `$signals` accepts one signal number or a non-empty array. An empty array raises `ValueError`. Do not register an asynchronous listener for the same signal
* `$timeout` is in seconds. The default `-1` waits indefinitely
* Returns the received signal number, or `false` on timeout or failure. Use `swoole_last_error()` to inspect the error

The example uses PCNTL signal constants. The deferred callback signals the current process after the listener has been installed.

```php
<?php
use Swoole\Coroutine\System;

Swoole\Coroutine\run(function () {
    Swoole\Event::defer(fn () => Swoole\Process::kill(getmypid(), SIGUSR2));
    $signal = System::waitSignal([SIGUSR1, SIGUSR2], 1.0);
    var_dump($signal === SIGUSR2);
});
```

### waitEvent()

Coroutine version of signal listener, which will block the current coroutine until the signal is triggered. Wait for IO events, can replace related functions in `swoole_event`.

!> Swoole version >= `v4.5` is required.

```php
Swoole\Coroutine\System::waitEvent(mixed $socket, int $events = SWOOLE_EVENT_READ, float $timeout = -1): int|false
```

* **Parameters**

    * **`mixed $socket`**
      * **Description**: File descriptor (any type that can be converted to a fd, such as Socket object, resource, etc.)
      * **Default**: None
      * **Other values**: None

    * **`int $events`**
      * **Description**: Event type
      * **Default**: `SWOOLE_EVENT_READ`
      * **Other values**: `SWOOLE_EVENT_WRITE` or `SWOOLE_EVENT_READ | SWOOLE_EVENT_WRITE`

    * **`float $timeout`**
      * **Description**: Timeout, negative value means never timeout
      * **Value unit**: Seconds, minimum precision is milliseconds (`0.001` seconds)
      * **Default**: `-1`
      * **Other values**: None

* **Return Value**

  * Returns the sum of triggered event types (may be multiple bits), related to the value passed in parameter `$events`
  * Returns `false` on failure, error information can be obtained using [swoole_last_error](https://www.swoole.co.uk/docs/pages/functions?id=swoole_last_error)

* **Example**

> Synchronous blocking code can be turned into coroutine non-blocking code using this API.

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\System;

Coroutine\run(function () {
    [$reader, $writer] = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, 0);
    fwrite($writer, "ready\n");
    $events = System::waitEvent($reader, SWOOLE_EVENT_READ, 1.0);
    if ($events !== false && ($events & SWOOLE_EVENT_READ)) {
        echo fread($reader, 8192);
    }
    fclose($reader);
    fclose($writer);
});
```
