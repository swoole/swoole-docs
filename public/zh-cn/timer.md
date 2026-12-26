# 定时器 Timer

毫秒精度的定时器。底层基于`epoll_wait`和`setitimer`实现，数据结构使用`最小堆`，可支持添加大量定时器。

* 在同步IO进程中使用`setitimer`和信号实现，如`Manager`和`TaskWorker`进程
* 在异步IO进程中使用`epoll_wait`/`kevent`/`poll`/`select`超时时间实现

## 性能

底层使用最小堆数据结构实现定时器，定时器的添加和删除，全部为内存操作，因此性能是非常高的。

> 官方的基准测试脚本 [timer.php](https://github.com/swoole/benchmark/blob/master/timer.php) 中，添加或删除`10`万个随机时间的定时器耗时为`0.08s`左右。

```shell
~/workspace/swoole/benchmark$ php timer.php
add 100000 timer :0.091133117675781s
del 100000 timer :0.084658145904541s
```

!> 定时器是内存操作，无`IO`消耗

## 差异

`Timer`与`PHP`本身的`pcntl_alarm`是不同的。`pcntl_alarm`是基于`时钟信号 + tick`函数实现存在一些缺陷：

  * 最大仅支持到秒，而`Timer`可以到毫秒级别
  * 不支持同时设定多个定时器程序
  * `pcntl_alarm`依赖`declare(ticks = 1)`，性能很差

## 零毫秒定时器

底层不支持时间参数为`0`的定时器。这与`Node.js`等编程语言不同。在`Swoole`里可以使用[Swoole\Event::defer](/event?id=defer)实现类似的功能。

```php
Swoole\Event::defer(function () {
  echo "hello\n";
});
Swoole\Event::wait();
```

!> 上述代码与`JS`中的`setTimeout(func, 0)`效果是完全一致的。

## 别名

以下全局函数与对应的静态方法使用相同的参数和返回值。关闭 `swoole.use_shortname` 后仍可使用。

| 静态方法 | 全局函数 |
| --- | --- |
| `Swoole\Timer::tick()` | `swoole_timer_tick()` |
| `Swoole\Timer::after()` | `swoole_timer_after()` |
| `Swoole\Timer::clear()` | `swoole_timer_clear()` |
| `Swoole\Timer::clearAll()` | `swoole_timer_clear_all()` |
| `Swoole\Timer::exists()` | `swoole_timer_exists()` |
| `Swoole\Timer::info()` | `swoole_timer_info()` |
| `Swoole\Timer::list()` | `swoole_timer_list()` |
| `Swoole\Timer::stats()` | `swoole_timer_stats()` |

## 方法

### tick()

设置一个间隔时钟定时器。

与`after`定时器不同的是`tick`定时器会持续触发，直到调用 [Timer::clear](/timer?id=clear) 清除。

```php
Swoole\Timer::tick(int $ms, callable $callback, mixed ...$params): false|int
```

!> 1. 定时器仅在当前进程空间内有效  
   2. 定时器是纯异步实现的，不能与[同步IO](/learn?id=同步io异步io)的函数一起使用，否则定时器的执行时间会发生错乱  
   3. 定时器在执行的过程中可能存在一定误差

  * **参数** 

    * **`int $ms`**
      * **功能**：指定时间
      * **值单位**：毫秒【如`1000`表示`1`秒，`v4.2.10`以下版本最大不得超过 `86400000`】
      * **默认值**：无
      * **其它值**：无

    * **`callable $callback`**
      * **功能**：时间到期后所执行的函数，必须是可以调用的
      * **默认值**：无
      * **其它值**：无

    * **`...$params`**
      * **功能**：给执行函数传递数据【此参数也为可选参数】
      * **默认值**：无
      * **其它值**：无
      
      !> 可以使用匿名函数的`use`语法传递参数到回调函数中

  * **$callback 回调函数**

    ```php
    callbackFunction(int $timer_id, ...$params);
    ```

      * **`int $timer_id`**
        * **功能**：定时器的`ID`【可用于[Timer::clear](/timer?id=clear)清除此定时器】
        * **默认值**：无
        * **其它值**：无

      * **`...$params`**
        * **功能**：从第三个参数开始传给 `Timer::tick()` 的所有参数，依次传给回调
        * **默认值**：无
        * **其它值**：无

  * **扩展**

    * **定时器校正**

      定时器回调函数的执行时间不影响下一次定时器执行的时间。实例：在`0.002s`设置了`10ms`的`tick`定时器，第一次会在`0.012s`执行回调函数，如果回调函数执行了`5ms`，下一次定时器仍然会在`0.022s`时触发，而不是`0.027s`。
      
      但如果定时器回调函数的执行时间过长，甚至覆盖了下一次定时器执行的时间。底层会进行时间校正，丢弃已过期的行为，在下一时间回调。如上面例子中`0.012s`时的回调函数执行了`15ms`，本该在`0.022s`产生一次定时回调。实际上本次定时器在`0.027s`才返回，这时定时早已过期。底层会在`0.032s`时再次触发定时器回调。
    
    * **协程模式**

      在协程环境下`Timer::tick`回调中会自动创建一个协程，可以直接使用协程相关`API`，无需调用`go`创建协程。
      
      !> 可设置 [enable_coroutine](/timer?id=close-timer-co) 关闭自动创建协程

  * **使用示例**

```php
Swoole\Timer::tick(100, function (int $id) {
    static $count = 0;
    echo ++$count, PHP_EOL;
    if ($count === 3) {
        Swoole\Timer::clear($id);
    }
});
Swoole\Event::wait();
```

    * **传递额外参数**

```php
Swoole\Timer::tick(100, function (int $id, string $first, string $second) {
    echo $first, $second, PHP_EOL;
    Swoole\Timer::clear($id);
    Swoole\Timer::after(50, function () {
        echo "done\n";
    });
}, 'A', 'B');
Swoole\Event::wait();
```

    * **回调重叠**

启用协程时，回调挂起期间下一次回调仍可启动。此例中第二次 `start` 通常早于第一次 `end`，共享资源的操作可能重叠。

```php
Swoole\Timer::tick(20, function (int $id) {
    static $count = 0;
    $n = ++$count;
    if ($n === 2) {
        Swoole\Timer::clear($id);
    }
    echo "start $n\n";
    Swoole\Coroutine::sleep(0.1);
    echo "end $n\n";
});
Swoole\Event::wait();
```

### after()

在指定的时间后执行函数。`Swoole\Timer::after`函数是一个一次性定时器，执行完成后就会销毁。

此函数与`PHP`标准库提供的`sleep`函数不同，`after`是非阻塞的。而`sleep`调用后会导致当前的进程进入阻塞，将无法处理新的请求。

```php
Swoole\Timer::after(int $ms, callable $callback, mixed ...$params): false|int
```

  * **参数** 

    * **`int $ms`**
      * **功能**：指定时间
      * **值单位**：毫秒【如`1000`表示`1`秒，`v4.2.10`以下版本最大不得超过 `86400000`】
      * **默认值**：无
      * **其它值**：无

    * **`callable $callback`**
      * **功能**：时间到期后所执行的函数，必须是可以调用的。
      * **默认值**：无
      * **其它值**：无

    * **`...$params`**
      * **功能**：给执行函数传递数据【此参数也为可选参数】
      * **默认值**：无
      * **其它值**：无
      
      !> 可以使用匿名函数的use语法传递参数到回调函数中

  * **返回值**

    * 执行成功返回定时器`ID`，若取消定时器，可调用 [Swoole\Timer::clear](/timer?id=clear)

  * **扩展**

    * **协程模式**

      在协程环境下[Swoole\Timer::after](/timer?id=after)回调中会自动创建一个协程，可以直接使用协程相关`API`，无需调用`go`创建协程。
      
      !> 可设置 [enable_coroutine](/timer?id=close-timer-co) 关闭自动创建协程

  * **使用示例**

```php
$str = "Swoole";
Swoole\Timer::after(1000, function() use ($str) {
    echo "Hello, $str\n";
});
Swoole\Event::wait();
```

### exists()

```php
Swoole\Timer::exists(int $timer_id): bool
```

判断定时器 ID 在当前进程中是否仍有效。定时器已清除或一次性回调已执行完毕时返回 `false`。

### clear()

使用定时器`ID`来删除定时器。

```php
Swoole\Timer::clear(int $timer_id): bool
```

  * **参数** 

    * **`int $timer_id`**
      * **功能**：定时器`ID`【调用[Timer::tick](/timer?id=tick)、[Timer::after](/timer?id=after)后会返回一个整数的ID】
      * **默认值**：无
      * **其它值**：无

!> `Swoole\Timer::clear`不能用于清除其他进程的定时器，只作用于当前进程

  * **使用示例**

```php
$timer = Swoole\Timer::after(1000, function () {
    echo "timeout\n";
});

var_dump(Swoole\Timer::clear($timer));
var_dump($timer);

// 输出：bool(true) int(1)
// 不输出：timeout
Swoole\Event::wait();
```

### clearAll()

清除当前 Worker 进程内的所有定时器。

!> Swoole版本 >= `v4.4.0` 可用

```php
Swoole\Timer::clearAll(): bool
```

### info()

返回`timer`的信息。

!> Swoole版本 >= `v4.4.0` 可用

```php
Swoole\Timer::info(int $timer_id): ?array
```

找到定时器时返回信息数组。6.3.3 声明返回 `?array`，实际还需区分两个状态：定时器系统尚未初始化时返回 `false`，已初始化但找不到该 ID 时返回 `null`。读取字段前可用 `is_array($info)` 检查。

  * **返回值**

```text
array(5) {
  ["exec_msec"]=>
  int(6000)
  ["exec_count"]=> // v4.8.0 添加
  int(5)
  ["interval"]=>
  int(1000)
  ["round"]=>
  int(0)
  ["removed"]=>
  bool(false)
}
```

### list()

返回定时器迭代器, 可使用`foreach`遍历当前 Worker 进程内所有`timer`的 id

!> Swoole版本 >= `v4.4.0` 可用

```php
Swoole\Timer::list(): Swoole\Timer\Iterator
```

  * **使用示例**

```php
foreach (Swoole\Timer::list() as $timer_id) {
    var_dump(Swoole\Timer::info($timer_id));
}
```

### stats()

查看定时器状态。

!> Swoole版本 >= `v4.4.0` 可用

```php
Swoole\Timer::stats(): array
```

  * **返回值**

```text
array(3) {
  ["initialized"]=>
  bool(true)
  ["num"]=>
  int(1000)
  ["round"]=>
  int(1)
}
```

### set()

6.3.3 不提供 `Timer::set()`。定时器回调是否创建协程取决于运行环境的协程设置。

## 关闭协程 :id=close-timer-co

在 [Server 配置](/server/setting?id=enable_coroutine) 中关闭自动创建协程也会影响其他事件回调。独立脚本可在创建事件循环前调用 `swoole_async_set()`。

```php
swoole_async_set(['enable_coroutine' => false]);
Swoole\Timer::after(10, function () {
    var_dump(Swoole\Coroutine::getCid());
});
Swoole\Event::wait();
```
