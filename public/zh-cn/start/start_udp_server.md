# UDP 服务器

## 程序代码

请将以下代码写入udpServer.php。

```php
<?php
$server = new Swoole\Server('127.0.0.1', 9502, SWOOLE_PROCESS, SWOOLE_SOCK_UDP);
$server->set(['worker_num' => 1]);
$server->on('packet', function ($server, $data, $peer) {
    $server->sendto($peer['address'], $peer['port'], "Server: {$data}");
});
$server->start();
```

UDP服务器与TCP服务器不同，UDP没有连接的概念。启动Server后，客户端无需Connect，直接可以向Server监听的9502端口发送数据包。对应的事件为onPacket。

* `$peer`是客户端的相关信息，是一个数组，有客户端的IP和端口等内容。
* 调用 `$server->sendto` 方法向客户端发送数据。
!> Docker 默认使用 TCP 协议来通信，如果你需要使用 UDP 协议，你需要通过配置 Docker 网络来实现。  
```shell
docker run -p 9502:9502/udp <image-name>
```

## 启动服务

```shell
php udpServer.php
```

UDP服务器可以使用 `netcat -u` 来连接测试。

```shell
netcat -u 127.0.0.1 9502
hello
Server: hello
```
