# Thread-safe ArrayList

`Thread\ArrayList` is a shared list that grows on demand. It implements `ArrayAccess` and `Countable` with zero-based indexing. Append with `$list[] = $value` and read or replace an entry with `$list[$index]`.

Each operation locks the list independently. Use `toArray()` to obtain an iterable PHP array. See [thread data transfer](/thread/transfer) for nested arrays and shared objects.

## Example

Run this as a PHP file. The worker appends a result to the shared list. The main thread reads it after the worker exits and prints `ready`.

```php
<?php
use Swoole\Thread;
use Swoole\Thread\ArrayList;

$args = Thread::getArguments();
if ($args !== null) {
    [$list] = $args;
    $list[] = 'ready';
    return;
}

$list = new ArrayList();
$worker = new Thread(__FILE__, $list);
$worker->join();
echo $list[0], PHP_EOL;
```

## Removing elements

`unset($list[$index])` shifts later elements forward and renumbers them. Removing an item near the start of a large list moves many entries. Reading an index and removing an item are separate operations that other threads can interleave.

## Methods

### __construct()

```php
Swoole\Thread\ArrayList->__construct(?array $array = null)
```

`$array` must be a list indexed consecutively from `0`. Passing an associative array raises an exception. Use `array_values()` first if keys can be discarded.

### incr()

```php
Swoole\Thread\ArrayList->incr(mixed $key, mixed $value = 1): mixed
```

Atomically increment an entry and return its new integer or floating-point value. The existing number determines how the increment is converted. For a nonnumeric entry such as a string or boolean, the method returns `false` and leaves the value unchanged. Test with `=== false`.

An index equal to the list length appends a new entry. An index greater than the length raises `Swoole\Exception`.

### decr()

```php
Swoole\Thread\ArrayList->decr(mixed $key, mixed $value = 1): mixed
```

Atomically decrement an entry by `1` by default. The return value and handling of nonnumeric entries follow the rules for `incr()`.

```php
<?php
$items = new Swoole\Thread\ArrayList(['ready', 5.5]);
var_dump($items->decr(1, 0.5));
var_dump($items->incr(0));
var_dump($items[0]);
```

The output is `float(5)`, `bool(false)` and `string(5) "ready"`, in that order.

### count()

Returns the number of elements in the ArrayList.
```php
Swoole\Thread\ArrayList->count(): int
```

* **Return Value**
  * `int`: Total number of elements.

### toArray()

Converts the ArrayList to a standard PHP array.
```php
Swoole\Thread\ArrayList->toArray(): array
```

* **Return Value**
  * `array`: All elements in the list.

### clean()

Removes all elements from the ArrayList.
```php
Swoole\Thread\ArrayList->clean(): void
```

### sort()

Sorts the elements in the ArrayList by value. Behavior is consistent with PHP’s `sort()`.
```php
Swoole\Thread\ArrayList->sort(): void
```

### find()

```php
Swoole\Thread\ArrayList->find(mixed $value): int
```

Return the first matching index. Although 6.3.3 declares `int`, a missing value returns `null` at runtime. Use `=== null` to distinguish a miss from index `0`.

```php
<?php
$list = new Swoole\Thread\ArrayList(['first', 'second']);
var_dump($list->find('first'), $list->find('missing'));
```
