# 数据类型
这里列出了可以在线程间传递和共享的数据类型。

## 基础类型
`null/bool/int/float` 类型变量，内存尺寸小于 `16 Bytes`，作为值进行传递。

## 字符串
对字符串进行**内存拷贝**，存储到 `ArrayList`、`Queue`、`Map`。

## Socket 资源

### 支持的类型列表
- `Co\Socket`
- `PHP Stream`
- `PHP Socket(ext-sockets)`，需开启 `--enable-sockets` 编译参数

### 不支持的类型
- `Swoole\Client`
- `Swoole\Server`
- `Swoole\Coroutine\Client`
- `Swoole\Coroutine\Http\Client`
- `pdo` 连接
- `redis` 连接
- 其他的特殊 `Socket` 资源类型

### 资源复制

传递支持的套接字时，Swoole 会复制文件描述符。每个线程可以单独关闭自己的描述符。它们仍指向同一条连接，共享接收队列。一个线程读走的数据，其他线程无法再次读取。

`shutdown()`、`stream_socket_shutdown()` 或 `socket_shutdown()` 关闭指定的通信方向，影响该连接的所有副本。

## 数组

将数组作为元素写入 `Map`、`ArrayList` 或 `Queue` 时，按 `array_is_list()` 的结果转换。键从 `0` 开始连续递增时转为 `ArrayList`，其他情况转为 `Map`。内层数组按相同规则处理。递归引用会触发 `ValueError`。

```php
<?php
use Swoole\Thread\ArrayList;
use Swoole\Thread\Map;

$map = new Map();
$map['list'] = ['first', 'second'];
$map['sparse'] = [2 => 'third'];
var_dump($map['list'] instanceof ArrayList);
var_dump($map['sparse'] instanceof Map);
```

`toArray()` 只将当前容器转换为 PHP 数组。嵌套的线程容器仍是对象，需要分别调用 `toArray()`。

## 对象

### 线程资源对象

`Thread\Lock`、`Thread\Atomic`、`Thread\Atomic\Long`、`Thread\Barrier`、`Thread\ArrayList`、`Thread\Map` 和 `Thread\Queue` 可共享底层资源。把它们传给子线程或存入容器时，其他持有者可以看到对该资源的修改。`Thread` 实例本身只能在创建它的线程中使用。

```php
<?php
use Swoole\Thread\Atomic;
use Swoole\Thread\Map;

$counter = new Atomic(1);
$map = new Map();
$map['counter'] = $counter;
$map['counter']->add();
unset($map['counter']);
echo $counter->get(), PHP_EOL;
```

删除容器中的引用后，`$counter` 仍可使用，示例输出 `2`。

### 普通 PHP 对象
将在写入时自动序列化，读取时反序列化。请注意若对象包含不可序列化类型，将会抛出异常。
