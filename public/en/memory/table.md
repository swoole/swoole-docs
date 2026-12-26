# High-performance shared memory Table

Worker processes have separate PHP memory. Create a table before forking to share rows between them.

> When setting `worker_num=1`, there is no process isolation, and global variables can be used to store data.

```php
$fds = array();
$server->on('connect', function ($server, $fd){
    echo "connection open: {$fd}\n";
    global $fds;
    $fds[] = $fd;
    var_dump($fds);
});
```

Although `$fds` is a global variable, it is only valid within the current process. The `Swoole` server underlying will create multiple `Worker` processes, and when the values are printed out by `var_dump($fds)`, only a part of the connected `fd` will be shown.

The corresponding solution is to use external storage services:

* Databases, such as: `MySQL`, `MongoDB`
* Cache servers, such as: `Redis`, `Memcached`
* Disk files, require locking when accessing with multiple processes concurrently

Normal database and disk file operations involve a lot of `IO` waiting time. Therefore, it is recommended to use:

* `Redis` in-memory database, with very fast read and write speeds, but with TCP connection issues and not the highest performance.
* `/dev/shm` in-memory file system, all read and write operations are completed in memory, with no `IO` consumption, extremely high performance, but the data is not formatted and there are data synchronization issues.

?> In addition to using storage services as mentioned above, it is recommended to use shared memory to store data. `Swoole\Table` is a high-performance and concurrent data structure based on shared memory and locks. It is used to solve the problems of data sharing and synchronization locking between multiple processes/threads. The memory capacity of `Table` is not limited by `PHP`'s `memory_limit`.

!> Do not use the array way to read and write `Table`, be sure to use the API provided in the documentation for operations;
The `Table\Row` object taken out in an array manner is a disposable object, so do not rely on it for too many operations. Starting from version `v4.7.0`, reading and writing `Table` in an array manner is no longer supported, and the `Table\Row` object is removed.

* **Advantages**

  * Strong performance, single thread can read and write `2 million` times per second;
  * Application code does not need to be locked, `Table` has built-in row locks and spin locks, all operations are multi-threaded/multi-process safe. Users do not need to consider data synchronization issues at the user level;
  * Supports multiple processes, `Table` can be used to share data between multiple processes;
  * Uses row locks instead of global locks, only when two processes are reading the same data concurrently on the same `CPU` time will locking occur.

* **Traversal**

!> Do not perform deletion operations during traversal (all `keys` can be taken out for deletion after traversal)

The `Table` class implements the iterator and `Countable` interfaces, allowing traversal using `foreach`, and computing the current number of rows using `count`.

```php
foreach($table as $row)
{
  var_dump($row);
}
echo count($table);
```
## Properties
### size

Get the maximum number of rows in the table.

```php
Swoole\Table->size;
```
### memorySize

Get the actual memory size occupied, measured in bytes.

```php
Swoole\Table->memorySize;
```
## Method
### __construct()

Create a memory table.

```php
Swoole\Table->__construct(int $table_size, float $conflict_proportion = 0.2)
```

  * **Parameters** 

    * **`int $table_size`**
      * **Function**: Specify the maximum number of rows in the table.
      * **Default Value**: None
      * **Other Values**: None

      !> Since the `Table` is built on shared memory, it cannot be dynamically expanded. Therefore, the `$table_size` must be calculated and set before creation. The maximum number of rows that `Table` can store is directly related to `$table_size`, but not exactly the same. For example, if `$table_size` is set to `1024`, the actual number of rows that can be stored is **less than** `1024`. If `$table_size` is too large and the machine's memory is insufficient, the creation of `Table` will fail.

    * **`float $conflict_proportion`**
      * **Function**: The maximum ratio of hash conflicts.
      * **Default Value**: `0.2` (i.e., `20%`)
      * **Other Values**: Minimum is `0.2`, and maximum is `1`

  * **Capacity Calculation**

      * If `$table_size` is not a power of `2` such as `1024`, `8192`, `65536`, etc., the underlying system will automatically adjust it to the closest number. If it is less than `1024`, it will default to `1024`, which is the minimum value. Starting from version `v4.4.6`, the minimum value is `64`.
      * The total memory occupied by the `Table` is calculated as (`HashTable structure length` + `KEY length 64 bytes` + `$table_size value`) * (`1 + $conflict_proportion value as hash conflict`) * (`column size`).
      * If your data keys and hash conflict rate exceed `20%`, causing the allocated conflict memory block capacity to be insufficient, attempting to `set` new data will result in an `Unable to allocate memory` error, returning `false` and failing to store the data. In this case, you need to increase the `$table_size` value and restart the service.
      * If there is enough memory available, try to set this value larger.
### column()

Add a column to the memory table.

```php
Swoole\Table->column(string $name, int $type, int $size = 0): bool
```

  * **Parameters** 

    * **`string $name`**
      * **Description**: Specify the name of the field
      * **Default value**: None
      * **Other values**: None

    * **`int $type`**
      * **Description**: Specify the field type
      * **Default value**: None
      * **Other values**: `Table::TYPE_INT`, `Table::TYPE_FLOAT`, `Table::TYPE_STRING`

    * **`int $size`**
      * **Description**: Specify the maximum length of the string field. 【Size must be specified for string type fields】
      * **Unit**: Bytes
      * **Default value**: None
      * **Other values**: None

  * **Explanation of `$type`**

Type | Description
---|---
Table::TYPE_INT | Default is 8 bytes
Table::TYPE_STRING | Once set, the string's length should not exceed the maximum length specified by `$size`
Table::TYPE_FLOAT | Will occupy 8 bytes of memory
### create()

Create an in-memory table. After defining the structure of the table, execute `create` to request memory from the operating system and create the table.

```php
Swoole\Table->create(): bool
```

After creating the table using the `create` method, you can read the [memorySize](/memory/table?id=memorysize) property to get the actual size of memory used.

  * **Tips** 

    * Before calling `create`, you cannot use data read/write methods like `set` or `get`.
    * After calling `create`, you cannot use the `column` method to add new fields.
    * If there is insufficient system memory and the allocation fails, `create` returns `false`.
    * If memory allocation is successful, `create` returns `true`.

    !> `Table` uses shared memory to store data. It is essential to execute `Table->create()` before creating child processes;  
    When using `Table` in a `Server`, `Table->create()` must be executed before `Server->start()`.

  * **Usage Example**

```php
$table = new Swoole\Table(1024);
$table->column('id', Swoole\Table::TYPE_INT);
$table->column('name', Swoole\Table::TYPE_STRING, 64);
$table->column('num', Swoole\Table::TYPE_FLOAT);
$table->create();

$worker = new Swoole\Process(function () {}, false, false);
$worker->start();

//$serv = new Swoole\Server('127.0.0.1', 9501);
//$serv->start();
```
### set()

Sets the data of a row. `Table` accesses data using the `key-value` method.

```php
Swoole\Table->set(string $key, array $value): bool
```

  * **Parameters** 

    * **`string $key`**
      * **Functionality**: Key of the data
      * **Default value**: None
      * **Other values**: None

      !> The same `$key` corresponds to the same row of data. If `set` with the same `key`, it will overwrite the previous data. The maximum length of the key must not exceed 63 bytes.

    * **`array $value`**
      * **Functionality**: Value of the data
      * **Default value**: None
      * **Other values**: None

      !> It must be an array and must match the `$name` defined in the fields.

  * **Return Value**

    * Returns `true` on successful set
    * Returns `false` on failure, may be due to too many hash conflicts causing dynamic space to run out of memory. It can be resolved by increasing the second parameter in the constructor method.

!> - `Table->set()` can set values for all fields or only modify some fields.
   - Before `Table->set()` is called, all fields of the row data are empty.
   - `set`/`get`/`del` come with row locks, so there is no need to call `lock` to lock.
   - **The key is not binary safe, must be of string type, and binary data must not be passed in.**
    
  * **Usage Example**

```php
$table->set('1', ['id' => 1, 'name' => 'test1', 'age' => 20]);
$table->set('2', ['id' => 2, 'name' => 'test2', 'age' => 21]);
$table->set('3', ['id' => 3, 'name' => 'test3', 'age' => 19]);
```

  * **Setting Strings Exceeding Maximum Length**
    
    If the length of the string passed exceeds the maximum size set when defining the column, the underlying system will automatically truncate it.
    
    ```php
    $table->column('str_value', Swoole\Table::TYPE_STRING, 5);
    $table->set('hello', array('str_value' => 'world 123456789'));
    var_dump($table->get('hello'));
    ```

    * The `str_value` column has a maximum size of 5 bytes, but a string exceeding `5` bytes is set using `set`.
    * The system automatically truncates the data to 5 bytes, so the final value of `str_value` will be `world`.

!> Starting from `v4.3`, the underlying system aligns the length of memory. The string length must be a multiple of 8, so a length of 5 will be automatically aligned to 8 bytes. Hence the value of `str_value` will be `world 12`.

### add()

Atomically inserts a row only when no row exists for `$key`.

```php
Swoole\Table->add(string $key, array $values): bool
```

!> Available since Swoole version >= `v6.3.0`

  * **Parameters**

    * **`string $key`**
      * **Description**: The key of the row
      * **Default value**: None
      * **Other values**: None

    * **`array $values`**
      * **Description**: The columns and values to write; partial rows are supported
      * **Default value**: None
      * **Other values**: None

  * **Return Value**

    * Returns `true` when the row does not exist and is inserted successfully
    * Returns `false` when the row already exists or memory allocation fails

Columns omitted from `$values` receive their default empty values. The existence check and insertion are performed under the same row lock, so no additional application-level lock is required.

```php
if ($table->add('user:1', ['id' => 1, 'name' => 'Alice'])) {
    echo "created\n";
}
```

### update()

Atomically updates the specified columns only when a row already exists for `$key`.

```php
Swoole\Table->update(string $key, array $values): bool
```

!> Available since Swoole version >= `v6.3.0`

  * **Parameters**

    * **`string $key`**
      * **Description**: The key of the row
      * **Default value**: None
      * **Other values**: None

    * **`array $values`**
      * **Description**: The columns and values to update; omitted columns remain unchanged
      * **Default value**: None
      * **Other values**: None

  * **Return Value**

    * Returns `true` when the row exists and is updated successfully
    * Returns `false` when the row does not exist; a new row is not created

```php
$table->update('user:1', ['name' => 'Bob']);
```

The difference between `set()`, `add()`, and `update()`:

Method | Row does not exist | Row exists
---|---|---
`set()` | Insert | Update
`add()` | Insert | Return `false`
`update()` | Return `false` | Update

### cmpset()

Compares the current values of selected columns and atomically updates the row when every value matches.

```php
Swoole\Table->cmpset(string $key, array $expected, array $values): bool
```

!> Available since Swoole version >= `v6.3.0`

  * **Parameters**

    * **`string $key`**
      * **Description**: The key of the row
      * **Default value**: None
      * **Other values**: None

    * **`array $expected`**
      * **Description**: The columns and expected values to compare; at least one declared column is required
      * **Default value**: None
      * **Other values**: None

    * **`array $values`**
      * **Description**: The columns and values to update after a successful comparison; omitted columns remain unchanged
      * **Default value**: None
      * **Other values**: None

  * **Return Value**

    * Returns `true` when the row exists, every expected value matches, and the update succeeds
    * Returns `false` when the row does not exist, any expected value differs, or `$expected` is invalid

The comparison and update are performed under the same row lock. This can be used for version checks and lock-free retry loops:

```php
do {
    $row = $table->get('counter');
    if ($row === false) {
        break;
    }
} while (!$table->cmpset(
    'counter',
    ['version' => $row['version']],
    [
        'value' => $row['value'] + 1,
        'version' => $row['version'] + 1,
    ]
));
```

?> Comparisons use the values stored in the `Table`. Strings are compared by their logical length and byte contents; integers and floating-point values are compared using their exact stored representation. Expected strings are not automatically truncated to the column capacity.

### incr()

Atomically increment a numeric column. The step defaults to `1`. A missing row starts at zero. Returns the updated integer or float, or `false` on failure. Compare with `=== false` to distinguish failure from zero.

```php
Swoole\Table->incr(string $key, string $column, mixed $incrby = 1): false|float|int
```

### decr()

Atomically decrement a numeric column. The step defaults to `1`. A missing row starts at zero. Returns the updated integer or float, or `false` on failure. Compare with `=== false` to distinguish failure from zero.

```php
Swoole\Table->decr(string $key, string $column, mixed $incrby = 1): false|float|int
```

### get()

Get a row of data.

```php
Swoole\Table->get(string $key, ?string $field = null): array|false|string|float|int
```

  * **Parameters** 

    * **`string $key`**
      * **Function**: Key of the data 【Must be of string type】
      * **Default**: None
      * **Other values**: None

    * **`string $field`**
      * **Function**: If `$field` is specified, only return the value of that field, not the entire record
      * **Default**: `null`
      * **Other values**: None
      
  * **Return Value**

    * If `$key` does not exist, `false` will be returned
    * Return the result array if successful
    * If `$field` is specified, only return the value of that field, not the entire record

### getdel()

Atomically reads and deletes a row.

```php
Swoole\Table->getdel(string $key, ?string $field = null): array|false|string|float|int
```

!> Available since Swoole version >= `v6.3.0`

  * **Parameters**

    * **`string $key`**
      * **Description**: The key of the row
      * **Default value**: None
      * **Other values**: None

    * **`?string $field`**
      * **Description**: When specified, return only this field. This parameter affects only the return value; the complete row is still deleted on success
      * **Default value**: `null`
      * **Other values**: A declared column name

  * **Return Value**

    * Returns `false` when `$key` does not exist or the specified `$field` is unknown
    * Returns the complete row before deletion when `$field` is omitted
    * Returns the field value before deletion when `$field` is specified

```php
$row = $table->getdel('user:1');

// Returns only the name, but still deletes the complete user:2 row
$name = $table->getdel('user:2', 'name');
```

### exist()

Check if a key exists in the table.

```php
Swoole\Table->exist(string $key): bool
```

  * **Parameters** 

    * **`string $key`**
      * **Description**: The key of the data (must be a string).
      * **Default value**: None
      * **Other values**: None
### count()

Returns the row count by default. `COUNT_RECURSIVE` returns rows multiplied by columns. Since `v6.3.1` the reflected signature includes the optional `$mode`.

```php
Swoole\Table->count(int $mode = 0): int
```

### del()

Delete data.

!> The `key` is not binary safe and must be a string type. It cannot be binary data. **Do not delete while iterating**.

```php
Swoole\Table->del(string $key): bool
```

  * **Return Values**

    * If the data corresponding to `$key` does not exist, `false` will be returned.
    * If deletion is successful, `true` will be returned.

### cmpdel()

Compares the current values of selected columns and atomically deletes the complete row when every value matches.

```php
Swoole\Table->cmpdel(string $key, array $expected): bool
```

!> Available since Swoole version >= `v6.3.0`

  * **Parameters**

    * **`string $key`**
      * **Description**: The key of the row
      * **Default value**: None
      * **Other values**: None

    * **`array $expected`**
      * **Description**: The columns and expected values to compare; at least one declared column is required
      * **Default value**: None
      * **Other values**: None

  * **Return Value**

    * Returns `true` when the row exists, every expected value matches, and deletion succeeds
    * Returns `false` when the row does not exist, any expected value differs, or `$expected` is invalid

```php
$table->cmpdel('user:1', ['version' => 3]);
```

### getSize()

```php
Swoole\Table->getSize(): int
Swoole\Table->getMemorySize(): int
```

Return the capacity and memory size in bytes respectively. Use `count()` for the current number of rows.

### destroy()

```php
Swoole\Table->destroy(): bool
```

Destroy the shared memory table. Returns `true` on success or `false` on failure. Ensure other processes have finished using the table.

### stats()

Get the `Swoole\Table` status.

```php
Swoole\Table->stats(): false|array
```

!> Available since Swoole version >= `v4.8.0`
## Migrating from swoole_table() :id=swoole_table

6.3.3 does not provide the `swoole_table()` helper. Define each column before calling `create()`. For example, the old schema `fd:int, reactor_id:i, data:s:64` becomes the following.

```php
<?php
use Swoole\Table;

$table = new Table(1024);
$table->column('fd', Table::TYPE_INT);
$table->column('reactor_id', Table::TYPE_INT);
$table->column('data', Table::TYPE_STRING, 64);
if (!$table->create()) {
    throw new RuntimeException('Table creation failed');
}
$table->set('client', ['fd' => 1, 'reactor_id' => 0, 'data' => 'hello']);
echo $table->get('client', 'data'), PHP_EOL;
```

## Complete Example

Start the TCP server and send `set hello world` followed by `get` over the same connection. End each command with a newline. Both workers can read the same row even if they handle different commands.

```php
<?php
$table = new Swoole\Table(1024);
$table->column('fd', Swoole\Table::TYPE_INT);
$table->column('reactor_id', Swoole\Table::TYPE_INT);
$table->column('data', Swoole\Table::TYPE_STRING, 64);
if (!$table->create()) {
    throw new RuntimeException('Table creation failed');
}

$serv = new Swoole\Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$serv->set([
    'worker_num' => 2,
    'dispatch_mode' => 1,
    'open_eof_split' => true,
    'package_eof' => "\n",
]);

$serv->on('receive', function ($serv, $fd, $reactorId, $data) use ($table) {
    $cmd = explode(' ', trim($data), 2);
    if ($cmd[0] === 'get') {
        $row = $table->get((string) ($cmd[1] ?? $fd));
        $serv->send($fd, var_export($row, true) . "\n");
    } elseif ($cmd[0] === 'set' && isset($cmd[1]) && strlen($cmd[1]) <= 64) {
        $ok = $table->set((string) $fd, [
            'reactor_id' => $reactorId,
            'fd' => $fd,
            'data' => $cmd[1],
        ]);
        $serv->send($fd, $ok ? "OK\n" : "ERROR\n");
    } else {
        $serv->send($fd, "command error.\n");
    }
});

$serv->start();
```
