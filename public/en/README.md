# Swoole 6.3

Swoole brings coroutines, asynchronous networking and threads to PHP. This manual covers [v6.3.3](https://github.com/swoole/swoole-src/tree/v6.3.3) with PHP 8.2–8.5.

## Start here

* New to Swoole? [Install the extension](/environment), then [start an HTTP server](/start/start_http_server) or [run a coroutine](/start/coroutine)
* Upgrading? Read [Migrating from 6.2 to 6.3](/version/v6.3), [incompatible changes](/version/bc) and the [release notes](/version/log)
* Running several tasks? Choose a [concurrency model](/concurrency) and a [synchronization primitive](/synchronization)

## Run an example

Save this as `hello.php` and run `php hello.php`. Each coroutine waits on a timer. The shorter timer fires first.

```php
<?php
Swoole\Coroutine\run(function () {
    Swoole\Coroutine::create(function () {
        Swoole\Coroutine::sleep(0.05);
        echo "world\n";
    });
    Swoole\Coroutine::sleep(0.01);
    echo "hello\n";
});
```

```text
hello
world
```

## API reference

* [Coroutines](/coroutine/coroutine) · [System calls](/coroutine/system) · [Runtime hooks](/runtime) · [Timers](/timer)
* [Server](/server/methods) · [HTTP](/http_server) · [WebSocket](/websocket_server) · [Socket](/coroutine_client/socket) · [HTTP Client](/coroutine_client/http_client)
* [Thread](/thread/info) · [Process](/process/process) · [Table](/memory/table) · [Channel](/coroutine/channel)

## Swoole Class Diagram

!>Click the link directly to the corresponding documentation page

[//]: # (https://naotu.baidu.com/file/bd9d2ba7dfae326e6976f0c53f88b18c)

<embed src="/_images/swoole_class.svg" type="image/svg+xml" alt="Swoole Architecture Diagram" />

## Official Website

* [Swoole Official Website](//www.swoole.com)
* [Commercial Products and Support](//business.swoole.com)
* [Swoole Q&A](//wenda.swoole.com)

## Project Links

* [GitHub](//github.com/swoole/swoole-src) **(Please Star to support)**
* [Gitee](//gitee.com/swoole/swoole)
* [Pecl](//pecl.php.net/package/swoole)

## Development Tools

* [IDE Helper](https://github.com/swoole/ide-helper)
* [Yasd](https://github.com/swoole/yasd)
* [debugger](https://github.com/swoole/debugger)
* [sdebug](https://github.com/swoole/sdebug)

## Copyright Information

All content in this document, including all text, images, and audiovisual materials, are copyrighted by **Shanghai SWO Network Technology Co., Ltd**. Any media, website, or individual can quote in the form of external links, but may not copy or publish in any form without authorization.

## Document Initiators

* Yang Cai [GitHub](https://github.com/TTSimple)
* Guo Xinhua [Weibo](https://www.weibo.com/u/2661945152)
* [Lu Fei](https://github.com/sy-records) [Weixin Official Account](http://go.qq52o.me/a/mp)

## Feedback

[Report a documentation issue](https://github.com/swoole/docs/issues/new) with the page URL, Swoole version and reproduction steps. The maintainers update this manual directly. External pull requests are closed without merging.
