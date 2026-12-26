# Supported versions

| Branch | PHP | Released | Active support ends | Security support ends |
| --- | --- | --- | --- | --- |
| 6.3.x | 8.2–8.5 | 2026-11-25 | 2027-11-25 | 2028-05-25 |
| 6.2.x | 8.2–8.5 | 2026-04-07 | 2027-04-07 | 2027-10-07 |
| 6.1.x | 8.1–8.4 | 2025-10-24 | 2026-10-24 | 2027-04-24 |

Active branches receive regular fixes. During security maintenance, releases address critical security issues only. Patch releases keep the same PHP range. Use a stable PHP release.

[Upstream support policy](https://github.com/swoole/swoole-src/blob/v6.3.3/docs/SUPPORTED.md) · [Migration guide](/version/v6.3)

## End of support

* Support has ended for 6.0.x, 5.1.x and earlier branches

## Version Features
- `v1.x` : Asynchronous callback mode
- `v2.x` : Coroutine based on `setjmp/longjmp`, single-stack coroutine implementation, still based on asynchronous callback implementation, switching `PHP` call stack after a callback event is triggered
- `v4.0-v4.3` : Dual-stack coroutine based on `boost context asm`, comprehensive coroutine kernel implementation, coroutine scheduler based on `EventLoop`
- `v4.4-v4.8` : Implemented `runtime coroutine hook`, automatically replaces synchronous blocking functions of PHP with asynchronous non-blocking mode for coroutines, making Swoole coroutines compatible with the vast majority of PHP libraries
- `v5.0` : Fully coroutine-enabled, removes non-coroutine modules; strongly typed, removes a lot of historical baggage; provides a new `swoole-cli` running mode
- `v5.1` : Coroutine support for `pdo_pgsql`, `pdo_oci`, `pdo_odbc`, `pdo_sqlite`; enhanced performance of `Http\Server`
- `v6.3` adds cancellation reasons, file transfer descriptors, thread results and automatic service registration
