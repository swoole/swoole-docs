# Swoole\Server\Port

Here is a detailed introduction to `Swoole\Server\Port`.

## Properties

### $host
Returns the host address being listened on, this property is a `string` type.

```php
Swoole\Server\Port->host
```

### $port
Returns the host port being listened on, this property is an `int` type.

```php
Swoole\Server\Port->port
```

### $type
Returns the type of this `server`. This property is an enumeration, and it returns one of `SWOOLE_TCP`, `SWOOLE_TCP6`, `SWOOLE_UDP`, `SWOOLE_UDP6`, `SWOOLE_UNIX_DGRAM`, `SWOOLE_UNIX_STREAM`.

```php
Swoole\Server\Port->type
```

### $sock
Returns the socket being listened on, this property is an `int` type.

```php
Swoole\Server\Port->sock
```

### $ssl
Returns whether SSL encryption is enabled, this property is a `bool` type.

```php
Swoole\Server\Port->ssl
```

### $setting
Returns the settings for this port, this property is an `array`.

```php
Swoole\Server\Port->setting
```

### $connections
Returns all connections to this port, this property is an iterator.

```php
Swoole\Server\Port->connections
```

## Methods

### set()

Configure the listening port before calling [Server->start()](/server/methods?id=start). Returns `true` on success. See [server settings](/server/setting) for available options.

```php
Swoole\Server\Port->set(array $settings): bool
```

Since `v6.3.1`, calling this method after startup throws `Swoole\Exception` with code `SWOOLE_ERROR_INVALID_PARAMS` and leaves the settings unchanged. A worker thread may still register its local `package_length_func`. This path returns `false` and does not change the shared port settings.

### on()

Used to set callback functions for `Swoole\Server\Port`, usage is the same as [Swoole\Server->on()](/server/methods?id=on).

```php
Swoole\Server\Port->on(string $event_name, callable $callback): bool
```

### getCallback()

Returns the set callback function.

```php
Swoole\Server\Port->getCallback(string $event_name): \Closure|null
```

  * **Parameters**

    * `string $event_name`

      * Function: Name of the callback event
      * Default Value: None
      * Other Values: None

  * **Return Value**

    * Returns the callback function if successful, returns `null` if the callback function does not exist.


### getSocket()

Converts the current socket `fd` into a PHP `Socket` object.

```php
Swoole\Server\Port->getSocket(): \Socket|false
```

  * **Return Value**

    * Returns a `Socket` object if successful, returns `false` if unsuccessful.

!> Note that this function can only be used if the `--enable-sockets` flag was enabled during the compilation of Swoole.
