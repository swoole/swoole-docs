# 函数别名汇总

`SWOOLE_USE_SHORTNAME` 是布尔常量。即使在 `php.ini` 中设置 `swoole.use_shortname=Off`，该常量仍存在，值为 `false`。请检查它的值。

## 协程短名称

`swoole.use_shortname` 默认为 `On`。可在 `php.ini` 或 CLI 的 `-d` 选项中关闭。下表左侧的名称仅在开启时存在，右侧的函数始终可用。

| 短名称 | 完整函数名 |
| --- | --- |
| `Co\run()` | `Swoole\Coroutine\run()` |
| `go()`, `Co\go()` | `Swoole\Coroutine\go()` |
| `defer()`, `Co\defer()` | `Swoole\Coroutine\defer()` |

### 创建协程

在 CLI 脚本中使用 `Co\run()` 启动协程容器，在容器内用 `go()` 创建子协程。

```php
<?php
Co\run(function () {
    go(function () {
        Co::sleep(0.01);
        echo "hello\n";
    });
});
```

### 通道操作

`chan` 和 `Co\Channel` 都指向 [Swoole\Coroutine\Channel](/coroutine/channel)。

```php
<?php
Co\run(function () {
    $channel = new chan(1);
    go(fn () => $channel->push('ready'));
    echo $channel->pop(), PHP_EOL;
});
```

### 延迟执行

`defer()` 注册的回调在当前协程退出时执行。下例先输出 `work`，再输出 `done`。

```php
<?php
Co\run(function () {
    defer(function () {
        echo "done\n";
    });
    echo "work\n";
});
```

## 短名称方法

从 `v4.6.3` 起，可以用 `use function` 导入命名空间中的 `go` 和 `defer`。即使关闭全局短名称，下例也可以直接运行。

```php
<?php
use function Swoole\Coroutine\defer;
use function Swoole\Coroutine\go;
use function Swoole\Coroutine\run;

run(function () {
    go(function () {
        defer(function () {
            echo "done\n";
        });
        echo "work\n";
    });
});
```

## 协程System API

在`4.4.4`版本中系统操作相关的协程`API`从`Swoole\Coroutine`类中，迁移到了`Swoole\Coroutine\System`类中。独立为一个新模块。为了向下兼容，底层依然保留了在`Coroutine`类之上的别名方法。

* 例如 `Swoole\Coroutine::sleep`对应`Swoole\Coroutine\System::sleep`
* 例如 `Swoole\Coroutine::readFile`对应`Swoole\Coroutine\System::readFile`

## 类短别名映射关系

以下是常用的协程类别名。`swoole.use_shortname` 不会注册 `swoole_server` 或 `swoole_client` 等旧式类名。在 6.3.3 中请使用 `Swoole\Server` 和 `Swoole\Client`。

| 短名称 | 完整类名 |
| --- | --- |
| `Co` | `Swoole\Coroutine` |
| `Co\System` | `Swoole\Coroutine\System` |
| `Co\Scheduler` | `Swoole\Coroutine\Scheduler` |
| `chan`, `Co\Channel` | `Swoole\Coroutine\Channel` |
| `Co\WaitGroup` | `Swoole\Coroutine\WaitGroup` |
| `Co\Socket` | `Swoole\Coroutine\Socket` |
| `Co\Client` | `Swoole\Coroutine\Client` |
| `Co\Http\Client` | `Swoole\Coroutine\Http\Client` |
| `Co\Http2\Client` | `Swoole\Coroutine\Http2\Client` |
| `Co\Http\Server` | `Swoole\Coroutine\Http\Server` |
| `Co\Server` | `Swoole\Coroutine\Server` |
| `Co\Server\Connection` | `Swoole\Coroutine\Server\Connection` |
