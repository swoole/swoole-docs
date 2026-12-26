# MQTT 服务器

启用 [open_mqtt_protocol](/server/setting?id=open_mqtt_protocol) 后，Swoole 会按 MQTT 报文边界分包。[onReceive](/server/events?id=onreceive) 收到包含固定报头的完整报文。报头的 Remaining Length 字段占 1 到 4 字节，因此可变报头的起点并不固定。

这个教学示例只演示 MQTT 3.1.1 的 CONNECT 应答和 QoS 0 PUBLISH 读取。它省略了完整的连接校验、认证、订阅和会话管理。只在本机测试。

## 程序代码

保存为 `mqttServer.php`，运行 `php mqttServer.php`。

```php
<?php
$server = new Swoole\Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['open_mqtt_protocol' => true, 'worker_num' => 1]);
$server->on('receive', function ($server, $fd, $reactorId, $packet) {
    $header = ord($packet[0]);
    $offset = 1;
    do {
        if ($offset > 4 || !isset($packet[$offset])) {
            $server->close($fd);
            return;
        }
        $byte = ord($packet[$offset++]);
    } while ($byte & 0x80);

    $body = substr($packet, $offset);
    if ($header === 0x10 && str_starts_with($body, "\x00\x04MQTT\x04")) {
        $server->send($fd, "\x20\x02\x00\x00");
    } elseif (($header & 0xfe) === 0x30 && strlen($body) >= 2) {
        $size = unpack('n', $body)[1];
        if ($size === 0 || strlen($body) < 2 + $size) {
            $server->close($fd);
            return;
        }
        $topic = substr($body, 2, $size);
        $payload = substr($body, 2 + $size);
        echo $topic, ' ', $payload, PHP_EOL;
    } else {
        $server->close($fd);
    }
});
$server->start();
```

如果安装了 Mosquitto 客户端，可在另一个终端发布消息。服务器输出 `demo hello`。

```shell
mosquitto_pub -h 127.0.0.1 -p 9501 -V mqttv311 -q 0 -t demo -m hello
```
