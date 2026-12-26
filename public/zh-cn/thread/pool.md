# 线程池

线程池，可维持多个工作线程的运行，自动创建、重启、关闭子线程。

## 方法

### __construct()

构造方法。

```php
Swoole\Thread\Pool->__construct(string $runnableClass, int $threadNum);
```

* **参数** 
  * `string $runnableClass`：工作线程运行的类
  * `int $threadNum`：指定工作线程的数量


### withArguments()

设置工作线程的参数，在`run($args)`方法中可获取到此参数。

```php
Swoole\Thread\Pool->withArguments(mixed ...$arguments): static;
```


### withAutoloader()

加载`autoload`文件

```php
Swoole\Thread\Pool->withAutoloader(string $autoloader): static;
```
* **参数** 
  * `string $autoloader`：`autoload`的`PHP`文件路径


> 若使用了`Composer`，底层可自动推断并在工作进程中加载`vendor/autoload.php`，不需要手动指定

### withClassDefinitionFile()

设置工作线程类的定义文件，**此文件必须只包含`namespace`、`use`、`class定义`代码，不得包含可执行的代码片段**。

工作线程类必须继承自`Swoole\Thread\Runnable`基类，并实现`run(array $args)`方法。

```php
Swoole\Thread\Pool->withClassDefinitionFile(string $classDefinitionFile): static;
```
* **参数** 
  * `string $classDefinitionFile`：定义工作线程类的`PHP`文件路径

若工作线程类在`autoload`路径中，可不设置

### start()

启动所有工作线程

```php
Swoole\Thread\Pool->start(): void;
```


### shutdown()
关闭线程池

```php
Swoole\Thread\Pool->shutdown(): void;
```

## 示例

将下面两个文件保存在同一目录，执行 `php pool.php`。无需安装 Composer。两个线程通过 `Map` 汇总结果，预期输出 `2`。

**`pool.php`**

```php
<?php
use Swoole\Thread\Map;
use Swoole\Thread\Pool;

$counts = new Map(['done' => 0]);
(new Pool(TestThread::class, 2))
    ->withClassDefinitionFile(__DIR__ . '/TestThread.php')
    ->withArguments($counts)
    ->start();
echo $counts['done'], PHP_EOL;
```

**`TestThread.php`**

```php
<?php
use Swoole\Thread\Runnable;

class TestThread extends Runnable
{
    public function run(array $args): void
    {
        [$counts] = $args;
        if ($counts->incr('done') === 2) {
            $this->shutdown();
        }
        while ($this->isRunning()) {
            usleep(1000);
        }
    }
}
```

## Thread\Runnable

### run(array $args)

工作类必须继承 `Swoole\Thread\Runnable`，实现 `public function run(array $args): void`。`withArguments()` 的所有实参按顺序放在这一个数组中。线程池运行时，如果 `run()` 返回，池会为该编号启动新线程。

### shutdown()

在工作线程内调用 `$this->shutdown()` 请求停止线程池。其他线程应检查 `$this->isRunning()` 并及时退出。

### $id

工作线程编号从 `0` 到 `$threadNum - 1`，重启后沿用原编号。
