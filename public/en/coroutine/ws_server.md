# WebSocket Server

?> A fully coroutine-based WebSocket server implementation, inheriting from [Coroutine\Http\Server](/coroutine/http_server). It provides underlying support for the `WebSocket` protocol, without going into details here, just highlighting the differences.

!> This section is available after v4.4.13.
## Complete Example

```php
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\CloseFrame;
use Swoole\Coroutine\Http\Server;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Server('127.0.0.1', 9502, false);
    $server->handle('/websocket', function (Request $request, Response $ws) {
        $ws->upgrade();
        while (true) {
            $frame = $ws->recv();
            if ($frame === '') {
                $ws->close();
                break;
            } else if ($frame === false) {
                echo 'errorCode: ' . swoole_last_error() . "\n";
                $ws->close();
                break;
            } else {
                if ($frame->data == 'close' || get_class($frame) === CloseFrame::class) {
                    $ws->close();
                    break;
                }
                $ws->push("Hello {$frame->data}!");
                $ws->push("How are you, {$frame->data}?");
            }
        }
    });

    $server->handle('/', function (Request $request, Response $response) {
        $response->end(<<<HTML
    <h1>Swoole WebSocket Server</h1>
    <script>
var wsServer = 'ws://127.0.0.1:9502/websocket';
var websocket = new WebSocket(wsServer);
websocket.onopen = function (evt) {
    console.log("Connected to WebSocket server.");
    websocket.send('hello');
};

websocket.onclose = function (evt) {
    console.log("Disconnected");
};

websocket.onmessage = function (evt) {
    console.log('Retrieved data from server: ' + evt.data);
};

websocket.onerror = function (evt, e) {
    console.log('Error occured: ' + evt.data);
};
</script>
HTML
        );
    });

    $server->start();
});
```
### Batch Send Example

```php
use Swoole\Http\Request;
use Swoole\Http\Response;
use Swoole\WebSocket\CloseFrame;
use Swoole\Coroutine\Http\Server;
use function Swoole\Coroutine\run;

run(function () {
    $server = new Server('127.0.0.1', 9502, false);
    $server->handle('/websocket', function (Request $request, Response $ws) {
        $ws->upgrade();
        global $wsObjects;
        $objectId = spl_object_id($ws);
        $wsObjects[$objectId] = $ws;
        while (true) {
            $frame = $ws->recv();
            if ($frame === '') {
                unset($wsObjects[$objectId]);
                $ws->close();
                break;
            } else if ($frame === false) {
                unset($wsObjects[$objectId]);
                echo 'errorCode: ' . swoole_last_error() . "\n";
                $ws->close();
                break;
            } else {
                if ($frame->data == 'close' || get_class($frame) === CloseFrame::class) {
                    unset($wsObjects[$objectId]);
                    $ws->close();
                    break;
                }
                foreach ($wsObjects as $obj) {
                    $obj->push("Server: {$frame->data}");
                }
            }
        }
    });
    $server->start();
});
```
## Processing Flow

* `$ws->upgrade()`: Send a WebSocket handshake message to the client
* Use a `while(true)` loop to handle message receiving and sending
* `$ws->recv()`: Receive WebSocket message frames
* `$ws->push()`: Send data frames to the peer
* `$ws->close()`: Close the connection

!> `$ws` is an object of type `Swoole\Http\Response`. Refer to the following section for specific usage methods of each function.
## Methods
### upgrade()

Sends a successful `WebSocket` handshake message.

!> Do not use this method in servers that follow an [asynchronous style](/http_server).

```php
Swoole\Http\Response->upgrade(): bool
```
### recv()

```php
Swoole\Http\Response->recv(float $timeout = 0): Swoole\WebSocket\Frame|false|string
```

Receive a frame after a successful `upgrade()`. `$timeout` is in seconds. A message returns a `Frame`, a peer closing the connection can return an empty string, and read failure returns `false`. Check the type before reading `data`.

```php
while (($frame = $response->recv(30.0)) instanceof Swoole\WebSocket\Frame) {
    if (!$response->push($frame->data, $frame->opcode)) {
        break;
    }
}
$response->close();
```

### push()

```php
Swoole\Http\Response->push(Swoole\WebSocket\Frame|string $data, int $opcode = SWOOLE_WEBSOCKET_OPCODE_TEXT, int $flags = SWOOLE_WEBSOCKET_FLAG_FIN): bool
```

Send a frame after the handshake. `$flags` is a bitmask with `SWOOLE_WEBSOCKET_FLAG_FIN` set by default. Returns `true` on success or `false` on failure. See [WebSocket Server](/websocket_server?id=push) for frame types.

### ping()

```php
Swoole\Http\Response->ping(string $data = ''): bool
```

Send a Ping frame after the handshake. Returns `true` on success or `false` if the connection is closed or sending fails.

### disconnect()

```php
Swoole\Http\Response->disconnect(int $code = SWOOLE_WEBSOCKET_CLOSE_NORMAL, string $reason = ""): bool
```

Send a Close frame and disconnect the WebSocket. The default `$code` is `1000`. Supply an optional `$reason`. Returns `true` on success or `false` on failure.

### close()

Close the `WebSocket` connection.

!> Do not use this method in servers with an [asynchronous style](/http_server). In versions before v4.4.15, there may be a `Warning`, which can be ignored.

```php
Swoole\Http\Response->close(): bool
```
