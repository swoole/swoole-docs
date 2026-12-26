# FastCGI 客户端迁移

Swoole 6.3.3 随扩展加载的 PHP 库不包含 `Coroutine\FastCGI\Client`、`Coroutine\FastCGI\Proxy` 和对应的请求、响应类。旧示例中的 `Client::call()` 和 `Client->execute()` 需要项目另行提供兼容实现。

在项目加载自动加载器后检查实际可用的类。

```php
var_dump(class_exists(\Swoole\Coroutine\FastCGI\Client::class));
```

如果 PHP-FPM 前已有 HTTP 网关，可用 [协程 HTTP 客户端](/coroutine_client/http_client) 访问网关。PHP-FPM 的 FastCGI 端口不能直接接收 HTTP 请求。
