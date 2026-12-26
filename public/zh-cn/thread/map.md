# 线程安全映射 Map

使用 `Thread\Map` 在线程间共享键值对。创建子线程时将同一个 `Map` 作为参数传入。可存储的类型和嵌套数组的转换规则见[线程数据传递](/thread/transfer)。

## 特性

* 容量按需增长，支持 `ArrayAccess` 和 `Countable`。遍历前可用 `keys()`、`values()` 或 `toArray()` 取得数组
* 每个操作内部加锁。`$map['count'] = $map['count'] + 1` 包含独立的读写操作。多个线程更新同一计数器时使用 `incr()`

## 示例

将以下代码保存为 PHP 文件。两个子线程共享同一个 `Map`。使用 `incr()` 原子更新计数，主线程在两次 `join()` 返回后读取结果 `200`。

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

## 方法

### __construct()

```php
Swoole\Thread\Map->__construct(?array $array = null)
```

使用 `$array` 中的键值对初始化映射。省略参数时创建空映射。

### add()

```php
Swoole\Thread\Map->add(mixed $key, mixed $value): bool
```

仅当键不存在时插入，成功返回 `true`。键已存在时保留原值并返回 `false`。

### update()

```php
Swoole\Thread\Map->update(mixed $key, mixed $value): bool
```

仅当键存在时更新，成功返回 `true`。键不存在时返回 `false`。

### incr()

```php
Swoole\Thread\Map->incr(mixed $key, mixed $value = 1): mixed
```

原子增加指定元素的值，返回更新后的整数或浮点数。已有元素的类型决定增量的转换方式。已有值为字符串、布尔值等非数值时，返回 `false` 并保留原值。请使用 `=== false` 判断失败。

键不存在时，以增量作为新值创建该键。

### decr()

```php
Swoole\Thread\Map->decr(mixed $key, mixed $value = 1): mixed
```

原子减少指定元素的值，默认减 `1`。返回值和非数值处理规则与 `incr()` 相同。

```php
<?php
$items = new Swoole\Thread\Map(['label' => 'ready', 'count' => 5.5]);
var_dump($items->decr('count', 0.5));
var_dump($items->incr('label'));
var_dump($items['label']);
```

依次输出 `float(5)`、`bool(false)` 和 `string(5) "ready"`。

### count()
获取元素数量

```php
Swoole\Thread\Map->count(): int
```

  * **返回值**
      * 返回Map中的元素数量。

### keys()
返回所有 `key`

```php
Swoole\Thread\Map->keys(): array
```

  * **返回值**
    * 返回 `Map` 所有的 `key`

### values()
返回所有 `value`

```php
Swoole\Thread\Map->values(): array
```

* **返回值**
    * 返回 `Map` 所有的 `value`

### toArray()

```php
Swoole\Thread\Map->toArray(): array
```

返回包含当前键值对的 PHP 数组。

### offsetGet()

```php
Swoole\Thread\Map->offsetGet(mixed $key): mixed
Swoole\Thread\Map->offsetSet(mixed $key, mixed $value): void
Swoole\Thread\Map->offsetExists(mixed $key): bool
Swoole\Thread\Map->offsetUnset(mixed $key): void
```

分别对应 `$map[$key]`、赋值、`isset()` 和 `unset()`。

### find()

```php
Swoole\Thread\Map->find(mixed $value): mixed
```

返回第一个匹配的键，未找到返回 `null`。键可能为 `0`，请使用严格比较。

### clean()

```php
Swoole\Thread\Map->clean(): void
```

清空所有元素。

### sort()

```php
Swoole\Thread\Map->sort(): void
```

按值排序，保留键与值的对应关系。
