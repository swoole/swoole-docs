# Swoole\Server\PipeMessage

With [event_object](/server/setting?id=event_object) enabled, this object represents an inter-process message delivered to [onPipeMessage](/server/events?id=onpipemessage).

## Properties

### $source_worker_id

`int`. Worker ID of the sender.

```php
Swoole\Server\PipeMessage->source_worker_id
```

### $worker_id

`int`. Same value as `source_worker_id`. Use `$server->worker_id` for the receiver’s ID.

```php
Swoole\Server\PipeMessage->worker_id
```

### $dispatch_time

`float`. Message dispatch timestamp in seconds.

```php
Swoole\Server\PipeMessage->dispatch_time
```

### $data

`mixed`. Value passed to [sendMessage()](/server/methods?id=sendmessage). It can be a string, an array or a serializable object.

```php
Swoole\Server\PipeMessage->data
```
