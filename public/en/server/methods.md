# Methods
## __construct()

Create a server in CLI mode and bind its first listening address. Call [start()](/server/methods?id=start) to process events.

```php
Swoole\Server->__construct(string $host, int $port = 0, int $mode = SWOOLE_BASE, int $sock_type = SWOOLE_SOCK_TCP)
```

* Pass `$host` explicitly. Use `127.0.0.1` for loopback, `0.0.0.0` for all IPv4 interfaces or a file path for a Unix domain socket
* Set `$port` to `0` to let the OS assign a port and read it from `$server->port`. Unix domain sockets ignore the port
* `$mode` defaults to [SWOOLE_BASE](/learn?id=swoole_base). Other modes are [SWOOLE_PROCESS](/learn?id=swoole_process) and, with thread support, [SWOOLE_THREAD](/thread/thread?id=thread-server)
* `$sock_type` accepts `SWOOLE_SOCK_TCP`, `SWOOLE_SOCK_TCP6`, `SWOOLE_SOCK_UDP`, `SWOOLE_SOCK_UDP6`, `SWOOLE_UNIX_STREAM` or `SWOOLE_UNIX_DGRAM`. When adding `| SWOOLE_SSL`, configure the [certificate and key](/server/setting?id=ssl_cert_file)

Add a second TCP port to the same server. On success, `addListener()` returns the listening port object.

```php
$server = new Swoole\Server('127.0.0.1', 9501);
$port = $server->addListener('127.0.0.1', 0, SWOOLE_SOCK_TCP);
if ($port !== false) {
    echo $port->port, PHP_EOL;
}
```

## set()

Used to set various parameters at runtime. After the server starts, you can access the parameters array set by `Server->set` method through `$serv->setting`.

```php
Swoole\Server->set(array $settings): bool
```

!> `Server->set` must be called before `Server->start`. For the specific meaning of each configuration, please refer to [this section](/server/setting).

  * **Example**

```php
$server->set(array(
    'reactor_num'   => 2,     // number of threads
    'worker_num'    => 4,     // number of processes
    'backlog'       => 128,   // set the length of the listen queue
    'max_request'   => 50,    // maximum number of requests per process
    'dispatch_mode' => 1,     // data packet dispatch strategy
));
```
## on()

Register event callback functions for `Server`.

```php
Swoole\Server->on(string $event_name, callable $callback): bool
```

!> Calling the `on` method multiple times will override the previous setting.

!> Starting from PHP 8.2, if `$event_name` is not an event specified by `Swoole`, PHP 8.2 will throw a warning because PHP 8.2 does not support directly setting dynamic properties.

  * **Parameters**

    * `string $event_name`
    
      * Description: Callback event name
      * Default: None
      * Other values: None

      !> Case-insensitive. For a list of available event callbacks, refer to [this section](/server/events). Do not add `on` in the event name string.

    * `callable $callback`

      * Description: Callback function
      * Default: None
      * Other values: None

      !> Can be a string of a function name, a class static method, an object method array, or an anonymous function. Refer to [this section](/learn?id=four-ways-to-set-callback-functions) for more details.
  
  * **Return Value**

    * Returns `true` if the operation is successful, `false` if the operation fails.

  * **Example**

```php
$server = new Swoole\Server('127.0.0.1', 9501);
$server->set(['worker_num' => 1]);
$server->on('connect', function ($server, $fd){
    echo "Client:Connect.\n";
});
$server->on('receive', function ($server, $fd, $reactor_id, $data) {
    $server->send($fd, 'Swoole: '.$data);
    $server->close($fd);
});
$server->on('close', function ($server, $fd) {
    echo "Client: Close.\n";
});
$server->start();
```
## addListener()

Add a listening port. In your business code, you can call [Swoole\Server->getClientInfo](/server/methods?id=getclientinfo) to find out from which port a connection originates.

```php
Swoole\Server->addListener(string $host, int $port, int $sock_type): false|Swoole\Server\Port
```

!> Listening on ports below `1024` requires `root` permission. 
If the main server is using the WebSocket or HTTP protocol, any newly added TCP port will inherit the protocol settings from the main server by default. You must call the `set` method separately to set a new protocol in order to use the new protocol. [See detailed explanation](/server/port). 
You can click [here](/server/server_port) to see detailed information about `Swoole\Server\Port`.

  * **Parameters**

    * `string $host`

      * Function: Same as the `$host` in `__construct()`
      * Default value: Same as the `$host` in `__construct()`
      * Other values: Same as the `$host` in `__construct()`

    * `int $port`

      * Function: Same as the `$port` in `__construct()`
      * Default value: Same as the `$port` in `__construct()`
      * Other values: Same as the `$port` in `__construct()`

    * `int $sock_type`

      * Function: Same as the `$sock_type` in `__construct()`
      * Default value: Same as the `$sock_type` in `__construct()`
      * Other values: Same as the `$sock_type` in `__construct()`
  
  * **Return Value**

    * Returning `Swoole\Server\Port` indicates a successful operation, returning `false` indicates a failed operation.

!> - For `Unix Socket` mode, the `$host` parameter must be a valid file path, and the `$port` parameter is ignored.  
- In `Unix Socket` mode, the client `$fd` will no longer be a number but a string representing a file path.  
- On `Linux` systems, after listening on an `IPv6` port, you can still connect using an `IPv4` address.
## listen()

This method is an alias for `addlistener`.

```php
Swoole\Server->listen(string $host, int $port, int $sock_type): false|Swoole\Server\Port
```
## addProcess()

Register a [user process](/process/process) before `Server->start()`. Returns the assigned worker ID on success or `false` on failure. The server starts the process automatically. Read the system PID from `$process->pid` after startup.

```php
Swoole\Server->addProcess(Swoole\Process $process): int|false
```

* In `SWOOLE_PROCESS` mode the manager supervises user processes and normally restarts them when they exit. Use a message loop or timer for long-running work.
* [reload()](/server/methods?id=reload) leaves user processes running. Server shutdown sends `SIGTERM`. User processes do not trigger `onWorkerStop`.
* Workers and task workers can communicate with the user process over its pipe. A user process can call `sendMessage()`, but cannot call `task()` or `taskwait()`.

The example explicitly selects `SWOOLE_PROCESS` so the user process can broadcast to all TCP connections. In the default `SWOOLE_BASE` mode individual workers own their connections. Even when the user process can enumerate connection IDs, it cannot rely on them to send directly to all clients.

```php
<?php
use Swoole\Process;
use Swoole\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 2]);
$process = new Process(function (Process $process) use ($server) {
    $pipe = $process->exportSocket();
    while (($message = $pipe->recv()) !== false && $message !== '') {
        foreach ($server->connections as $fd) {
            $server->send($fd, $message);
        }
    }
}, false, SOCK_DGRAM, true);

$server->addProcess($process);
$server->on('receive', function (Server $server, int $fd, int $reactorId, string $data) use ($process) {
    $process->write($data);
});
$server->start();
```

Run `nc 127.0.0.1 9501` in two terminals. Once both clients are connected, send a short line from either terminal. Both clients receive it.

## start()

Start the server and listen on all TCP/UDP ports.

```php
Swoole\Server->start(): bool
```

!> Tip: The example below is based on the [SWOOLE_PROCESS](/learn?id=swoole_process) mode

  * **Tips**

    - After successful startup, `worker_num+2` processes will be created: the `Master` process, the `Manager` process, and `serv->worker_num` `Worker` processes.
    - If startup fails, it will immediately return `false`.
    - After successful startup, it will enter the event loop, waiting for client connection requests. Code after the `start` method will not be executed.
    - When the server is closed, the `start` function will return `true` and continue with the execution.
    - Setting `task_worker_num` will increase the corresponding number of [Task processes](/learn?id=taskworker-process).
    - Methods listed before `start` can only be used before the `start` call, and methods listed after `start` can only be used in event callback functions such as [onWorkerStart](/server/events?id=onworkerstart), [onReceive](/server/events?id=onreceive), etc.

  * **Extensions**

    * Master Process

      * The master process has multiple [Reactor](/learn?id=reactor-thread) threads, which perform network event polling based on `epoll/kqueue/select`. It forwards data to `Worker` processes for processing.
    
    * Manager Process

      * Manages all `Worker` processes. Automatically recycles `Worker` processes when their lifecycle ends or exceptions occur, and creates new `Worker` processes.
    
    * Worker Process

      * Processes the received data, including protocol parsing and responding to requests. If `worker_num` is not set, the underlying system will start `Worker` processes equal to the number of CPUs.
      * If startup fails, the extension will throw a fatal error. Check the relevant information in the `php error_log`. The `errno={number}` is a standard Linux Errno, which can be referred to in the relevant documentation.
      * If `log_file` setting is enabled, information will be printed to the specified `Log` file.

  * **Return Value**

    * Returns `true` if the operation is successful, `false` if it fails.

  * **Common Errors on Startup Failure**

    * Failure to bind a port because it is already occupied by another process.
    * Mandatory callback functions are not set, leading to startup failure.
    * Fatal PHP errors exist. Check the PHP error information in `php_errors.log`.
    * Execute `ulimit -c unlimited` to open `core dump` and check for segmentation faults.
    * Turn off `daemonize` and `log` so that error messages can be printed on the screen.
## reload()

Safely restart all Worker/Task processes.

```php
Swoole\Server->reload(bool $only_reload_taskworker = false): bool
```

!> For example: a busy backend server is always processing requests. If an administrator terminates/restarts the server program through the `kill` process, it may cause the code to be terminated halfway through execution.  
In this situation, data inconsistency may occur. In a trading system, for example, if the next step after the payment logic is shipping, and the process is terminated after the payment logic, it will result in users paying money but not receiving the shipment, which can have serious consequences.  
`Swoole` provides a mechanism for a graceful termination/restart. Administrators only need to send a specific signal to the `Server`, and the `Worker` process can safely terminate. See [How to Restart the Service Correctly](/question/use?id=how-to-properly-restart-the-swoole-service).

  * **Parameters**
  
    * `bool $only_reload_taskworker`
    
      * Functionality: Only restart [Task processes](/learn?id=taskworker-process).
      * Default value: false
      * Other values: true

!> -`reload` has protection mechanism. When a `reload` is in progress, receiving a new restart signal will be discarded.
-If `user/group` is set, `Worker` processes may not have permission to send information to the `master` process. In this case, you must use the `root` account and execute the `kill` command in the shell to restart.
-The `reload` command is invalid for user processes added via [addProcess](/server/methods?id=addProcess).

  * **Return Value**
  
    * Returns `true` for a successful operation, and `false` for a failed operation.

  * **Extensions**
  
    * **Sending Signals**
    
        * `SIGTERM`: Send this signal to the main process/management process to safely terminate the server.
        * You can call `$serv->shutdown()` in PHP code to complete this operation.
        * `SIGUSR1`: Send the `SIGUSR1` signal to the main process/management process to gracefully `restart` all `Worker` processes and `TaskWorker` processes.
        * `SIGUSR2`: Send the `SIGUSR2` signal to the main process/management process to smoothly restart all `Task` processes.
        * You can call `$serv->reload()` in PHP code to complete this operation.

    ```shell
    # Restart all worker processes
    kill -USR1 main_process_PID
    
    # Restart only task processes
    kill -USR2 main_process_PID
    ```

      > [Reference: Linux Signal List](/other/signal)

    * **Process Mode**
    
        In the `Process` mode, `TCP` connections from clients are maintained in the `Master` process, and restarting or abnormal exit of `worker` processes will not affect the connection itself.

    * **Base Mode**
    
        In the `Base` mode, client connections are maintained directly in the `Worker` process, so reloading will disconnect all connections.

    !> `Base` mode does not support reload of [Task processes](/learn?id=taskworker-process).

    * **Reload Scope**
    
       The `Reload` operation can only reload the PHP files loaded by the `Worker` process after startup. Use the `get_included_files` function to list which files were loaded before `WorkerStart`. The PHP files in this list cannot be reloaded even after a `reload`. You must close the server to restart for the changes to take effect.

    ```php
    $serv->on('WorkerStart', function(Swoole\Server $server, int $workerId) {
        var_dump(get_included_files()); // Files in this array were loaded before process startup, so they cannot be reloaded
    });
    ```

    * **APC/OPcache**
    
        If `PHP` has `APC/OPcache` enabled, the `reload` operation is affected. There are `2` solutions:

        * Turn on `stat` detection for `APC/OPcache`. If a file is updated, `APC/OPcache` will automatically update the `OPCode`.
        * Execute `apc_clear_cache` or `opcache_reset` before loading files in `onWorkerStart` to refresh the `OPCode` cache.

  * **Note**
  
  !> -Graceful restart only works for PHP files that are `include/require` in [onWorkerStart](/server/events?id=onworkerstart) or [onReceive](/server/events?id=onreceive) within the `Worker` processes.
    -PHP files that are `include/require` before the `Server` startup cannot be reloaded through a graceful restart.
    -To reload the configuration of `Server` passed in through `$serv->set()`, you must close/restart the entire `Server`.
    -The `Server` can listen on an internal network port and receive remote control commands to restart all `Worker` processes.
## stop()

Send a stop request to one worker. Use [shutdown()](/server/methods?id=shutdown) to stop the entire server.

```php
Swoole\Server->stop(int $workerId = -1): bool
```

* A negative `$workerId` selects the current worker. Other processes must specify a valid worker ID
* Returns `true` when the request is sent. Returns `false` if the server is not running, the ID is invalid or sending fails. The worker may still be running when the call returns

## shutdown()

Shutdowns the server.

```php
Swoole\Server->shutdown(): bool
```

  * **Return Value**

    * Returns `true` on success, `false` on failure.

  * **Note**

    * This function can be used within a `Worker` process.
    * Sending `SIGTERM` to the master process can also achieve server shutdown.

```shell
kill -15 main_process_PID
```  
## tick()

In 6.3.3 use [Timer::tick()](/timer?id=tick). The first callback argument is the timer ID.

```php
$server->on('WorkerStart', function (Swoole\Server $server, int $workerId) {
    if ($workerId === 0) {
        Swoole\Timer::tick(1000, function (int $id) {
            echo $id, PHP_EOL;
            Swoole\Timer::clear($id);
        });
    }
});
```

## after()

Use [Timer::after()](/timer?id=after) for a one-shot timer. The delay is in milliseconds.

## defer()

Use [Event::defer()](/event?id=defer) to run a callback at the end of the current event loop iteration.

## clearTimer()

Pass the timer ID to [Timer::clear()](/timer?id=clear) in the process that created the timer.

## close()

```php
Swoole\Server->close(int $fd, bool $reset = false): bool
```

Close the specified session. By default the server drains queued output first. Set `$reset` to `true` to force closure and discard pending output. Returns `true` on success or `false` on failure. Release connection resources in [onClose](/server/events?id=onclose).

In an HTTP callback, `$response->fd` contains the session ID. This snippet disconnects the client without an HTTP response. Use `$response->end()` to complete a normal request.

```php
$server->on('request', function ($request, $response) use ($server) {
    $server->close($response->fd);
});
```

## send()

```php
Swoole\Server->send(int|string $fd, string $send_data, int $serverSocket = -1): bool
```

* For TCP, use the session ID supplied to the event callback. [buffer_output_size](/server/setting?id=buffer_output_size) limits the size of a single send. Use [sendfile()](/server/methods?id=sendfile) for large files.
* For Unix datagrams, pass the peer’s absolute socket path. The `$serverSocket` argument selects the local Unix datagram socket. The default `-1` selects the server’s default socket. Use [sendto()](/server/methods?id=sendto) for UDP over IP.

Returns `true` on success or `false` on failure. An empty string emits a warning and returns `false`. Success for an asynchronous send means the server accepted the data. With [send_yield](/server/setting?id=send_yield) enabled, a full output buffer may suspend the calling coroutine.

Use this callback on a `SWOOLE_UNIX_DGRAM` server. The client must bind a local socket path to receive the reply.

```php
$server->on('Packet', function (Swoole\Server $server, string $data, array $peer) {
    $server->send($peer['address'], 'SUCCESS', $peer['server_socket']);
});
```

## sendfile()

Send a local file to TCP connection `$conn_fd`. Offset and length are in bytes. A zero length sends the remaining bytes. Returns `true` on submission or `false` on failure.

```php
Swoole\Server->sendfile(int $conn_fd, Swoole\SendFile|string $filename, int $offset = 0, int $length = 0, bool $delete_file = false): bool
```

`v6.3.0` added `$delete_file` and the [SendFile object](/sendfile). Omit the remaining file arguments when passing an object. For HTTP use [Response::sendfile()](/http_server?id=sendfile).

## sendto()

Send data to a UDP address or Unix datagram socket.

```php
Swoole\Server->sendto(string $ip, int $port, string $send_data, int $server_socket = -1): bool
```

* Use `SWOOLE_SOCK_UDP` for IPv4 or `SWOOLE_SOCK_UDP6` for IPv6. Pass the peer IP as `$ip` and the destination port as `$port`.
* For `SWOOLE_UNIX_DGRAM`, pass the peer’s absolute socket path as `$ip` and `0` as the port.
* The default `$server_socket` of `-1` selects a listener of the corresponding type. With multiple ports, pass `server_socket` from the `Packet` callback to reply from the original port.

Returns `true` on success or `false` on failure. An inactive server, empty payload or missing listener of the required type emits a warning and returns `false`. A successful send does not guarantee delivery.

Send a UDP datagram containing `hello` to `127.0.0.1:9502` to receive `Swoole: hello`.

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9502, SWOOLE_BASE, SWOOLE_SOCK_UDP);
$server->set(['worker_num' => 1]);
$server->on('Packet', function (Server $server, string $data, array $peer) {
    $server->sendto($peer['address'], $peer['port'], 'Swoole: ' . $data, $peer['server_socket']);
});
$server->start();
```

## sendwait()

Write synchronously. This can block the entire worker. Only available in `SWOOLE_BASE` outside task workers.

```php
Swoole\Server->sendwait(int $conn_fd, string $send_data): bool
```

Returns `true` on success and `false` on failure. Since `v6.3.0`, thread mode or pending asynchronous output causes `false` with `SWOOLE_ERROR_OPERATION_NOT_SUPPORT`. Use [send()](/server/methods?id=send) to append data in order.

## sendMessage()

Send a message to an event worker or task worker. The destination receives it in [onPipeMessage](/server/events?id=onpipemessage).

```php
Swoole\Server->sendMessage(mixed $message, int $dst_worker_id): bool
```

* The `$message` argument accepts strings and other serializable values. Large messages can use temporary files.
* The `$dst_worker_id` argument is a [worker ID](/server/properties?id=worker_id). Event worker IDs start at `0` and task worker IDs start at `worker_num`.

Returns `true` on success or `false` on failure. An inactive server, a missing `PipeMessage` callback, an out-of-range ID or a worker sending to itself emits a warning and returns `false`. Avoid retrying sends in a tight loop.

This server has two event workers. Send text to `127.0.0.1:9501`. The receiving worker forwards an array to the other worker, which replies to the client.

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 2]);
$server->on('PipeMessage', function (Server $server, int $source, array $message) {
    [$fd, $data] = $message;
    $server->send($fd, "worker $source -> {$server->worker_id}: $data");
});
$server->on('Receive', function (Server $server, int $fd, int $reactorId, string $data) {
    if (!$server->sendMessage([$fd, $data], 1 - $server->worker_id)) {
        $server->close($fd);
    }
});
$server->start();
```

## exist()

Check if the connection corresponding to `fd` exists.

```php
Swoole\Server->exist(int $fd): bool
```

  * **Parameters**

    * `int $fd`

      * Function: file descriptor
      * Default value: none
      * Other values: none

  * **Return Value**

    * Returns `true` if exists, `false` if not exists

  * **Note**
  
    * This interface is calculated based on shared memory and does not perform any `IO` operations
## pause()

Stop receiving data.

```php
Swoole\Server->pause(int $fd): bool
```

  * **Parameters**

    * `int $fd`

      * Function: specify file descriptor
      * Default value: none
      * Other values: none

  * **Return Value**

    * Returns `true` for success and `false` for failure.

  * **Notes**

    * After calling this function, the connection will be removed from the [EventLoop](/learn?id=what-is-eventloop) and will no longer receive data from the client.
    * This function does not affect the processing of the send queue.
    * Only in `SWOOLE_PROCESS` mode, after calling `pause`, some data may have already arrived at the `Worker` process, so it may still trigger the [onReceive](/server/events?id=onreceive) event.
## resume()

Resumes data reception. Used in pairs with the `pause` method.

```php
Swoole\Server->resume(int $fd): bool
```

  * **Parameters**

    * `int $fd`

      * Description: Specifies the file descriptor
      * Default: None
      * Other values: None

  * **Return Value**

    * Returns `true` if the operation is successful, `false` if the operation fails

  * **Tips**

    * After calling this function, the connection will be re-added to the [EventLoop](/learn?id=what-is-eventloop), continuing to receive client data
## getCallback()

Get the callback function for the specified event on the Server

```php
Swoole\Server->getCallback(string $event_name): \Closure|string|null|array
```

  * **Parameters**

    * `string $event_name`

      * Function: event name, do not need to add 'on', case-insensitive
      * Default value: None
      * Other values: Refer to [Events](/server/events)

  * **Return Value**

    * When the corresponding callback function exists, returns `Closure` / `string` / `array` based on different [ways to set callback functions](/learn?id=four-ways-to-set-callback-functions)
    * When the corresponding callback function does not exist, returns `null`
## getClientInfo()

Get a snapshot of a connection. The alias is `connection_info()`.

```php
Swoole\Server->getClientInfo(int $fd, int $reactor_id = -1, bool $ignoreError = false): false|array
```

Pass the session ID from the event callback. An inactive server emits a warning and returns `false`. Invalid or retired sessions and incomplete TLS handshakes return `false`. In 6.3.3, `$reactor_id` and `$ignoreError` remain for compatibility. The lookup uses only `$fd`. Setting `$ignoreError` to `true` cannot recover a retired session.

Read the peer address inside a `Receive` callback.

```php
$info = $server->getClientInfo($fd);
if ($info !== false) {
    echo $info['remote_ip'], ' ', $info['remote_port'], PHP_EOL;
}
```

Fields | Meaning
---|---
`server_fd`, `socket_fd` | OS descriptors of the listener and connected socket. Keep using the session ID for `send()`
`server_port`, `socket_type`, `reactor_id` | Local port when available, socket type and reactor ID
`remote_ip`, `remote_port` | Peer address and port
`connect_time`, `last_time` | Connection and last receive timestamps in whole seconds
`last_recv_time`, `last_send_time`, `last_dispatch_time` | Last receive, send and dispatch timestamps in fractional seconds
`recv_queued_bytes`, `send_queued_bytes` | Bytes queued for receiving and sending
`close_errno` | Connection close error code
`uid`, `worker_id` | Availability depends on binding and dispatch mode. Check for each key before reading
`websocket_status`, `ssl_client_cert` | WebSocket status and TLS client certificate when available for the connection

## getClientList()

Page through visible session IDs. The alias is `connection_list()`. You can also iterate over [$server->connections](/server/properties?id=connections). In `SWOOLE_BASE` mode, each worker sees only its own connections. UDP has no connection list.

```php
Swoole\Server->getClientList(int $start_fd = 0, int $find_count = 10): false|array
```

* Start with `0`. For the next page, pass the last session ID of the previous page. That session is excluded. The scan follows OS descriptors, so session IDs need not increase.
* The default `$find_count` is `10`. Use a value from `1` through `100`. A value above `100` or an inactive server emits a warning and returns `false`.
* An empty array indicates the end of the list. If the cursor session has been retired, the method returns `false`. Connections can close during iteration.

Broadcast in pages from a `Receive` callback.

```php
$cursor = 0;
while (true) {
    $ids = $server->getClientList($cursor, 10);
    if ($ids === false) {
        error_log('Cannot continue connection scan');
        break;
    }
    if ($ids === []) {
        break;
    }
    $cursor = end($ids);
    foreach ($ids as $id) {
        $server->send($id, "broadcast\n");
    }
}
```

## bind()

```php
Swoole\Server->bind(int $fd, int $uid): bool
```

Assigns a user ID to the current connection. Returns `true` on success or `false` for an invalid connection or a connection with a nonzero UID. With [dispatch_mode](/server/setting?id=dispatch_mode) set to `SWOOLE_DISPATCH_UIDMOD` (`5`), subsequent data is routed by `uid % worker_num`. Data already dispatched stays on its original worker.

* `6.3.3` accepts integers from `-2147483648` through `4294967295`. Out-of-range values emit a warning and return `false`. Negative values are stored as unsigned 32-bit integers. For example, `-10` reads back as `4294967286` on 64-bit PHP.
* Zero means unbound. On an unbound connection, `bind($fd, 0)` returns `true` and still permits another bind. Prefer positive IDs. Changing a nonzero UID requires a new connection.

This example uses a fixed UID of `42`. Send `bind`, wait for `bound`, then send `who` to read the UID. In an application, bind the connection after authenticating the user.

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set([
    'worker_num' => 2,
    'dispatch_mode' => SWOOLE_DISPATCH_UIDMOD,
    'open_eof_split' => true,
    'package_eof' => "\n",
]);
$server->on('receive', function (Server $server, int $fd, int $reactorId, string $data) {
    if (trim($data) === 'bind') {
        $server->send($fd, $server->bind($fd, 42) ? "bound\n" : "bind failed\n");
        return;
    }
    $info = $server->getClientInfo($fd);
    if ($info !== false) {
        $server->send($fd, ($info['uid'] ?? 0) . "\n");
    }
});
$server->start();
```

End each command with a newline.

## stats()

Get information such as the number of active TCP connections, start time of the `Server`, total number of `accept`/`close` operations (connection establishment/closure), and more.

```php
Swoole\Server->stats(): array
```

  * **Example**

```text
array(25) {
  ["start_time"]=>
  int(1677310656)
  ["connection_num"]=>
  int(1)
  ["abort_count"]=>
  int(0)
  ["accept_count"]=>
  int(1)
  ["close_count"]=>
  int(0)
  ["worker_num"]=>
  int(2)
  ["task_worker_num"]=>
  int(4)
  ["user_worker_num"]=>
  int(0)
  ["idle_worker_num"]=>
  int(1)
  ["dispatch_count"]=>
  int(1)
  ["request_count"]=>
  int(0)
  ["response_count"]=>
  int(1)
  ["total_recv_bytes"]=>
  int(78)
  ["total_send_bytes"]=>
  int(165)
  ["pipe_packet_msg_id"]=>
  int(3)
  ["session_round"]=>
  int(1)
  ["min_fd"]=>
  int(4)
  ["max_fd"]=>
  int(25)
  ["worker_request_count"]=>
  int(0)
  ["worker_response_count"]=>
  int(1)
  ["worker_dispatch_count"]=>
  int(1)
  ["task_idle_worker_num"]=>
  int(4)
  ["tasking_num"]=>
  int(0)
  ["coroutine_num"]=>
  int(1)
  ["coroutine_peek_num"]=>
  int(1)
  ["task_queue_num"]=>
  int(1)
  ["task_queue_bytes"]=>
  int(1)
}
```

Parameter | Description
---|---
start_time | The time the server started
connection_num | Number of current connections
abort_count | Number of connections rejected
accept_count | Number of connections accepted
close_count | Number of closed connections
worker_num  | Number of worker processes started
task_worker_num  | Number of task worker processes started [Available from `v4.5.7`]
user_worker_num  | Number of user-defined task worker processes started
idle_worker_num | Number of idle worker processes
dispatch_count | Number of packets sent from Server to Worker [Available from `v4.5.7`, effective only in [SWOOLE_PROCESS](/learn?id=swoole_process) mode]
request_count | Number of requests received by the Server [Calculated for data requests handled by `onReceive`, `onMessage`, `onRequest`, `onPacket` events only]
response_count | Number of responses sent by the Server
total_recv_bytes| Total data received
total_send_bytes | Total data sent
pipe_packet_msg_id | ID for inter-process communication
session_round | Initial session ID
min_fd | Minimum connection file descriptor
max_fd | Maximum connection file descriptor
worker_request_count | Number of requests received by the current Worker process [Worker processes will exit when `worker_request_count` exceeds `max_request`]
worker_response_count | Number of responses sent by the current Worker process
worker_dispatch_count | Count of tasks delivered from master process to the current Worker process, incremented during dispatch by master process
task_idle_worker_num | Number of idle task processes
tasking_num | Number of active task processes
coroutine_num | Current number of coroutines [For Coroutine], for more information refer to [this section](/coroutine/gdb)
coroutine_peek_num | Total number of coroutines
task_queue_num | Number of tasks in the message queue [For Task]
task_queue_bytes | Memory usage in bytes of the task message queue [For Task]
## task()

Dispatch a task asynchronously. Configure [task_worker_num](/server/setting?id=task_worker_num) and register [onTask](/server/events?id=ontask) first.

```php
Swoole\Server->task(mixed $data, int $taskWorkerIndex = -1, ?callable $finishCallback = null): int|false
```

* `$data` is the task payload. Values other than strings must be serializable. Large payloads may use temporary files.
* `$taskWorkerIndex` defaults to `-1` for automatic scheduling. To target a task worker, use an index from `0` to `task_worker_num - 1`. This index differs from the ID exposed as `$server->worker_id`.
* `$finishCallback` handles the result of this task in place of [onFinish](/server/events?id=onfinish). Both use the same arguments. Only event workers can receive results. Tasks from the master, manager or user processes are one-way.

Returns the task ID on success. Workers share the task counter in 6.3.3 and `0` is valid. Test for failure with `=== false`. A stopped server, no configured task workers, an index above the allowed range or submission from a task worker emits a warning and returns `false`.

This server uses a per-task completion callback. Send `hello` to `127.0.0.1:9501`. The client receives `HELLO` and the server prints the task ID.

```php
<?php
use Swoole\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_PROCESS);
$server->set(['worker_num' => 1, 'task_worker_num' => 1]);
$server->on('Receive', function (Server $server, int $fd, int $reactorId, string $data) {
    $id = $server->task($data, -1, function (Server $server, int $taskId, string $result) use ($fd) {
        echo "finished $taskId\n";
        $server->send($fd, $result);
    });
    if ($id === false) {
        $server->close($fd);
    }
});
$server->on('Task', function (Server $server, int $taskId, int $sourceWorkerId, string $data) {
    return strtoupper($data);
});
$server->start();
```

## taskwait()

```php
Swoole\Server->taskwait(mixed $data, float $timeout = 0.5, int $taskWorkerIndex = -1): mixed
```

Call only from an event worker. The `$data` and `$taskWorkerIndex` arguments match [task()](/server/methods?id=task). The timeout is in seconds and defaults to `0.5`. Waiting suspends only the calling coroutine, or blocks the worker when called outside a coroutine.

Returns the result directly without invoking `onFinish`. A timeout or failure returns `false`. Timing out does not cancel a submitted task. Wrap results in an array if `false` is also a valid application value. See the [complete example](/server/setting?id=task_use_object).

## taskWaitMulti()

!> Submit fewer than `1024` tasks per batch.

Dispatch a batch from an event worker and wait for task workers to return results. Configure `task_worker_num` and register `onTask`.

```php
Swoole\Server->taskWaitMulti(array $tasks, float $timeout = 0.5): false|array
```

?> Since `v6.3.0` this method behaves like [taskCo()](/server/methods?id=taskco). It suspends the calling coroutine or blocks the worker outside a coroutine. `$timeout` is the batch deadline in seconds.

| Outcome | Return value |
| --- | --- |
| At least one dispatch succeeds | An array with all keys in input order, including strings and sparse integers. Failed dispatches, undecodable results and unfinished tasks have value `false` |
| Partial or total timeout | Timed-out entries are `false`. `swoole_last_error()` reports `SWOOLE_ERROR_TASK_TIMEOUT`. Late results leave the returned array unchanged |
| Empty batch or no successful dispatch | The call returns `false` with `SWOOLE_ERROR_TASK_DISPATCH_FAIL` |
| Setup or result file read fails | The call returns `false` |

Pass `array_values($tasks)` if older code expects positional indexes. If a task can legitimately return `false`, wrap its value in an array in `onTask`.

!> In 6.3.3, if a result from a timed-out batch arrives while a coroutine waits for the next batch, `swoole_last_error()` may report `SWOOLE_ERROR_TASK_TIMEOUT` (`2003`) even when the new batch returned all results. Check the current return value and its entries before interpreting the error code.

## taskCo()

Since `v6.3.0` this also works in a non-coroutine worker. See [taskWaitMulti()](/server/methods?id=taskwaitmulti) for scheduling, parameters and failures.

```php
Swoole\Server->taskCo(array $tasks, float $timeout = 0.5): array|false
```

```php
<?php
$server = new Swoole\Http\Server('127.0.0.1', 9502);
$server->set(['worker_num' => 1, 'task_worker_num' => 2]);
$server->on('Task', function ($server, $taskId, $workerId, $data) {
    return strtoupper($data);
});
$server->on('Request', function ($request, $response) use ($server) {
    $results = $server->taskCo(['name' => 'ada', 7 => 'php'], 1.0);
    if ($results === false) {
        $response->status(503);
        $response->end('Batch failed');
        return;
    }
    if (in_array(false, $results, true)) {
        $response->status(503);
    }
    $response->header('Content-Type', 'application/json');
    $response->end(json_encode($results));
});
$server->start();
```

Run `curl http://127.0.0.1:9502/`. When both tasks succeed the response is `{"name":"ADA","7":"PHP"}`.

## finish()

```php
Swoole\Server->finish(mixed $data): bool
```

Send a result from a synchronous `onTask` callback. Returns `true` on success or `false` on failure. For a single result, end the callback after this call or omit the call and return a non-null value. Combining the two attempts to send two results.

!> With [task_enable_coroutine](/server/setting?id=task_enable_coroutine) enabled, calling this method causes a fatal error. Use [Task->finish()](/server/task_class?id=finish) instead.

## heartbeat()

Check for connections that exceeded the idle timeout. Configure [heartbeat_check_interval](/server/setting?id=heartbeat_check_interval) first.

```php
Swoole\Server->heartbeat(bool $ifCloseConnection = false): false|array
```

Reflection in 6.3.3 reports a default of `true`. The implementation only lists idle connections when the argument is omitted. Pass the boolean explicitly. Returns an array of connection IDs, or `false` if the server is stopped or heartbeat detection is disabled.

```php
$idle = $server->heartbeat(false);
if ($idle !== false) {
    echo count($idle), PHP_EOL;
}
```

Pass `true` to also close the idle connections.

## getLastError()

Retrieve the error code of the most recent operation error. In the business code, different logic can be executed based on the error code type.

```php
Swoole\Server->getLastError(): int
```

  * **Return Values**

Error Code | Explanation
---|---
1001 | The connection has been closed by the `Server`. This error generally occurs when the code has already executed `$server->close()` to close a connection but still calls `$server->send()` to send data to that connection.
1002 | The connection has been closed by the `Client`, and the `Socket` is closed, unable to send data to the peer.
1003 | Currently closing, `send()` cannot be used in the [onClose](/server/events?id=onclose) callback function.
1004 | The connection has been closed.
1005 | Connection does not exist; the provided `$fd` may be incorrect.
1007 | Timeout data received. After `TCP` closes the connection, some data may remain in the [unixSocket](/learn?id=what-is-ipc) buffer, and that data will be discarded.
1008 | Sending buffer is full and cannot proceed with the `send` operation. This error indicates that the peer of this connection is unable to receive data promptly, causing the sending buffer to fill up.
1202 | The data sent exceeds the [server->buffer_output_size](/server/setting?id=buffer_output_size) setting.
9007 | Only occurs when using [dispatch_mode](/server/setting?id=dispatch_mode)=3, indicating that currently no available processes are present. You may increase the `worker_num` process count.
## getSocket()

Returns a PHP `\Socket` object from the `sockets` extension, or `false` on failure.

```php
Swoole\Server->getSocket(int $port = 0): false|\Socket
```

!> This method requires the `sockets` extension of PHP and the `--enable-sockets` option to be enabled when compiling `Swoole`.

  * **Listening Port**

    * Ports added using the `listen` method can use the `getSocket` method provided by the `Swoole\Server\Port` object.

    ```php
    $port = $server->listen('127.0.0.1', 9502, SWOOLE_SOCK_TCP);
    $socket = $port->getSocket();
    ```

    * Using the `socket_set_option` function can set some lower-level `socket` parameters.

    ```php
    $socket = $server->getSocket();
    if (!socket_set_option($socket, SOL_SOCKET, SO_REUSEADDR, 1)) {
        echo 'Unable to set option on socket: '. socket_strerror(socket_last_error()) . PHP_EOL;
    }
    ```

**Local multicast**

On Linux, bind the UDP socket to the multicast group address and join the group on the loopback interface `lo` with `MCAST_JOIN_GROUP`. Binding only to `127.0.0.1` does not match datagrams addressed to the group. Start the receiver first, then run the sender in another terminal.

```php
<?php
use Swoole\Server;

$group = '224.10.20.30';
$server = new Server($group, 9905, SWOOLE_BASE, SWOOLE_SOCK_UDP);
$server->set(['worker_num' => 1]);
$socket = $server->getSocket();
if (!$socket || !socket_set_option($socket, IPPROTO_IP, MCAST_JOIN_GROUP, [
    'group' => $group,
    'interface' => 'lo',
])) {
    throw new RuntimeException('Unable to join multicast group');
}
$server->on('Packet', function (Server $server, string $data, array $peer) {
    $server->sendto($peer['address'], $peer['port'], "Swoole: $data");
});
$server->start();
```

The sender uses the loopback interface and a multicast TTL of `0`. The expected output is `Swoole: local`.

```php
<?php
$socket = socket_create(AF_INET, SOCK_DGRAM, SOL_UDP);
if (!$socket ||
    !socket_set_option($socket, IPPROTO_IP, IP_MULTICAST_IF, 'lo') ||
    !socket_set_option($socket, IPPROTO_IP, IP_MULTICAST_TTL, 0) ||
    !socket_set_option($socket, IPPROTO_IP, IP_MULTICAST_LOOP, 1)) {
    throw new RuntimeException('Cannot configure loopback multicast');
}
socket_set_option($socket, SOL_SOCKET, SO_RCVTIMEO, ['sec' => 2, 'usec' => 0]);
socket_sendto($socket, 'local', 5, 0, '224.10.20.30', 9905);
if (socket_recvfrom($socket, $reply, 1024, 0, $address, $port) === false) {
    throw new RuntimeException('No multicast reply');
}
echo $reply, PHP_EOL;
socket_close($socket);
```

## protect()

Set the client connection to a protected state, not being disconnected by the heartbeat thread.

```php
Swoole\Server->protect(int $fd, bool $is_protected = true): bool
```

  * **Parameters**

    * `int $fd`

      * Function: specify the client connection `fd`
      * Default value: none
      * Other values: none

    * `bool $is_protected`

      * Function: the state to be set
      * Default value: true (denotes protected state)
      * Other values: false (denotes unprotected state)

  * **Return value**

    * Returns `true` indicating a successful operation, returns `false` indicating a failed operation.
## confirm()

Confirm the connection, used in conjunction with [enable_delay_receive](/server/setting?id=enable_delay_receive). When the client establishes a connection, it does not listen for readable events, only triggers the [onConnect](/server/events?id=onconnect) event callback. In the [onConnect](/server/events?id=onconnect) callback, execute `confirm` to confirm the connection. At this point, the server will start listening for readable events to receive data from the connected clients.

!> Available for Swoole version >= `v4.5.0`

```php
Swoole\Server->confirm(int $fd): bool
```

  * **Parameters**

    * `int $fd`

      * Function: Unique identifier of the connection
      * Default: None
      * Others: None

  * **Return Value**
  
    * Returns `true` if confirmation is successful
    * Returns `false` if the connection corresponding to `$fd` does not exist, is closed, or is already in listening state; indicating confirmation failure

  * **Purpose**
  
    This method is generally used to protect the server from receiving traffic overload attacks. When a client connection is received, the [onConnect](/server/events?id=onconnect) function is triggered. It can be used to check the source `IP` and decide whether to allow sending data to the server.

  * **Example**
    
```php
<?php
// Create a Server object, listen on 127.0.0.1:9501
$serv = new Swoole\Server("127.0.0.1", 9501);
$serv->set([
    'worker_num' => 1,
    'enable_delay_receive' => true,
]);

// Listen for connection events
$serv->on('Connect', function ($serv, $fd) {
    // Check $fd here and confirm if okay
    $serv->confirm($fd);
});

// Listen for data receive events
$serv->on('Receive', function ($serv, $fd, $reactor_id, $data) {
    $serv->send($fd, "Server: " . $data);
});

// Listen for connection close events
$serv->on('Close', function ($serv, $fd) {
    echo "Client: Close.\n";
});

// Start the server
$serv->start();
```
## getWorkerId()

Obtain the `id` of the current `Worker` process (not the process's `PID`), consistent with `$workerId` at [onWorkerStart](/server/events?id=onworkerstart).

```php
Swoole\Server->getWorkerId(): int|false
```

!> Available for Swoole version >= `v4.5.0RC1`
## getWorkerPid()

Get the `PID` of the specified `Worker` process

```php
Swoole\Server->getWorkerPid(int $worker_id = -1): int|false
```

  * **Parameters**

    * `int $worker_id`

      * Function: get the `pid` of the specified process
      * Default value: -1 (represents the current process)
      * Other values: N/A

!> Available since Swoole version >= `v4.5.0RC1`
## getWorkerStatus()

Obtain the status of the `Worker` process

```php
Swoole\Server->getWorkerStatus(int $worker_id = -1): int|false
```

!> Available in Swoole version >= `v4.5.0RC1`

  * **Parameters**

    * `int $worker_id`

      * Function: Get process status
      * Default value: -1, [-1 represents the current process]
      * Other values: None

  * **Return Value**
  
    * Returns the status of the `Worker` process, refer to the process status values
    * Returns `false` if it is not a `Worker` process or the process does not exist

  * **Process Status Values**

    Constant | Value | Description | Version Dependency
    ---|---|---|---
    SWOOLE_WORKER_BUSY | 1 | Busy | v4.5.0RC1
    SWOOLE_WORKER_IDLE | 2 | Idle | v4.5.0RC1
    SWOOLE_WORKER_EXIT | 3 | In the case where [reload_async](/server/setting?id=reload_async) is enabled, there may be 2 processes for the same worker_id, one new and one old. The old process will read an EXIT status code. | v4.5.5
## getManagerPid()

Get the `PID` of the `Manager` process for the current service.

```php
Swoole\Server->getManagerPid(): int
```

!> Available in Swoole version `v4.5.0RC1` or higher
## getMasterPid()

Get the `PID` of the `Master` process of the current service.

```php
Swoole\Server->getMasterPid(): int
```

!> Available in Swoole version >= `v4.5.0RC1`
## addCommand()

Add a custom command `command`

```php
Swoole\Server->addCommand(string $name, int $accepted_process_types, callable $callback): bool
```

!> -Available in Swoole version >= `v4.8.0`  
  -This function can only be called before the service is started. If there is a command with the same name, it will return `false` directly.

* **Parameters**

    * `string $name`

        * Function: Name of the `command`
        * Default value: None
        * Other values: None

    * `int $accepted_process_types`

      * Function: Process types that accept requests. If you want to support multiple process types, you can connect them with `|`, for example, `SWOOLE_SERVER_COMMAND_MASTER | SWOOLE_SERVER_COMMAND_MANAGER`
      * Default value: None
      * Other values:
        * `SWOOLE_SERVER_COMMAND_MASTER` master process
        * `SWOOLE_SERVER_COMMAND_MANAGER` manager process
        * `SWOOLE_SERVER_COMMAND_EVENT_WORKER` worker process
        * `SWOOLE_SERVER_COMMAND_TASK_WORKER` task process

    * `callable $callback`

        * Function: Callback function. It has two parameters, one is the class of `Swoole\Server`, and the other is a user-defined variable. This variable is passed through the fourth parameter of `Swoole\Server::command()`.
        * Default value: None
        * Other values: None

* **Return Value**

    * Returning `true` indicates that adding a custom command was successful, returning `false` indicates failure
## command()

!> In `SWOOLE_THREAD` mode on `v6.3.0` register only `SWOOLE_SERVER_COMMAND_MASTER` on the main thread before startup. Call `command()` from that thread. Other threads receive `false` with `SWOOLE_ERROR_SERVER_UNRELATED_THREAD`. Other targets from the main thread yield `SWOOLE_ERROR_OPERATION_NOT_SUPPORT`.


Call the defined custom command `command`

```php
Swoole\Server->command(string $name, int $process_id, int $process_type, mixed $data, bool $json_decode = true): false|string|array
```

!>Available in Swoole version >= `v4.8.0`. In `SWOOLE_PROCESS` and `SWOOLE_BASE` modes, this function can only be used in the `master` process.

* **Parameters**

    * `string $name`

        * Description: Name of the `command`
        * Default: None
        * Other: None

    * `int $process_id`

        * Description: Process ID
        * Default: None
        * Other: None

    * `int $process_type`

        * Description: Type of process request, only one of the following values can be chosen.
        * Default: None
        * Other values:
          * `SWOOLE_SERVER_COMMAND_MASTER` master process
          * `SWOOLE_SERVER_COMMAND_MANAGER` manager process
          * `SWOOLE_SERVER_COMMAND_EVENT_WORKER` worker process
          * `SWOOLE_SERVER_COMMAND_TASK_WORKER` task process

    * `mixed $data`

        * Description: Data of the request, this data must be serializable
        * Default: None
        * Other: None

    * `bool $json_decode`

        * Description: Whether to decode using `json_decode`
        * Default: true
        * Other values: false

  * **Usage Example**
```php
<?php
use Swoole\Http\Server;

$server = new Server('127.0.0.1', 9501, SWOOLE_BASE);
$server->set(['worker_num' => 2]);
$server->addCommand('get_pid', SWOOLE_SERVER_COMMAND_MASTER | SWOOLE_SERVER_COMMAND_EVENT_WORKER,
    function ($server, $data) {
        return json_encode(['pid' => getmypid()]);
    }
);
$server->on('start', function (Server $server) {
    try {
        $master = $server->command('get_pid', 0, SWOOLE_SERVER_COMMAND_MASTER, []);
        $worker = $server->command('get_pid', 1, SWOOLE_SERVER_COMMAND_EVENT_WORKER, []);
        var_dump($master['pid'] === $server->getMasterPid());
        var_dump($worker['pid'] === $server->getWorkerPid(1));
    } finally {
        $server->shutdown();
    }
});
$server->on('request', function ($request, $response) {
    $response->end('ok');
});
$server->start();
```
