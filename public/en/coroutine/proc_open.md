# Coroutine Process Management

Because forking a process within a coroutine space will bring along other coroutine contexts, the underlying layer prohibits using the `Process` module in the `Coroutine`. You can use:

* Run a command with [System::exec()](/coroutine/system?id=exec) to get its exit status and output
* `Runtime Hook` + `proc_open` for parent-child process communication

## Usage Example

### main.php

```php
<?php
Swoole\Runtime::enableCoroutine(SWOOLE_HOOK_ALL);
Swoole\Coroutine\run(function () {
    $process = proc_open([PHP_BINARY, __DIR__ . '/read_stdin.php'], [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
    ], $pipes);
    if (!is_resource($process)) {
        throw new RuntimeException('proc_open failed');
    }
    for ($i = 0; $i < 10; $i++) {
        fwrite($pipes[0], "hello #$i\n");
        echo fgets($pipes[1]);
    }
    fclose($pipes[0]);
    fclose($pipes[1]);
    proc_close($process);
});
```

### read_stdin.php

```php
<?php
while (($line = fgets(STDIN)) !== false) {
    echo $line;
}
```
