# SSH2

Build with `--with-swoole-ssh2` and `libssh2 >= 1.9.0`. These functions live in the global namespace. Use SSH2 sessions inside a coroutine.

## Check availability

```php
<?php
foreach (['ssh2_set_timeout', 'ssh2_keepalive_send', 'ssh2_hostkey', 'ssh2_send_signal'] as $name) {
    printf("%s: %s\n", $name, function_exists($name) ? 'yes' : 'no');
}
```

## Session timeouts and keepalives

These functions were added in `v6.3.0`. Pass the session resource returned by `ssh2_connect()` as `$session`.

```php
function ssh2_set_timeout($session, int $seconds, int $microseconds = 0): void
function ssh2_keepalive_config($session, bool $want_reply, int $interval): void
function ssh2_keepalive_send($session): int|false
function ssh2_hostkey($session): array|false
```

* `ssh2_set_timeout()` bounds session operations. Microseconds round up to milliseconds. Set both time values to zero to disable timeouts
* `ssh2_keepalive_config()` sets the idle interval in seconds and whether to request a reply. Zero disables keepalives
* Call `ssh2_keepalive_send()` periodically. It sends only when due and returns seconds until the next call or `false` on failure
* `ssh2_hostkey()` returns an array with the raw host key `key` and its `type`, or `false` on failure

## Compatibility

Pass a terminal name such as `'xterm'` for `$pty` in `ssh2_exec()`, or `null` for no pseudo-terminal. `ssh2_send_signal($channel, 'INT')` takes a signal name without the `SIG` prefix and returns a boolean. It requires `libssh2_channel_signal_ex`, usually from `libssh2 >= 1.11.0`. Check availability before calling it.

## Read the host key :id=hostkey-example

This example performs an SSH handshake and reads the host key type and length. Set `SSH_TEST_PORT` to the port of a local SSH test service. Reading a key does not verify the server’s identity.

```php
<?php
Swoole\Coroutine\run(function () {
    $port = (int) getenv('SSH_TEST_PORT');
    if ($port < 1 || $port > 65535) {
        throw new InvalidArgumentException('Set SSH_TEST_PORT first');
    }
    $session = ssh2_connect('127.0.0.1', $port);
    if ($session === false) {
        throw new RuntimeException('SSH handshake failed');
    }
    $hostKey = ssh2_hostkey($session);
    if ($hostKey === false) {
        throw new RuntimeException('Host key unavailable');
    }
    var_dump($hostKey['type'], strlen($hostKey['key']));
});
```
