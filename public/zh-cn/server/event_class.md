# Swoole\Server\Event

开启 [event_object](/server/setting?id=event_object) 后，[onConnect](/server/events?id=onconnect)、[onReceive](/server/events?id=onreceive) 和 [onClose](/server/events?id=onclose) 使用此对象描述流式连接事件。

## 属性

### $reactor_id

`int`。处理该事件的 Reactor 编号。

```php
Swoole\Server\Event->reactor_id
```

### $fd

`int`。连接的会话 ID，可传给 [send()](/server/methods?id=send) 或 [close()](/server/methods?id=close)。它与操作系统的文件描述符含义不同。

```php
Swoole\Server\Event->fd
```

### $dispatch_time

`float`。事件分发时间戳，单位为秒。连接建立或关闭事件中可能为 `0.0`。

```php
Swoole\Server\Event->dispatch_time
```

### $data

`?string`。`Receive` 事件收到的原始字节串。`Connect` 和 `Close` 事件中为 `null`。

```php
Swoole\Server\Event->data
```
