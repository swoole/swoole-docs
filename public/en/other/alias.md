# Function Alias Summary

`SWOOLE_USE_SHORTNAME` is a boolean constant. With `swoole.use_shortname=Off` in `php.ini`, the constant still exists and evaluates to `false`. Check its value.

## Coroutine Short Name

`swoole.use_shortname` defaults to `On`. Disable it in `php.ini` or with the CLI `-d` option. The names on the left require short names to be enabled. The functions on the right work with either setting.

| Short name | Fully qualified function |
| --- | --- |
| `Co\run()` | `Swoole\Coroutine\run()` |
| `go()`, `Co\go()` | `Swoole\Coroutine\go()` |
| `defer()`, `Co\defer()` | `Swoole\Coroutine\defer()` |

### Create Coroutine

In a CLI script, start a coroutine container with `Co\run()` and create a child inside it with `go()`.

```php
<?php
Co\run(function () {
    go(function () {
        Co::sleep(0.01);
        echo "hello\n";
    });
});
```

### Channel Operations

Both `chan` and `Co\Channel` refer to [Swoole\Coroutine\Channel](/coroutine/channel).

```php
<?php
Co\run(function () {
    $channel = new chan(1);
    go(fn () => $channel->push('ready'));
    echo $channel->pop(), PHP_EOL;
});
```

### Deferred Execution

A callback registered with `defer()` runs when the current coroutine exits. This prints `work` followed by `done`.

```php
<?php
Co\run(function () {
    defer(function () {
        echo "done\n";
    });
    echo "work\n";
});
```

## Short Name Methods

Since `v4.6.3`, you can import the namespaced `go` and `defer` with `use function`. This works even with global short names disabled.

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

## Coroutine System API

In version `4.4.4`, coroutine APIs related to system operations have been moved from the `Swoole\Coroutine` class to the `Swoole\Coroutine\System` class, as a standalone new module. For backward compatibility, alias methods above the `Coroutine` class have been retained.

* For example, `Swoole\Coroutine::sleep` corresponds to `Swoole\Coroutine\System::sleep`
* For example, `Swoole\Coroutine::readFile` corresponds to `Swoole\Coroutine\System::readFile`

## Class Short Alias Mapping

These are common coroutine class aliases. `swoole.use_shortname` does not register legacy names such as `swoole_server` or `swoole_client`. Use `Swoole\Server` and `Swoole\Client` in 6.3.3.

| Short name | Fully qualified class |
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
