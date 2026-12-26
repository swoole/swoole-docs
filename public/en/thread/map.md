# Thread-safe Map

Use `Thread\Map` to share key-value pairs across threads. Pass the same `Map` to each worker when creating it. See [thread data transfer](/thread/transfer) for supported types and nested array conversion.

## Features

* The map grows on demand and implements `ArrayAccess` and `Countable`. Use `keys()`, `values()` or `toArray()` to retrieve arrays for iteration
* Each operation acquires a lock. `$map['count'] = $map['count'] + 1` performs separate reads and writes. Use `incr()` for a counter shared by multiple writers

## Example

Save this code as a PHP file. Both workers share a `Map` and increment its counter atomically with `incr()`. After joining both workers, the main thread reads `200`.

```php
<?php
use Swoole\Thread;
use Swoole\Thread\Map;

$args = Thread::getArguments();
if ($args !== null) {
    [$map] = $args;
    for ($i = 0; $i < 100; $i++) {
        $map->incr('completed');
    }
    return;
}

$map = new Map(['completed' => 0]);
$workers = [new Thread(__FILE__, $map), new Thread(__FILE__, $map)];
foreach ($workers as $worker) {
    $worker->join();
}
echo $map['completed'], PHP_EOL;
```

## Methods

### __construct()

```php
Swoole\Thread\Map->__construct(?array $array = null)
```

Initialize the map with the entries in `$array`. Omit the argument for an empty map.

### add()

```php
Swoole\Thread\Map->add(mixed $key, mixed $value): bool
```

Insert only if the key is absent. Returns `true` on insertion. An existing key retains its value and returns `false`.

### update()

```php
Swoole\Thread\Map->update(mixed $key, mixed $value): bool
```

Update an existing key and return `true`. A missing key returns `false`.

### incr()

```php
Swoole\Thread\Map->incr(mixed $key, mixed $value = 1): mixed
```

Atomically increment an entry and return its new integer or floating-point value. The existing number determines how the increment is converted. For a nonnumeric entry such as a string or boolean, the method returns `false` and leaves the value unchanged. Test with `=== false`.

A missing key is created with the increment as its initial value.

### decr()

```php
Swoole\Thread\Map->decr(mixed $key, mixed $value = 1): mixed
```

Atomically decrement an entry by `1` by default. The return value and handling of nonnumeric entries follow the rules for `incr()`.

```php
<?php
$items = new Swoole\Thread\Map(['label' => 'ready', 'count' => 5.5]);
var_dump($items->decr('count', 0.5));
var_dump($items->incr('label'));
var_dump($items['label']);
```

The output is `float(5)`, `bool(false)` and `string(5) "ready"`, in that order.

### count()
Returns the total number of elements currently stored in the Map.
```php
Swoole\Thread\Map->count(): int
```

### keys()
Retrieve all `keys` in the Map.
```php
Swoole\Thread\Map->keys(): array
```

### values()
Retrieve all values in the Map.
```php
Swoole\Thread\Map->values(): array

```

### toArray()

```php
Swoole\Thread\Map->toArray(): array
```

Return the current entries as a PHP array.

### offsetGet()

```php
Swoole\Thread\Map->offsetGet(mixed $key): mixed
Swoole\Thread\Map->offsetSet(mixed $key, mixed $value): void
Swoole\Thread\Map->offsetExists(mixed $key): bool
Swoole\Thread\Map->offsetUnset(mixed $key): void
```

These methods implement array access, assignment, `isset()` and `unset()` respectively.

### find()

```php
Swoole\Thread\Map->find(mixed $value): mixed
```

Return the first matching key or `null` if absent. Use a strict comparison because `0` is a valid key.

### clean()

```php
Swoole\Thread\Map->clean(): void
```

Remove all entries.

### sort()

```php
Swoole\Thread\Map->sort(): void
```

Sort by value while preserving the keys.
