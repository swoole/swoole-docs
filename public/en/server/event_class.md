# Swoole\Server\Event

With [event_object](/server/setting?id=event_object) enabled, [onConnect](/server/events?id=onconnect), [onReceive](/server/events?id=onreceive) and [onClose](/server/events?id=onclose) use this object for stream connection events.

## Properties

### $reactor_id

`int`. ID of the reactor that handled the event.

```php
Swoole\Server\Event->reactor_id
```

### $fd

`int`. Connection session ID for [send()](/server/methods?id=send) or [close()](/server/methods?id=close). This is distinct from the operating system file descriptor.

```php
Swoole\Server\Event->fd
```

### $dispatch_time

`float`. Event dispatch timestamp in seconds. It can be `0.0` for connection and close events.

```php
Swoole\Server\Event->dispatch_time
```

### $data

`?string`. Bytes received in a `Receive` event. This is `null` for `Connect` and `Close`.

```php
Swoole\Server\Event->data
```
