# Coroutine\System

系统相关`API`的协程封装。此模块在`v4.4.6`正式版本后可用。大部分`API`基于`AIO`线程池实现。

!> `v4.4.6`以前的版本, 请使用`Co`短名或`Swoole\Coroutine`调用, 如: `Co::sleep` 或 `Swoole\Coroutine::sleep`  
`v4.4.6`及以后版本官方**推荐使用**`Co\System::sleep`或`Swoole\Coroutine\System::sleep`  
此修改旨在规范命名空间, 但同时也保证向下兼容 (也就是说`v4.4.6`版本以前的写法也是可以的, 无需修改)

## 方法

### statvfs()

获取文件系统信息。

!> Swoole版本 >= v4.2.5 可用

```php
Swoole\Coroutine\System::statvfs(string $path): array|false
```

  * **参数** 

    * **`string $path`**
      * **功能**：文件系统挂载的目录【如`/`，可以使用df和`mount -l`命令获取】
      * **默认值**：无
      * **其它值**：无

  * **使用示例**

    ```php
    Swoole\Coroutine\run(function () {
        var_dump(Swoole\Coroutine\System::statvfs('/'));
    });
    ```
  * **输出示例**
    
    ```text
    array(11) {
      ["bsize"]=>
      int(4096)
      ["frsize"]=>
      int(4096)
      ["blocks"]=>
      int(61068098)
      ["bfree"]=>
      int(45753580)
      ["bavail"]=>
      int(42645728)
      ["files"]=>
      int(15523840)
      ["ffree"]=>
      int(14909927)
      ["favail"]=>
      int(14909927)
      ["fsid"]=>
      int(1002377915335522995)
      ["flag"]=>
      int(4096)
      ["namemax"]=>
      int(255)
    }
    ```

### fread()

6.3.3 不再提供 `System::fread()`、`System::fwrite()` 或 `System::fgets()`。在协程中操作普通文件流时，开启 [SWOOLE_HOOK_FILE](/runtime?id=swoole_hook_file)，使用 PHP 的文件函数。读取整个文件可用 [readFile()](/coroutine/system?id=readfile)。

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

使用 `fwrite($file, $data)`。返回实际写入的字节数，失败返回 `false`。处理部分写入时也要检查 `0`，避免循环无法结束。

### fgets()

使用 `fgets($file)` 逐行读取。返回的字符串包含读到的换行符，到达文件末尾且无数据或发生错误时返回 `false`。

### readFile()

协程方式读取文件。

```php
Swoole\Coroutine\System::readFile(string $filename, int $flag = 0): false|string
```

  * **参数** 

    * **`string $filename`**
      * **功能**：文件名
      * **默认值**：无
      * **其它值**：无
    * **`int $flag`**
      * **功能**：是否使用文件锁，目前仅支持`LOCK_EX`选项，请注意底层在读取文件时会设置为共享锁，其他协程仍然可以读取文件，但无法写入文件
      * **默认值**：`0`，表示不使用文件锁

  * **返回值** 

    * 读取成功返回字符串内容，读取失败返回`false`，可使用[swoole_last_error](/functions?id=swoole_last_error)获取错误信息
    * `readFile`方法没有尺寸限制，读取的内容会存放在内存中，因此读取超大文件时可能会占用过多内存

  * **使用示例**  

```php
Swoole\Coroutine\run(function () {
    $contents = Swoole\Coroutine\System::readFile(__FILE__);
    if ($contents !== false) {
        echo strlen($contents), PHP_EOL;
    }
});
```

### writeFile()

协程方式写入文件。

```php
Swoole\Coroutine\System::writeFile(string $filename, string $fileContent, int $flags = 0): false|int
```

  * **参数** 

    * **`string $filename`**
      * **功能**：文件名【必须有可写权限，文件不存在会自动创建。打开文件失败会立即返回`false`】
      * **默认值**：无
      * **其它值**：无

    * **`string $fileContent`**
      * **功能**：写入到文件的内容【最大可写入`4M`】
      * **默认值**：无
      * **其它值**：无

    * **`int $flags`**
      * **功能**：写入的选项【默认会清空当前文件内容，可以使用`FILE_APPEND`表示追加到文件末尾】
      * **默认值**：`0`
      * **其它值**：`LOCK_EX`写入时会对文件加独占锁，防止其他协程读写此文件。多个选项可使用按位或`|`连接，如`FILE_APPEND | LOCK_EX`

  * **返回值** 

    * 成功返回写入的字节数，写入空字符串时可能返回 `0`
    * 写入失败返回`false`

  * **使用示例**  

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

进入等待状态。

相当于`PHP`的`sleep`函数，不同的是`Coroutine::sleep`是[协程调度](/coroutine?id=协程调度)器实现的，底层会`yield`当前协程，让出时间片，并添加一个异步定时器，当超时时间到达时重新`resume`当前协程，恢复运行。

使用`sleep`接口可以方便地实现超时等待功能。

```php
Swoole\Coroutine\System::sleep(float $seconds): bool
```

  * **参数** 

    * **`float $seconds`**
      * **功能**：睡眠的时间【必须大于`0`，最大不得超过一天时间（`86400`秒）】
      * **值单位**：秒，最小精度为毫秒（`0.001`秒）
      * **默认值**：无
      * **其它值**：无

  * **使用示例**  

    ```php
    $server = new Swoole\Http\Server("127.0.0.1", 9502);

    $server->on('Request', function($request, $response) {
        //等待200ms后向浏览器发送响应
        Swoole\Coroutine\System::sleep(0.2);
        $response->end("<h1>Hello Swoole!</h1>");
    });

    $server->start();
    ```

### exec()

执行一条shell指令。底层自动进行[协程调度](/coroutine?id=协程调度)。

```php
Swoole\Coroutine\System::exec(string $command, bool $get_error_stream = false): array|false
```

  * **参数** 

    * **`string $command`**
      * **功能**：要执行的`shell`指令
      * **默认值**：无
      * **其它值**：无

  * **返回值**

    * 执行失败返回`false`，执行成功返回数组，包含了进程退出的状态码、信号、输出内容。

    ```php
    array(
        'code'   => 0,  // 进程退出的状态码
        'signal' => 0,  // 信号
        'output' => '', // 输出内容
    );
    ```

  * **使用示例**  

    ```php
    Swoole\Coroutine\run(function() {
        $ret = Swoole\Coroutine\System::exec("md5sum ".__FILE__);
    });
    ```

  * **注意**

  !>如果执行脚本命令时间过长，会引发超时退出，在这种情况下可以通过加大[socket_read_timeout](/coroutine_client/init?id=超时规则)解决这个问题。

### gethostbyname()

将域名解析为IP。基于同步的线程池模拟实现，底层自动进行[协程调度](/coroutine?id=协程调度)。

```php
Swoole\Coroutine\System::gethostbyname(string $domain_name, int $type = AF_INET, float $timeout = -1): false|string
```

  * **参数** 

    * **`string $domain_name`**
      * **功能**：域名
      * **默认值**：无
      * **其它值**：无

    * **`int $type`**
      * **功能**：域族【`AF_INET`表示返回`IPv4`地址，使用`AF_INET6`时返回`IPv6`地址】
      * **默认值**：`AF_INET`
      * **其它值**：`AF_INET6`

    * **`float $timeout`**
      * **功能**：超时时间
      * **值单位**：秒，最小精度为毫秒（`0.001`秒）
      * **默认值**：`-1`
      * **其它值**：无

  * **返回值**

    * 成功返回域名对应的`IP`地址，失败返回`false`，可使用[swoole_last_error](/functions?id=swoole_last_error)获取错误信息

    ```php
    array(
        'code'   => 0,  // 进程退出的状态码
        'signal' => 0,  // 信号
        'output' => '', // 输出内容
    );
    ```

  * **扩展**

    * **超时控制**

      `$timeout`参数可以控制协程等待的超时时间，在规定的时间内未返回结果，协程会立即返回`false`并继续向下执行。底层实现中会将该异步任务标记为`cancel`，`gethostbyname`还是会在`AIO`线程池中继续执行。
      
      可修改`/etc/resolv.conf`设置`gethostbyname`和`getaddrinfo`底层`C`函数的超时时间。具体请参考 [设置 DNS 解析超时和重试](/learn_other?id=设置dns解析超时和重试)

  * **使用示例**  

    ```php
    Swoole\Coroutine\run(function () {
        $ip = Swoole\Coroutine\System::gethostbyname("localhost", AF_INET, 0.5);
        echo $ip;
    });
    ```

### getaddrinfo()

进行DNS解析，查询域名对应的`IP`地址。

与`gethostbyname`不同，`getaddrinfo`支持更多参数设置，而且会返回多个`IP`结果。

```php
Swoole\Coroutine\System::getaddrinfo(string $domain, int $family = AF_INET, int $socktype = SOCK_STREAM, int $protocol = STREAM_IPPROTO_TCP, ?string $service = null, float $timeout = -1): array|bool
```

  * **参数** 

    * **`string $domain`**
      * **功能**：域名
      * **默认值**：无
      * **其它值**：无

    * **`int $family`**
      * **功能**：域族【`AF_INET`表示返回`IPv4`地址，使用`AF_INET6`时返回`IPv6`地址】
      * **默认值**：`AF_INET`
      * **其它值**：无
      
      !> 其他参数设置请参考`man getaddrinfo`文档

    * **`int $socktype`**
      * **功能**：协议类型
      * **默认值**：`SOCK_STREAM`
      * **其它值**：`SOCK_DGRAM`、`SOCK_RAW`

    * **`int $protocol`**
      * **功能**：协议
      * **默认值**：`STREAM_IPPROTO_TCP`
      * **其它值**：`STREAM_IPPROTO_UDP`、`STREAM_IPPROTO_STCP`、`STREAM_IPPROTO_TIPC`、`0`

    * **`string $service`**
      * **功能**：
      * **默认值**：`null`
      * **其它值**：无

    * **`float $timeout`**
      * **功能**：超时时间
      * **值单位**：秒，最小精度为毫秒（`0.001`秒）
      * **默认值**：`-1`
      * **其它值**：无

  * **返回值**

    * 成功返回多个`IP`地址组成的数组，失败返回`false`

  * **使用示例**  

    ```php
    Swoole\Coroutine\run(function () {
        $ips = Swoole\Coroutine\System::getaddrinfo("localhost");
        var_dump($ips);
    });
    ```

### dnsLookup()

全局函数 `swoole_async_dns_lookup_coro()` 使用相同的实现，参数顺序、缓存及返回值相同。

解析域名，`$type` 支持 `AF_INET` 和 `AF_INET6`。省略 `$timeout` 时使用当前 DNS 超时设置，初始值为 `60` 秒。

```php
Swoole\Coroutine\System::dnsLookup(string $domain_name, float $timeout = 60, int $type = AF_INET): string|false
```

  * **参数** 

    * **`string $domain_name`**
      * **功能**：域名
      * **默认值**：无
      * **其它值**：无

    * **`float $timeout`**
      * **功能**：超时时间
      * **值单位**：秒，最小精度为毫秒（`0.001`秒）
      * **默认值**：`60`
      * **其它值**：无

    * **`int $type`**
        * **值单位**：秒，最小精度为毫秒（`0.001`秒）
        * **默认值**：`AF_INET`
        * **其它值**：`AF_INET6`

    !> `$type`参数在 Swoole 版本 >= `v4.7` 可用。

  * **返回值**

    * 解析成功返回对应的IP地址
    * 失败返回`false`，可以使用[swoole_last_error](/functions?id=swoole_last_error)获取错误信息

  * **常见错误**

    * `SWOOLE_ERROR_DNSLOOKUP_RESOLVE_FAILED`：此域名无法解析，查询失败
    * `SWOOLE_ERROR_DNSLOOKUP_RESOLVE_TIMEOUT`：解析超时，DNS服务器可能存在故障，无法在规定的时间内返回结果

  * **使用示例**  

    ```php
    Swoole\Coroutine\run(function () {
        $ip = Swoole\Coroutine\System::dnsLookup("www.baidu.com");
        echo $ip;
    });
    ```

### wait()

对应原有的[Process::wait](/process/process?id=wait)，不同的是此API是协程版本, 会造成协程挂起，可替换 `Swoole\Process::wait` 和 `pcntl_wait` 函数。

!> Swoole版本 >= `v4.5.0` 可用

```php
Swoole\Coroutine\System::wait(float $timeout = -1): array|false
```

* **参数** 

    * **`float $timeout`**
      * **功能**：超时时间，负数表示永不超时
      * **值单位**：秒，最小精度为毫秒（`0.001`秒）
      * **默认值**：`-1`
      * **其它值**：无

* **返回值**

  * 操作成功会返回一个数组包含子进程的`PID`、退出状态码、被哪种信号`KILL`
  * 失败返回`false`

!> 每个子进程启动后，父进程必须都要派遣一个协程调用`wait()`(或`waitPid()`)进行回收，否则子进程会变成僵尸进程，会浪费操作系统的进程资源。  
如果使用了协程，必须是先创建进程，进程里面再开协程。而不是反过来，否则就是带着协程 fork 情况会非常复杂，导致底层很难处理。

* **示例**

```php
use Swoole\Coroutine;
use Swoole\Coroutine\System;
use Swoole\Process;

$process = new Process(function () {
    echo 'Hello Swoole';
});
$process->start();

Coroutine\run(function () use ($process) {
    $status = System::wait();
    assert($status['pid'] === $process->pid);
    var_dump($status);
});
```

### waitPid()

和上述wait方法基本一致, 不同的是此API可以指定等待特定的进程

!> Swoole版本 >= `v4.5.0` 可用

```php
Swoole\Coroutine\System::waitPid(int $pid, float $timeout = -1): array|false
```

* **参数** 

    * **`int $pid`**
      * **功能**：进程id
      * **默认值**：`-1` (表示任意进程, 此时等价于wait方法)
      * **其它值**：任意自然数

    * **`float $timeout`**
      * **功能**：超时时间，负数表示永不超时
      * **值单位**：秒，最小精度为毫秒（`0.001`秒）
      * **默认值**：`-1`
      * **其它值**：无

* **返回值**

  * 操作成功会返回一个数组包含子进程的`PID`、退出状态码、被哪种信号`KILL`
  * 失败返回`false`

!> 每个子进程启动后，父进程必须都要派遣一个协程调用`wait()`(或`waitPid()`)进行回收，否则子进程会变成僵尸进程，会浪费操作系统的进程资源。

* **示例**

```php
use Swoole\Coroutine;
use Swoole\Coroutine\System;
use Swoole\Process;

$process = new Process(function () {
    echo 'Hello Swoole';
});
$process->start();

Coroutine\run(function () use ($process) {
    $status = System::waitPid($process->pid);
    var_dump($status);
});
```

### waitSignal()

在主线程的协程中等待一个或多个信号。

```php
Swoole\Coroutine\System::waitSignal(int|array $signals, float $timeout = -1): int|false
```

* `$signals` 接受一个信号编号或非空数组。空数组触发 `ValueError`，同一信号不能同时注册异步监听器
* `$timeout` 单位为秒，默认为 `-1`，表示一直等待
* 成功返回收到的信号编号，超时或失败返回 `false`。使用 `swoole_last_error()` 查询原因

示例依赖 PCNTL 提供的信号常量。用 `defer()` 在监听器注册后向当前进程发送信号。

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

协程版本的信号监听器, 会阻塞当前协程直到信号触发。等待 IO 事件，可替换 `swoole_event` 相关函数。

!> Swoole版本 >= `v4.5` 可用

```php
Swoole\Coroutine\System::waitEvent(mixed $socket, int $events = SWOOLE_EVENT_READ, float $timeout = -1): int|false
```

* **参数** 

    * **`mixed $socket`**
      * **功能**：文件描述符 (任何可以转化为fd的类型, 如Socket对象, 资源等等)
      * **默认值**：无
      * **其它值**：无

    * **`int $events`**
      * **功能**：事件类型
      * **默认值**：`SWOOLE_EVENT_READ`
      * **其它值**：`SWOOLE_EVENT_WRITE` 或 `SWOOLE_EVENT_READ | SWOOLE_EVENT_WRITE`

    * **`float $timeout`**
      * **功能**：超时时间，负数表示永不超时
      * **值单位**：秒，最小精度为毫秒（`0.001`秒）
      * **默认值**：`-1`
      * **其它值**：无

* **返回值**

  * 返回触发的事件类型的和(可能是多个位), 和参数`$events`传入的值有关
  * 失败返回`false`，可以使用[swoole_last_error](/functions?id=swoole_last_error)获取错误信息

* **示例**

> 同步阻塞的代码通过该API即可变为协程非阻塞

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
