# 线程安全列表 ArrayList

`Thread\ArrayList` 是按需增长的共享列表。支持 `ArrayAccess` 和 `Countable`，索引从 `0` 开始。用 `$list[] = $value` 追加元素，用 `$list[$index]` 读取或修改指定元素。

每次操作单独加锁。用 `toArray()` 取得可遍历的数组。嵌套数组与共享对象的处理规则见[线程数据传递](/thread/transfer)。

## 示例

保存为 PHP 文件运行。子线程将结果追加到共享列表，主线程等待子线程退出后读取，输出 `ready`。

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

## 删除

`unset($list[$index])` 会将后续元素前移并重新编号。删除大列表开头的元素时，需要移动较多元素。其他线程可能同时修改列表，不要将读取索引和删除视为一次原子操作。

## 方法

### __construct()

```php
Swoole\Thread\ArrayList->__construct(?array $array = null)
```

`$array` 必须是从 `0` 开始的连续索引列表，传入关联数组会抛出异常。如果不需要保留键，可以先用 `array_values()` 转换。

### incr()

```php
Swoole\Thread\ArrayList->incr(mixed $key, mixed $value = 1): mixed
```

原子增加指定元素的值，返回更新后的整数或浮点数。已有元素的类型决定增量的转换方式。已有值为字符串、布尔值等非数值时，返回 `false` 并保留原值。请使用 `=== false` 判断失败。

索引等于列表长度时追加元素。大于列表长度时抛出 `Swoole\Exception`。

### decr()

```php
Swoole\Thread\ArrayList->decr(mixed $key, mixed $value = 1): mixed
```

原子减少指定元素的值，默认减 `1`。返回值和非数值处理规则与 `incr()` 相同。

```php
<?php
$items = new Swoole\Thread\ArrayList(['ready', 5.5]);
var_dump($items->decr(1, 0.5));
var_dump($items->incr(0));
var_dump($items[0]);
```

依次输出 `float(5)`、`bool(false)` 和 `string(5) "ready"`。

### count()
获取 `ArrayList` 元素数量

```php
Swoole\Thread\ArrayList->count(): int
```

* **返回值**
    * 返回List中的元素数量。

### toArray()
将 `ArrayList` 转换为数组

```php
Swoole\Thread\ArrayList->toArray(): array
```

* **返回值** 类型数组，返回 `ArrayList` 中的所有元素。

### clean()
清空所有元素

```php
Swoole\Thread\ArrayList->clean(): void
```

### sort()
对容器内的元素进行排序。与`sort()`的行为是一致的。

```php
Swoole\Thread\ArrayList->sort(): void
```

### find()

```php
Swoole\Thread\ArrayList->find(mixed $value): int
```

返回第一个匹配的索引。6.3.3 的声明为 `int`，但未找到时实际返回 `null`。请使用 `=== null` 判断是否未命中，因为索引 `0` 也是有效结果。

```php
<?php
$list = new Swoole\Thread\ArrayList(['first', 'second']);
var_dump($list->find('first'), $list->find('missing'));
```
