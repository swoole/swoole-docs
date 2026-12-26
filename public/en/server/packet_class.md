# Swoole\Server\Packet

With [event_object](/server/setting?id=event_object) enabled, this object represents a datagram delivered to [onPacket](/server/events?id=onpacket). To reply over UDP, pass `address`, `port` and `server_socket` to [sendto()](/server/methods?id=sendto).

## Properties

### $server_socket

`int`. Descriptor of the server socket that received the datagram.

```php
Swoole\Server\Packet->server_socket
```

### $server_port

`int`. Local UDP port on the server.

```php
Swoole\Server\Packet->server_port
```

### $dispatch_time

`float`. Datagram dispatch timestamp in seconds.

```php
Swoole\Server\Packet->dispatch_time
```

### $address

`string`. Sender’s IPv4 or IPv6 address, or the sender’s socket path for Unix datagrams.

```php
Swoole\Server\Packet->address
```

### $port

`int`. Source UDP port. Unix datagrams have no network port and use `0`.

```php
Swoole\Server\Packet->port
```

### $data

`string`. Datagram payload, which can include binary data.

```php
Swoole\Server\Packet->data
```

!> Version 6.3.3 adds this property dynamically when receiving a datagram. PHP 8.3 with `E_ALL` reports `E_DEPRECATED`. If you do not need object mode, leave `event_object` set to `false` and read the payload from the second argument to [onPacket](/server/events?id=onpacket). See the [UDP example](/server/methods?id=sendto).
