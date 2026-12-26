# Coroutine\Channel

> It is recommended to refer to the [overview](/coroutine) first to understand some basic concepts of coroutine before reading this section.

Channel is used for communication between coroutines, supporting multiple producer coroutines and multiple consumer coroutines. The underlying system automatically handles coroutine switching and scheduling.
## Implementation Principle

A channel stores PHP values in process memory. Producers and consumers can access the same object instance. PHP copy-on-write rules still apply when modifying arrays or strings. The `capacity` limit counts elements, regardless of their size in bytes.

## Usage Example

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
## Methods
### __construct()

```php
Swoole\Coroutine\Channel->__construct(int $size = 1)
```

`$size` is the number of elements the channel buffers. It defaults to `1`. Zero and negative values also produce a capacity of `1`. Memory use depends on the buffered values. A channel is shared by coroutines in the same process.

### push()

```php
Swoole\Coroutine\Channel->push(mixed $data, float $timeout = -1): bool
```

Returns `true` on success. If the channel is full, the coroutine waits for space. A timeout, closure or cancellation returns `false`. Writes fail after closure.

For both `push()` and `pop()`, `$timeout` is in seconds and accepts fractions. Only positive values set a timeout. Both the default `-1` and `0` can wait indefinitely.

### pop()

```php
Swoole\Coroutine\Channel->pop(float $timeout = -1): mixed
```

Reads values in insertion order. An empty channel waits for a producer. Returns `false` on timeout, cancellation or when a closed channel has no values left. Coroutines waiting for the same operation wake in queue order.

If the payload can be `false`, wrap it in an array so that `=== false` identifies a failed operation.

### stats()

Get the status of the channel.

```php
Swoole\Coroutine\Channel->stats(): array
```

  * **Return Value**

    Returns an array, buffered channels include `4` items of information, unbuffered channels return `2` items of information
    
    - `consumer_num` Number of consumers, indicates the current channel is empty, `N` coroutines are waiting for other coroutines to call the `push` method to produce data
    - `producer_num` Number of producers, indicates the current channel is full, `N` coroutines are waiting for other coroutines to call the `pop` method to consume data
    - `queue_num` Number of elements in the channel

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

The first call returns `true` and subsequent calls return `false`. Closing wakes waiting coroutines. Buffered items remain readable until the channel is empty.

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

Get the number of elements in the channel.

```php
Swoole\Coroutine\Channel->length(): int
```
### isEmpty()

Determine whether the current channel is empty.

```php
Swoole\Coroutine\Channel->isEmpty(): bool
```
### isFull()

Determine if the current channel is full.

```php
Swoole\Coroutine\Channel->isFull(): bool
```
## Properties
### capacity

Capacity of the channel buffer.

The capacity set in the [constructor](/coroutine/channel?id=__construct) will be stored here, but **if the set capacity is less than 1**, this variable will be equal to 1.

```php
Swoole\Coroutine\Channel->capacity: int
```
### errCode

```php
Swoole\Coroutine\Channel->errCode: int
```

Read this property immediately after a failed `push()` or `pop()`. In `6.3.3` successful operations leave a previous error code unchanged. A failure in another coroutine can overwrite it.

| Value | Constant | Meaning |
| --- | --- | --- |
| `0` | `SWOOLE_CHANNEL_OK` | Initial value |
| `-1` | `SWOOLE_CHANNEL_TIMEOUT` | Read or write timed out |
| `-2` | `SWOOLE_CHANNEL_CLOSED` | Write to a closed channel or read from a closed, empty channel |
| `-3` | `SWOOLE_CHANNEL_CANCELED` | The wait was [canceled](/coroutine/coroutine?id=cancel) |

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
