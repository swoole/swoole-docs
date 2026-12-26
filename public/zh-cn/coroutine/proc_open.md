# 协程进程管理

由于在协程空间内`fork`进程会带着其他协程上下文，因此底层禁止了在`Coroutine`中使用`Process`模块。可以使用

* 用 [System::exec()](/coroutine/system?id=exec) 运行命令并获取退出状态和输出
* `Runtime Hook`+`proc_open`实现父子进程交互通信

## 使用示例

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
