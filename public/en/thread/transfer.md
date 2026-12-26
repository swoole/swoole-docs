# Data Types
Here are the data types that can be passed and shared between threads.


## Basic Types
Variables of `null/bool/int/float` types, with a memory size of less than `16 Bytes`, are passed as values.


## Strings
Strings are **memory copied**, stored in `ArrayList`, `Queue`, `Map`.


## Socket Resources



### Supported Types List

- `Co\Socket`

- `PHP Stream`
- `PHP Socket(ext-sockets)`, which requires the `--enable-sockets` compilation parameter to be enabled



### Unsupported Types

- `Swoole\Client`

- `Swoole\Server`

- `Swoole\Coroutine\Client`

- `Swoole\Coroutine\Http\Client`

- `pdo` connections

- `redis` connections
- Other special `Socket` resource types


### Resource duplication

For supported sockets, Swoole duplicates the file descriptor. Each thread can close its own descriptor independently. All copies still refer to the same connection and share the receive queue. Data read in one thread is consumed for all threads.

`shutdown()`, `stream_socket_shutdown()` and `socket_shutdown()` disable the specified direction of communication for every copy of the connection.

## Arrays

When an array is stored as an element of a `Map`, `ArrayList` or `Queue`, conversion follows `array_is_list()`. Consecutive integer keys starting at `0` produce an `ArrayList`. Other keys produce a `Map`. The same rule applies to nested arrays. Recursive references raise `ValueError`.

```php
<?php
use Swoole\Thread\ArrayList;
use Swoole\Thread\Map;

$map = new Map();
$map['list'] = ['first', 'second'];
$map['sparse'] = [2 => 'third'];
var_dump($map['list'] instanceof ArrayList);
var_dump($map['sparse'] instanceof Map);
```

`toArray()` converts only the current container to a PHP array. Nested thread containers remain objects. Call `toArray()` on each one as needed.

## Objects

### Thread resource objects

`Thread\Lock`, `Thread\Atomic`, `Thread\Atomic\Long`, `Thread\Barrier`, `Thread\ArrayList`, `Thread\Map` and `Thread\Queue` share their underlying resources. Changes remain visible when the object is passed to a worker or stored in a container. Use a `Thread` instance only in the thread that created it.

```php
<?php
use Swoole\Thread\Atomic;
use Swoole\Thread\Map;

$counter = new Atomic(1);
$map = new Map();
$map['counter'] = $counter;
$map['counter']->add();
unset($map['counter']);
echo $counter->get(), PHP_EOL;
```

Removing the entry leaves `$counter` usable. The example prints `2`.

### Regular PHP Objects
They will be automatically serialized when written and deserialized when read. Please note that if an object contains unserializable types, an exception will be thrown.
