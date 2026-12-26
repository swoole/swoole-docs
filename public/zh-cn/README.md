# Swoole 6.3

`Swoole` 为 `PHP` 提供协程、异步网络和多线程支持。这份手册以 [v6.3.3](https://github.com/swoole/swoole-src/tree/v6.3.3) 为准，支持 `PHP 8.2–8.5`。

## 从这里开始

* 第一次使用？[安装扩展](/environment)，然后[启动 HTTP 服务器](/start/start_http_server) 或[运行第一个协程](/start/coroutine)
* 从旧版升级？先看 [6.2 升级到 6.3](/version/v6.3)，再核对[不兼容改动](/version/bc)和[版本记录](/version/log)
* 需要同时处理多项工作？按场景选择[并发方式](/concurrency)和[同步工具](/synchronization)

## 运行示例

将代码保存为 `hello.php`，执行 `php hello.php`。两个协程分别等待定时器，先到期的协程先输出。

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

## API 速查

* [协程](/coroutine/coroutine) · [系统调用](/coroutine/system) · [Runtime Hook](/runtime) · [定时器](/timer)
* [Server](/server/methods) · [HTTP](/http_server) · [WebSocket](/websocket_server) · [Socket](/coroutine_client/socket) · [HTTP Client](/coroutine_client/http_client)
* [Thread](/thread/info) · [Process](/process/process) · [Table](/memory/table) · [Channel](/coroutine/channel)

## Swoole类图

!>可以直接点击链接到对应的文档页

[//]: # (https://naotu.baidu.com/file/bd9d2ba7dfae326e6976f0c53f88b18c)

<embed src="/_images/swoole_class.svg" type="image/svg+xml" alt="Swoole架构图" />

## 官方网站

* [Swoole官网](//www.swoole.com)
* [商业产品与支持](//business.swoole.com)

## 项目地址

* [GitHub](//github.com/swoole/swoole-src) **（支持请点Star）**
* [码云](//gitee.com/swoole/swoole)
* [PECL](//pecl.php.net/package/swoole)

## 开发工具

* [IDE Helper](https://github.com/swoole/ide-helper)
* [Yasd](https://github.com/swoole/yasd)
* [debugger](https://github.com/swoole/debugger)

## 版权信息

本文档所有内容，包括所有文字、图片和音视频资料，版权均属 **上海识沃网络科技有限公司** 所有，任何媒体、网站或个人可以以外链的形式引用，但未经协议授权不得以任何形式复制发布/发表。

## 文档发起者

* 杨才 [GitHub](https://github.com/TTSimple)
* 郭新华 [Weibo](https://www.weibo.com/u/2661945152)
* [鲁飞](https://github.com/sy-records) [微信公众号](http://go.qq52o.me/a/mp)

## 问题反馈

请通过 [Issue](https://github.com/swoole/docs/issues/new) 提交文档问题，附上页面地址、Swoole 版本及复现步骤。文档由维护团队更新，不接受外部 Pull Request。
