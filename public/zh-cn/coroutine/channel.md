# Coroutine\Channel

> 建议先查看[概览](/coroutine)，了解一些协程基本概念后再看此节。

通道，用于协程间通讯，支持多生产者协程和多消费者协程。底层自动实现了协程的切换和调度。

## 实现原理

通道把 PHP 值保存在进程内存中。传递对象时，生产者和消费者可以访问同一实例。传递数组或字符串时，PHP 仍会按写时复制规则处理修改。`capacity` 限制元素数量，不限制总字节数。

## 使用示例

```php
use Swoole\Coroutine;
use Swoole\Coroutine\Channel;
use function Swoole\Coroutine\run;

run(function(){
    $channel = new Channel(1);
    Coroutine::create(function () use ($channel) {
        for($i = 0; $i < 10; $i++) {
            Coroutine::sleep(1.0);
            $channel->push(['rand' => rand(1000, 9999), 'index' => $i]);
            echo "{$i}\n";
        }
    });
    Coroutine::create(function () use ($channel) {
        while(1) {
            $data = $channel->pop(2.0);
            if ($data) {
                var_dump($data);
            } else {
                assert($channel->errCode === SWOOLE_CHANNEL_TIMEOUT);
                break;
            }
        }
    });
});
```

## 方法

### __construct()

```php
Swoole\Coroutine\Channel->__construct(int $size = 1)
```

`$size` 为缓存的元素个数，默认 `1`。传入 `0` 或负数时容量也为 `1`。实际内存用量取决于缓存的数据。通道只在当前进程的协程间共享。

### push()

```php
Swoole\Coroutine\Channel->push(mixed $data, float $timeout = -1): bool
```

写入成功返回 `true`。通道已满时挂起当前协程，直到有空间、超时、通道关闭或等待被取消。后三种情况返回 `false`。关闭后不能再写入。

`push()` 和 `pop()` 的 `$timeout` 单位为秒，支持小数。只有正数才设置超时。默认 `-1` 和 `0` 都可能一直等待。

### pop()

```php
Swoole\Coroutine\Channel->pop(float $timeout = -1): mixed
```

按写入顺序取出元素。通道为空时等待生产者写入。超时、等待被取消或已关闭的通道中没有剩余元素时返回 `false`。多个协程等待同一操作时按等待顺序唤醒。

若业务数据可能是 `false`，用数组包装后写入，这样可以用 `=== false` 判断操作失败。

### stats()

获取通道的状态。

```php
Swoole\Coroutine\Channel->stats(): array
```

  * **返回值**

    返回一个数组，缓冲通道将包括`4`项信息，无缓冲通道返回`2`项信息
    
    - `consumer_num` 消费者数量，表示当前通道为空，有`N`个协程正在等待其他协程调用`push`方法生产数据
    - `producer_num` 生产者数量，表示当前通道已满，有`N`个协程正在等待其他协程调用`pop`方法消费数据
    - `queue_num` 通道中的元素数量

```php
array(
  "consumer_num" => 0,
  "producer_num" => 1,
  "queue_num" => 10
);
```

### close()

```php
Swoole\Coroutine\Channel->close(): bool
```

首次关闭返回 `true`，再次关闭返回 `false`。关闭会唤醒正在等待的协程。已缓存的数据仍可读取，直到通道为空。

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\Channel;

Coroutine\run(function () {
    $queue = new Channel(1);
    $queue->push(['value' => false]);
    $queue->close();
    while (($item = $queue->pop()) !== false) {
        var_dump($item['value']); // bool(false)
    }
    var_dump($queue->errCode === SWOOLE_CHANNEL_CLOSED); // bool(true)
    var_dump($queue->close()); // bool(false)
});
```

### length()

获取通道中的元素数量。

```php
Swoole\Coroutine\Channel->length(): int
```

### isEmpty()

判断当前通道是否为空。

```php
Swoole\Coroutine\Channel->isEmpty(): bool
```

### isFull()

判断当前通道是否已满。

```php
Swoole\Coroutine\Channel->isFull(): bool
```

## 属性

### capacity

通道缓冲区容量。

[构造函数](/coroutine/channel?id=__construct)中设定的容量会保存在此，不过**如果设定的容量小于1**则此变量会等于1

```php
Swoole\Coroutine\Channel->capacity: int
```

### errCode

```php
Swoole\Coroutine\Channel->errCode: int
```

仅在 `push()` 或 `pop()` 失败后立即读取。`6.3.3` 的成功操作不会清除先前的错误码，其他协程的失败操作也可能覆盖它。

| 值 | 常量 | 含义 |
| --- | --- | --- |
| `0` | `SWOOLE_CHANNEL_OK` | 初始值 |
| `-1` | `SWOOLE_CHANNEL_TIMEOUT` | 等待读写超时 |
| `-2` | `SWOOLE_CHANNEL_CLOSED` | 向已关闭的通道写入，或从已关闭且为空的通道读取 |
| `-3` | `SWOOLE_CHANNEL_CANCELED` | 等待被[取消](/coroutine/coroutine?id=cancel) |

```php
<?php
use Swoole\Coroutine;
use Swoole\Coroutine\Channel;

Coroutine\run(function () {
    $queue = new Channel();
    if ($queue->pop(0.01) === false) {
        var_dump($queue->errCode === SWOOLE_CHANNEL_TIMEOUT); // bool(true)
    }
    $id = Coroutine::create(function () use ($queue) {
        if ($queue->pop() === false) {
            var_dump($queue->errCode === SWOOLE_CHANNEL_CANCELED); // bool(true)
        }
    });
    Coroutine::cancel($id);
});
```
