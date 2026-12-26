# Swoole\Server\PipeMessage

开启 [event_object](/server/setting?id=event_object) 后，此对象表示[onPipeMessage](/server/events?id=onpipemessage) 收到的进程间消息。

## 属性

### $source_worker_id

`int`。发送消息的 Worker 编号。

```php
Swoole\Server\PipeMessage->source_worker_id
```

### $worker_id

`int`。与 `source_worker_id` 相同。接收方的编号可通过 `$server->worker_id` 获取。

```php
Swoole\Server\PipeMessage->worker_id
```

### $dispatch_time

`float`。消息分发时间戳，单位为秒。

```php
Swoole\Server\PipeMessage->dispatch_time
```

### $data

`mixed`。[sendMessage()](/server/methods?id=sendmessage) 传递的数据。除字符串外，也可以是数组或可序列化的对象。

```php
Swoole\Server\PipeMessage->data
```
