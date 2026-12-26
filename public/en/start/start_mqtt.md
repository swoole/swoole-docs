# MQTT server

With [open_mqtt_protocol](/server/setting?id=open_mqtt_protocol) enabled, Swoole delivers a complete MQTT packet, including its fixed header, to [onReceive](/server/events?id=onreceive). The Remaining Length field takes one to four bytes, so the variable header can start at different offsets.

This local MQTT 3.1.1 example acknowledges CONNECT and reads QoS 0 PUBLISH packets. It omits full connection validation, authentication, subscriptions and session management.

## Program code

Save as `mqttServer.php` and run `php mqttServer.php`.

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

If the Mosquitto client is installed, publish a message in a second terminal. The server prints `demo hello`.

```shell
mosquitto_pub -h 127.0.0.1 -p 9501 -V mqttv311 -q 0 -t demo -m hello
```
