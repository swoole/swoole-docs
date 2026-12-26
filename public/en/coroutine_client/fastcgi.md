# FastCGI client migration

The PHP library bundled with Swoole 6.3.3 omits `Coroutine\FastCGI\Client`, `Coroutine\FastCGI\Proxy` and the associated request and response classes. Older examples using `Client::call()` or `Client->execute()` require a separate compatible implementation.

Check availability after loading your project's autoloader.

```php
var_dump(class_exists(\Swoole\Coroutine\FastCGI\Client::class));
```

If an HTTP gateway fronts PHP-FPM, use the [coroutine HTTP client](/coroutine_client/http_client) to access the gateway. The PHP-FPM FastCGI port cannot process HTTP requests directly.
