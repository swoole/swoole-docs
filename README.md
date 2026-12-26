# Swoole 6.3 documentation

[简体中文](public/zh-cn/README.md) · [English](public/en/README.md)

本仓库维护简体中文和英文手册。请通过 [Issue](https://github.com/swoole/docs/issues/new) 反馈文档问题，附上页面地址和版本信息。文档由维护团队更新，不接受外部 Pull Request。

The maintainers update the Chinese and English manuals directly. Please [report issues](https://github.com/swoole/docs/issues/new) with the page URL and Swoole version. We do not accept external pull requests.

## Local preview

Serve `public` as the web root. The site uses the bundled Docsify assets and the hand-written sidebars.

```shell
php -S 127.0.0.1:8080 -t public
```

Open [Chinese](http://127.0.0.1:8080/zh-cn/) or [English](http://127.0.0.1:8080/en/). After changing the page template or language menu, regenerate both entry points with `php bin/gen-index.php`.

Run `npm run check` with Node.js to check both sidebars, language menus and code fences.

## Maintenance

Follow [rule.md](rule.md). Verify signatures against [the v6.3.3 stubs](https://github.com/swoole/swoole-src/tree/v6.3.3/ext-src/stubs), behavior against the implementation and PHPT tests, and support dates against [SUPPORTED.md](https://github.com/swoole/swoole-src/blob/v6.3.3/docs/SUPPORTED.md). Update both languages together.
