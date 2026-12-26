# Swoole\Server\Port

这里是对`Swoole\Server\Port`的详细介绍。

## 属性

### $host
返回监听的主机地址，该属性是一个`string`类型的字符串。

```php
Swoole\Server\Port->host
```

### $port
返回监听的主机端口，该属性是一个`int`类型的整数。

```php
Swoole\Server\Port->port
```

### $type
返回这组`server`类型。该属性是一个枚举，返回`SWOOLE_TCP`，`SWOOLE_TCP6`，`SWOOLE_UDP`，`SWOOLE_UDP6`，`SWOOLE_UNIX_DGRAM`，`SWOOLE_UNIX_STREAM`其中一个。

```php
Swoole\Server\Port->type
```

### $sock
返回监听的套接字，该属性是一个`int`类型的整数。

```php
Swoole\Server\Port->sock
```

### $ssl
返回是否开启`ssl`加密，该属性是一个`bool`类型。

```php
Swoole\Server\Port->ssl
```

### $setting
返回对该端口的设置，该属性是一个`array`的数组。

```php
Swoole\Server\Port->setting
```

### $connections
返回连接该端口的全部连接，该属性是一个迭代器。

```php
Swoole\Server\Port->connections
```

## 方法

### set()

在 [Server->start()](/server/methods?id=start) 前配置当前监听端口，成功返回 `true`。选项见 [Server 配置](/server/setting)。

```php
Swoole\Server\Port->set(array $settings): bool
```

`v6.3.1` 起，服务器启动后调用会抛出 `Swoole\Exception`（`SWOOLE_ERROR_INVALID_PARAMS`），原配置保持不变。线程模式的 Worker 是例外，可以注册本线程的 `package_length_func`。该分支返回 `false`，不会修改共享的端口配置。

### on() 

用于设置`Swoole\Server\Port`回调函数，使用方式与[Swoole\Server->on()](/server/methods?id=on)一样。

```php
Swoole\Server\Port->on(string $event_name, callable $callback): bool
```

### getCallback() 

返回设置的回调函数。

```php
Swoole\Server\Port->getCallback(string $event_name): \Closure|null
```

  * **参数**

    * `string $event_name`

      * 功能：回调事件名称
      * 默认值：无
      * 其它值：无

  * **返回值**

    * 返回回调函数表示操作成功，返回`null`表示不存在此回调函数。


### getSocket() 

将当前的套接字`fd`转化成php的`Socket`对象。

```php
Swoole\Server\Port->getSocket(): \Socket|false
```

  * **返回值**

    * 返回`Socket`对象表示操作成功，返回`false`表示操作失败。

!> 注意，只有在编译`Swoole`的过程中开启了`--enable-sockets`，该函数才能使用。
