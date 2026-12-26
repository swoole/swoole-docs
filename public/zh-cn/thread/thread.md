# Swoole\Thread <!-- {docsify-ignore-all} -->

从 `v6.0` 起，可以在同一进程中创建多个 PHP 线程。PHP 需使用 `--enable-zts` 编译，Swoole 需启用 `--enable-swoole-thread`。

## 查看是否开启线程支持

```shell
php -v
php --ri swoole
```

确认 PHP 版本信息包含 `ZTS`，Swoole 输出包含 `thread => enabled`。

## 资源隔离

每个线程独立运行 PHP 请求。子线程需要重新加载文件、注册自动加载器并初始化全局变量、静态变量和请求级配置。线程间传递数据请参阅[参数传递](/thread/transfer)。

* 在主线程中调用 `swoole_async_set()`、`Runtime::enableCoroutine()` 和 `Runtime::setHookFlags()`。多线程模式下，开启 Hook 后无法关闭
* 仅主线程可以用 `Process::signal()` 或 `Coroutine\System::waitSignal()` 监听信号，异步服务器也应从主线程启动
* 主线程退出前等待所有子线程结束。仍有活动线程时退出会触发致命错误，退出状态码为 `200`

## 创建多线程

将以下代码保存为 PHP 文件并用 CLI 运行。主线程的 `getArguments()` 返回 `null`。从 `v6.3.0` 起也支持[内置函数入口和线程返回值](/thread/info?id=getresult)。

```php
<?php
use Swoole\Thread;

if (!Thread::getInfo()['is_main_thread']) {
    $args = Thread::getArguments();
    echo "Worker {$args[0]}\n";
    return;
}

$threads = [];
for ($i = 0; $i < 4; $i++) {
    $threads[] = new Thread(__FILE__, $i);
}
foreach ($threads as $thread) {
    $thread->join();
}
```

各线程的输出顺序不固定。

`isAlive()` 检查线程是否正在运行，`joinable()` 检查能否等待它结束。`detach()` 后无法再调用 `join()`。完整的方法和常量见 [Thread API](/thread/info)。

### 线程与异步服务端 :id=thread-server

`SWOOLE_THREAD` 使用线程运行 Worker、Task Worker 和用户进程。通过 [bootstrap](/server/setting?id=bootstrap) 指定线程入口，用 [init_arguments](/server/setting?id=init_arguments) 传入共享对象。`addProcess()` 不支持重定向标准输入输出。

```php
<?php
use Swoole\Http\Server;
use Swoole\Thread;
use Swoole\Thread\Map;

$http = new Server('127.0.0.1', 9503, SWOOLE_THREAD);
$http->set([
    'worker_num' => 2,
    'bootstrap' => __FILE__,
    'init_arguments' => static fn () => [new Map(['requests' => 0])],
]);
$http->on('request', function ($request, $response) {
    [$counts] = Thread::getArguments();
    $response->end((string) $counts->incr('requests'));
});
$http->start();
```
