# Swoole\Server\Packet

开启 [event_object](/server/setting?id=event_object) 后，此对象表示[onPacket](/server/events?id=onpacket) 收到的数据报。回复 UDP 时，将 `address`、`port` 和 `server_socket` 传给 [sendto()](/server/methods?id=sendto)。

## 属性

### $server_socket

`int`。接收数据报的服务端套接字描述符。

```php
Swoole\Server\Packet->server_socket
```

### $server_port

`int`。服务端的本地 UDP 端口。

```php
Swoole\Server\Packet->server_port
```

### $dispatch_time

`float`。数据报分发时间戳，单位为秒。

```php
Swoole\Server\Packet->dispatch_time
```

### $address

`string`。发送方的 IPv4 或 IPv6 地址。Unix 数据报使用发送方的套接字路径。

```php
Swoole\Server\Packet->address
```

### $port

`int`。发送方的 UDP 源端口。Unix 数据报没有网络端口，此值为 `0`。

```php
Swoole\Server\Packet->port
```

### $data

`string`。数据报正文，可以包含二进制数据。

```php
Swoole\Server\Packet->data
```

!> 6.3.3 接收数据报时动态添加此属性。PHP 8.3 开启 `E_ALL` 时会报告 `E_DEPRECATED`。若无需对象模式，保持 `event_object` 为 `false`，直接从 [onPacket](/server/events?id=onpacket) 的第二个参数读取正文，参见 [UDP 示例](/server/methods?id=sendto)。
