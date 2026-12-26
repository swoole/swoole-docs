# Error Code

Use `swoole_last_error()` to get the last error code.

Pass `SWOOLE_STRERROR_SWOOLE` to [swoole_strerror()](/functions?id=swoole_strerror) for Swoole error codes.

```php
echo swoole_strerror(swoole_last_error(), SWOOLE_STRERROR_SWOOLE) . PHP_EOL;
echo swoole_strerror(SWOOLE_ERROR_MALLOC_FAIL, SWOOLE_STRERROR_SWOOLE) . PHP_EOL;
```

## Swoole error codes :id=swoole

Look up an error by code range or module. Messages are the exact strings from `swoole_strerror()` in `6.3.3`. For system calls, see [Linux error codes](/other/errno?id=linux).

| Code range | Module |
| --- | --- |
| `501–601` | [General and runtime errors](/other/errno?id=error-general) |
| `700–703` | [Files and directories](/other/errno?id=error-files) |
| `710–724` | [DNS, addresses and signals](/other/errno?id=error-dns) |
| `800–803` | [Event loop](/other/errno?id=error-event) |
| `1001–1010` | [Sessions and output buffers](/other/errno?id=error-session) |
| `1011–1020` | [TLS handshakes and certificates](/other/errno?id=error-tls) |
| `1201–1204` | [Packets and protocol parsing](/other/errno?id=error-packet) |
| `2001–2003` | [Task dispatch and timeouts](/other/errno?id=error-tasks) |
| `3001–3008` | [HTTP/2](/other/errno?id=error-http2) |
| `4001–6003` | [Asynchronous I/O, clients and sockets](/other/errno?id=error-io) |
| `7001–7006` | [SOCKS5 proxies](/other/errno?id=error-socks5) |
| `7101–7107` | [HTTP and HTTP proxies](/other/errno?id=error-http) |
| `8501–8507` | [WebSocket](/other/errno?id=error-websocket) |
| `9001–9008` | [Server startup and resource limits](/other/errno?id=error-server) |
| `9009–9103` | [Server operations and workers](/other/errno?id=error-worker) |
| `10001–10006` | [Coroutine state and synchronization](/other/errno?id=error-coroutine) |
| `10007–10014` | [Coroutine scheduling and contexts](/other/errno?id=error-context) |
| `10015–10019` | [Coroutine cancellation, timeouts and shutdown](/other/errno?id=error-cancel) |

### General and runtime errors :id=error-general

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_MALLOC_FAIL` | 501 | `Malloc fail` |
| `SWOOLE_ERROR_SYSTEM_CALL_FAIL` | 502 | `System call fail` |
| `SWOOLE_ERROR_PHP_FATAL_ERROR` | 503 | `PHP fatal error` |
| `SWOOLE_ERROR_NAME_TOO_LONG` | 504 | `Name too long` |
| `SWOOLE_ERROR_INVALID_PARAMS` | 505 | `Invalid params` |
| `SWOOLE_ERROR_QUEUE_FULL` | 506 | `Queue full` |
| `SWOOLE_ERROR_OPERATION_NOT_SUPPORT` | 507 | `Operation not support` |
| `SWOOLE_ERROR_PROTOCOL_ERROR` | 508 | `Protocol error` |
| `SWOOLE_ERROR_WRONG_OPERATION` | 509 | `Wrong operation` |
| `SWOOLE_ERROR_PHP_RUNTIME_NOTICE` | 510 | `PHP runtime notice` |
| `SWOOLE_ERROR_FOR_TEST` | 511 | `For test` |
| `SWOOLE_ERROR_NO_PAYLOAD` | 550 | `No payload` |
| `SWOOLE_ERROR_UNDEFINED_BEHAVIOR` | 600 | `Undefined behavior` |
| `SWOOLE_ERROR_NOT_THREAD_SAFETY` | 601 | `Not thread safety` |

### Files and directories :id=error-files

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_FILE_NOT_EXIST` | 700 | `File not exist` |
| `SWOOLE_ERROR_FILE_TOO_LARGE` | 701 | `File too large` |
| `SWOOLE_ERROR_FILE_EMPTY` | 702 | `File empty` |
| `SWOOLE_ERROR_DIR_NOT_EXIST` | 703 | `Dir not exist` |

### DNS, addresses and signals :id=error-dns

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_DNSLOOKUP_DUPLICATE_REQUEST` | 710 | `DNS Lookup duplicate request` |
| `SWOOLE_ERROR_DNSLOOKUP_RESOLVE_FAILED` | 711 | `DNS Lookup resolve failed` |
| `SWOOLE_ERROR_DNSLOOKUP_RESOLVE_TIMEOUT` | 712 | `DNS Lookup resolve timeout` |
| `SWOOLE_ERROR_DNSLOOKUP_UNSUPPORTED` | 713 | `DNS Lookup unsupported` |
| `SWOOLE_ERROR_DNSLOOKUP_NO_SERVER` | 714 | `DNS Lookup no server` |
| `SWOOLE_ERROR_BAD_IPV6_ADDRESS` | 720 | `Bad ipv6 address` |
| `SWOOLE_ERROR_UNREGISTERED_SIGNAL` | 721 | `Unregistered signal` |
| `SWOOLE_ERROR_BAD_HOST_ADDR` | 722 | `Bad host addr` |
| `SWOOLE_ERROR_BAD_PORT` | 723 | `Bad port` |
| `SWOOLE_ERROR_BAD_SOCKET_TYPE` | 724 | `Bad socket type` |

### Event loop :id=error-event

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_EVENT_REMOVE_FAILED` | 800 | `Event remove failed` |
| `SWOOLE_ERROR_EVENT_ADD_FAILED` | 801 | `Event add failed` |
| `SWOOLE_ERROR_EVENT_UPDATE_FAILED` | 802 | `Event update failed` |
| `SWOOLE_ERROR_EVENT_UNKNOWN_DATA` | 803 | `Event unknown data` |

### Sessions and output buffers :id=error-session

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_SESSION_CLOSED_BY_SERVER` | 1001 | `Session closed by server` |
| `SWOOLE_ERROR_SESSION_CLOSED_BY_CLIENT` | 1002 | `Session closed by client` |
| `SWOOLE_ERROR_SESSION_CLOSING` | 1003 | `Session closing` |
| `SWOOLE_ERROR_SESSION_CLOSED` | 1004 | `Session closed` |
| `SWOOLE_ERROR_SESSION_NOT_EXIST` | 1005 | `Session not exist` |
| `SWOOLE_ERROR_SESSION_INVALID_ID` | 1006 | `Session invalid id` |
| `SWOOLE_ERROR_SESSION_DISCARD_TIMEOUT_DATA` | 1007 | `Session discard timeout data` |
| `SWOOLE_ERROR_SESSION_DISCARD_DATA` | 1008 | `Session discard data` |
| `SWOOLE_ERROR_OUTPUT_BUFFER_OVERFLOW` | 1009 | `Output buffer overflow` |
| `SWOOLE_ERROR_OUTPUT_SEND_YIELD` | 1010 | `Output send yield` |

### TLS handshakes and certificates :id=error-tls

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_SSL_NOT_READY` | 1011 | `SSL not ready` |
| `SWOOLE_ERROR_SSL_CANNOT_USE_SENFILE` | 1012 | `SSL cannot use senfile` |
| `SWOOLE_ERROR_SSL_EMPTY_PEER_CERTIFICATE` | 1013 | `SSL empty peer certificate` |
| `SWOOLE_ERROR_SSL_VERIFY_FAILED` | 1014 | `SSL verify failed` |
| `SWOOLE_ERROR_SSL_BAD_CLIENT` | 1015 | `SSL bad client` |
| `SWOOLE_ERROR_SSL_BAD_PROTOCOL` | 1016 | `SSL bad protocol` |
| `SWOOLE_ERROR_SSL_RESET` | 1017 | `SSL reset` |
| `SWOOLE_ERROR_SSL_HANDSHAKE_FAILED` | 1018 | `SSL handshake failed` |
| `SWOOLE_ERROR_SSL_CREATE_CONTEXT_FAILED` | 1019 | `SSL create context failed` |
| `SWOOLE_ERROR_SSL_CREATE_SESSION_FAILED` | 1020 | `SSL create session failed` |

### Packets and protocol parsing :id=error-packet

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_PACKAGE_LENGTH_TOO_LARGE` | 1201 | `Package length too large` |
| `SWOOLE_ERROR_PACKAGE_LENGTH_NOT_FOUND` | 1202 | `Package length not found` |
| `SWOOLE_ERROR_DATA_LENGTH_TOO_LARGE` | 1203 | `Data length too large` |
| `SWOOLE_ERROR_PACKAGE_MALFORMED_DATA` | 1204 | `Package malformed data` |

### Task dispatch and timeouts :id=error-tasks

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_TASK_PACKAGE_TOO_BIG` | 2001 | `Task package too big` |
| `SWOOLE_ERROR_TASK_DISPATCH_FAIL` | 2002 | `Task dispatch fail` |
| `SWOOLE_ERROR_TASK_TIMEOUT` | 2003 | `Task timeout` |

### HTTP/2 :id=error-http2

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_HTTP2_STREAM_ID_TOO_BIG` | 3001 | `Http2 stream id too big` |
| `SWOOLE_ERROR_HTTP2_STREAM_NO_HEADER` | 3002 | `Http2 stream no header` |
| `SWOOLE_ERROR_HTTP2_STREAM_NOT_FOUND` | 3003 | `Http2 stream not found` |
| `SWOOLE_ERROR_HTTP2_STREAM_IGNORE` | 3004 | `Http2 stream ignore` |
| `SWOOLE_ERROR_HTTP2_SEND_CONTROL_FRAME_FAILED` | 3005 | `Http2 send control frame failed` |
| `SWOOLE_ERROR_HTTP2_INTERNAL_ERROR` | 3006 | `Http2 internal error` |
| `SWOOLE_ERROR_HTTP2_TOO_MANY_STREAMS` | 3008 | `Unknown error 3008` |

`6.3.3` registers `SWOOLE_ERROR_HTTP2_TOO_MANY_STREAMS` but returns `Unknown error 3008` for it. Compare the error code in application logic.

### Asynchronous I/O, clients and sockets :id=error-io

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_AIO_BAD_REQUEST` | 4001 | `Aio bad request` |
| `SWOOLE_ERROR_AIO_CANCELED` | 4002 | `Aio canceled` |
| `SWOOLE_ERROR_AIO_TIMEOUT` | 4003 | `Aio timeout` |
| `SWOOLE_ERROR_CLIENT_NO_CONNECTION` | 5001 | `Client no connection` |
| `SWOOLE_ERROR_SOCKET_CLOSED` | 6001 | `Socket closed` |
| `SWOOLE_ERROR_SOCKET_POLL_TIMEOUT` | 6002 | `Socket poll timeout` |
| `SWOOLE_ERROR_SOCKET_NOT_EXISTS` | 6003 | `Socket not exists` |

### SOCKS5 proxies :id=error-socks5

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_SOCKS5_UNSUPPORT_VERSION` | 7001 | `Socks5 unsupport version` |
| `SWOOLE_ERROR_SOCKS5_UNSUPPORT_METHOD` | 7002 | `Socks5 unsupport method` |
| `SWOOLE_ERROR_SOCKS5_AUTH_FAILED` | 7003 | `Socks5 auth failed` |
| `SWOOLE_ERROR_SOCKS5_SERVER_ERROR` | 7004 | `Socks5 server error` |
| `SWOOLE_ERROR_SOCKS5_HANDSHAKE_FAILED` | 7005 | `Socks5 handshake failed` |
| `SWOOLE_ERROR_SOCKS5_CONNECT_FAILED` | 7006 | `Socks5 connect failed` |

### HTTP and HTTP proxies :id=error-http

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_HTTP_PROXY_HANDSHAKE_ERROR` | 7101 | `Http proxy handshake error` |
| `SWOOLE_ERROR_HTTP_INVALID_PROTOCOL` | 7102 | `Http invalid protocol` |
| `SWOOLE_ERROR_HTTP_PROXY_HANDSHAKE_FAILED` | 7103 | `Http proxy handshake failed` |
| `SWOOLE_ERROR_HTTP_PROXY_BAD_RESPONSE` | 7104 | `Http proxy bad response` |
| `SWOOLE_ERROR_HTTP_CONFLICT_HEADER` | 7105 | `Http conflict header` |
| `SWOOLE_ERROR_HTTP_CONTEXT_UNAVAILABLE` | 7106 | `Http context unavailable` |
| `SWOOLE_ERROR_HTTP_COOKIE_UNAVAILABLE` | 7107 | `Http cookie unavailable` |

### WebSocket :id=error-websocket

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_WEBSOCKET_BAD_CLIENT` | 8501 | `Websocket bad client` |
| `SWOOLE_ERROR_WEBSOCKET_BAD_OPCODE` | 8502 | `Websocket bad opcode` |
| `SWOOLE_ERROR_WEBSOCKET_UNCONNECTED` | 8503 | `Websocket unconnected` |
| `SWOOLE_ERROR_WEBSOCKET_HANDSHAKE_FAILED` | 8504 | `Websocket handshake failed` |
| `SWOOLE_ERROR_WEBSOCKET_PACK_FAILED` | 8505 | `Websocket pack failed` |
| `SWOOLE_ERROR_WEBSOCKET_UNPACK_FAILED` | 8506 | `Websocket unpack failed` |
| `SWOOLE_ERROR_WEBSOCKET_INCOMPLETE_PACKET` | 8507 | `Websocket incomplete packet` |

### Server startup and resource limits :id=error-server

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_SERVER_MUST_CREATED_BEFORE_CLIENT` | 9001 | `Server must created before client` |
| `SWOOLE_ERROR_SERVER_TOO_MANY_SOCKET` | 9002 | `Server too many socket` |
| `SWOOLE_ERROR_SERVER_WORKER_TERMINATED` | 9003 | `Server worker terminated` |
| `SWOOLE_ERROR_SERVER_INVALID_LISTEN_PORT` | 9004 | `Server invalid listen port` |
| `SWOOLE_ERROR_SERVER_TOO_MANY_LISTEN_PORT` | 9005 | `Server too many listen port` |
| `SWOOLE_ERROR_SERVER_PIPE_BUFFER_FULL` | 9006 | `Server pipe buffer full` |
| `SWOOLE_ERROR_SERVER_NO_IDLE_WORKER` | 9007 | `Server no idle worker` |
| `SWOOLE_ERROR_SERVER_ONLY_START_ONE` | 9008 | `Server only start one` |

### Server operations and workers :id=error-worker

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_SERVER_SEND_IN_MASTER` | 9009 | `Server send in master` |
| `SWOOLE_ERROR_SERVER_INVALID_REQUEST` | 9010 | `Server invalid request` |
| `SWOOLE_ERROR_SERVER_CONNECT_FAIL` | 9011 | `Server connect fail` |
| `SWOOLE_ERROR_SERVER_INVALID_COMMAND` | 9012 | `Server invalid command` |
| `SWOOLE_ERROR_SERVER_IS_NOT_REGULAR_FILE` | 9013 | `Server is not regular file` |
| `SWOOLE_ERROR_SERVER_SEND_TO_WOKER_TIMEOUT` | 9014 | `Server send to woker timeout` |
| `SWOOLE_ERROR_SERVER_INVALID_CALLBACK` | 9015 | `Server invalid callback` |
| `SWOOLE_ERROR_SERVER_UNRELATED_THREAD` | 9016 | `Server unrelated thread` |
| `SWOOLE_ERROR_SERVER_WORKER_EXIT_TIMEOUT` | 9101 | `Server worker exit timeout` |
| `SWOOLE_ERROR_SERVER_WORKER_ABNORMAL_PIPE_DATA` | 9102 | `Server worker abnormal pipe data` |
| `SWOOLE_ERROR_SERVER_WORKER_UNPROCESSED_DATA` | 9103 | `Server worker unprocessed data` |

### Coroutine state and synchronization :id=error-coroutine

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_CO_OUT_OF_COROUTINE` | 10001 | `Coroutine out of coroutine` |
| `SWOOLE_ERROR_CO_HAS_BEEN_BOUND` | 10002 | `Coroutine has been bound` |
| `SWOOLE_ERROR_CO_HAS_BEEN_DISCARDED` | 10003 | `Coroutine has been discarded` |
| `SWOOLE_ERROR_CO_MUTEX_DOUBLE_UNLOCK` | 10004 | `Coroutine mutex double unlock` |
| `SWOOLE_ERROR_CO_BLOCK_OBJECT_LOCKED` | 10005 | `Coroutine block object locked` |
| `SWOOLE_ERROR_CO_BLOCK_OBJECT_WAITING` | 10006 | `Coroutine block object waiting` |

### Coroutine scheduling and contexts :id=error-context

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_CO_YIELD_FAILED` | 10007 | `Coroutine yield failed` |
| `SWOOLE_ERROR_CO_GETCONTEXT_FAILED` | 10008 | `Coroutine getcontext failed` |
| `SWOOLE_ERROR_CO_SWAPCONTEXT_FAILED` | 10009 | `Coroutine swapcontext failed` |
| `SWOOLE_ERROR_CO_MAKECONTEXT_FAILED` | 10010 | `Coroutine makecontext failed` |
| `SWOOLE_ERROR_CO_IOCPINIT_FAILED` | 10011 | `Coroutine iocpinit failed` |
| `SWOOLE_ERROR_CO_PROTECT_STACK_FAILED` | 10012 | `Coroutine protect stack failed` |
| `SWOOLE_ERROR_CO_STD_THREAD_LINK_ERROR` | 10013 | `Coroutine std thread link error` |
| `SWOOLE_ERROR_CO_DISABLED_MULTI_THREAD` | 10014 | `Coroutine disabled multi thread` |

### Coroutine cancellation, timeouts and shutdown :id=error-cancel

| Constant | Value | Message |
| --- | --- | --- |
| `SWOOLE_ERROR_CO_CANNOT_CANCEL` | 10015 | `Coroutine cannot cancel` |
| `SWOOLE_ERROR_CO_NOT_EXISTS` | 10016 | `Coroutine not exists` |
| `SWOOLE_ERROR_CO_CANCELED` | 10017 | `Coroutine canceled` |
| `SWOOLE_ERROR_CO_TIMEDOUT` | 10018 | `Coroutine timedout` |
| `SWOOLE_ERROR_CO_SOCKET_CLOSE_WAIT` | 10019 | `Coroutine socket close wait` |

## Linux error codes :id=linux

System error numbers vary by platform and architecture. This table uses Linux x86-64.

| C Name          | Value | Description |
| --------------- | ----- | -------------------------------------------- |
| Success         | 0     | Success |
| EPERM           | 1     | Operation not permitted |
| ENOENT          | 2     | No such file or directory |
| ESRCH           | 3     | No such process |
| EINTR           | 4     | Interrupted system call |
| EIO             | 5     | I/O error |
| ENXIO           | 6     | No such device or address |
| E2BIG           | 7     | Arg list too long |
| ENOEXEC         | 8     | Exec format error |
| EBADF           | 9     | Bad file number |
| ECHILD          | 10    | No child processes |
| EAGAIN          | 11    | Try again |
| ENOMEM          | 12    | Out of memory |
| EACCES          | 13    | Permission denied |
| EFAULT          | 14    | Bad address |
| ENOTBLK         | 15    | Block device required |
| EBUSY           | 16    | Device or resource busy |
| EEXIST          | 17    | File exists |
| EXDEV           | 18    | Cross-device link |
| ENODEV          | 19    | No such device |
| ENOTDIR         | 20    | Not a directory |
| EISDIR          | 21    | Is a directory |
| EINVAL          | 22    | Invalid argument |
| ENFILE          | 23    | File table overflow |
| EMFILE          | 24    | Too many open files |
| ENOTTY          | 25    | Not a tty device |
| ETXTBSY         | 26    | Text file busy |
| EFBIG           | 27    | File too large |
| ENOSPC          | 28    | No space left on device |
| ESPIPE          | 29    | Illegal seek |
| EROFS           | 30    | Read-only file system |
| EMLINK          | 31    | Too many links |
| EPIPE           | 32    | Broken pipe |
| EDOM            | 33    | Math argument out of domain |
| ERANGE          | 34    | Math result not representable |
| EDEADLK         | 35    | Resource deadlock would occur |
| ENAMETOOLONG    | 36    | Filename too long |
| ENOLCK          | 37    | No record locks available |
| ENOSYS          | 38    | Function not implemented |
| ENOTEMPTY       | 39    | Directory not empty |
| ELOOP           | 40    | Too many symbolic links encountered |
| EWOULDBLOCK     | 41    | Same as EAGAIN |
| ENOMSG          | 42    | No message of desired type |
| EIDRM           | 43    | Identifier removed |
| ECHRNG          | 44    | Channel number out of range |
| EL2NSYNC        | 45    | Level 2 not synchronized |
| EL3HLT          | 46    | Level 3 halted |
| EL3RST          | 47    | Level 3 reset |
| ELNRNG          | 48    | Link number out of range |
| EUNATCH         | 49    | Protocol driver not attached |
| ENOCSI          | 50    | No CSI structure available |
| EL2HLT          | 51    | Level 2 halted |
| EBADE           | 52    | Invalid exchange |
| EBADR           | 53    | Invalid request descriptor |
| EXFULL          | 54    | Exchange full |
| ENOANO          | 55    | No anode |
| EBADRQC         | 56    | Invalid request code |
| EBADSLT         | 57    | Invalid slot |
| EDEADLOCK       | 58    | Same as EDEADLK |
| EBFONT          | 59    | Bad font file format |
| ENOSTR          | 60    | Device not a stream |
| ENODATA         | 61    | No data available |
| ETIME           | 62    | Timer expired |
| ENOSR           | 63    | Out of streams resources |
| ENONET          | 64    | Machine is not on the network |
| ENOPKG          | 65    | Package not installed |
| EREMOTE         | 66    | Object is remote |
| ENOLINK         | 67    | Link has been severed |
| EADV            | 68    | Advertise error |
| ESRMNT          | 69    | Srmount error |
| ECOMM           | 70    | Communication error on send |
| EPROTO          | 71    | Protocol error |
| EMULTIHOP       | 72    | Multihop attempted |
| EDOTDOT         | 73    | RFS specific error |
| EBADMSG         | 74    | Not a data message |
| EOVERFLOW       | 75    | Value too large for defined data type |
| ENOTUNIQ        | 76    | Name not unique on network |
| EBADFD          | 77    | File descriptor in bad state |
| EREMCHG         | 78    | Remote address changed |
| ELIBACC         | 79    | Cannot access a needed shared library |
| ELIBBAD         | 80    | Accessing a corrupted shared library |
| ELIBSCN         | 81    | A .lib section in an .out is corrupted |
| ELIBMAX         | 82    | Linking in too many shared libraries |
| ELIBEXEC        | 83    | Cannot exec a shared library directly |
| EILSEQ          | 84    | Illegal byte sequence |
| ERESTART        | 85    | Interrupted system call should be restarted |
| ESTRPIPE        | 86    | Streams pipe error |
| EUSERS          | 87    | Too many users |
| ENOTSOCK        | 88    | Socket operation on non-socket |
| EDESTADDRREQ    | 89    | Destination address required |
| EMSGSIZE        | 90    | Message too long |
| EPROTOTYPE      | 91    | Protocol wrong type for socket |
| ENOPROTOOPT     | 92    | Protocol not available |
| EPROTONOSUPPORT | 93    | Protocol not supported |
| ESOCKTNOSUPPORT | 94    | Socket type not supported |
| EOPNOTSUPP      | 95    | Operation not supported on transport |
| EPFNOSUPPORT    | 96    | Protocol family not supported |
| EAFNOSUPPORT    | 97    | Address family not supported by protocol |
| EADDRINUSE      | 98    | Address already in use |
| EADDRNOTAVAIL   | 99    | Cannot assign requested address |
| ENETDOWN        | 100   | Network is down |
| ENETUNREACH     | 101   | Network is unreachable |
| ENETRESET       | 102   | Network dropped |
| ECONNABORTED    | 103   | Software caused connection |
| ECONNRESET      | 104   | Connection reset by |
| ENOBUFS         | 105   | No buffer space available |
| EISCONN         | 106   | Transport endpoint is already connected |
| ENOTCONN        | 107   | Transport endpoint is not connected |
| ESHUTDOWN       | 108   | Cannot send after transport endpoint shutdown |
| ETOOMANYREFS    | 109   | Too many references: cannot splice |
| ETIMEDOUT       | 110   | Connection timed |
| ECONNREFUSED    | 111   | Connection refused |
| EHOSTDOWN       | 112   | Host is down |
| EHOSTUNREACH    | 113   | No route to host |
| EALREADY        | 114   | Operation already |
| EINPROGRESS     | 115   | Operation now in |
| ESTALE          | 116   | Stale NFS file handle |
| EUCLEAN         | 117   | Structure needs cleaning |
| ENOTNAM         | 118   | Not a XENIX-named |
| ENAVAIL         | 119   | No XENIX semaphores |
| EISNAM          | 120   | Is a named type file |
| EREMOTEIO       | 121   | Remote I/O error |
| EDQUOT          | 122   | Quota exceeded |
| ENOMEDIUM       | 123   | No medium found |
| EMEDIUMTYPE     | 124   | Wrong medium type |
| ECANCELED       | 125   | Operation Canceled |
| ENOKEY          | 126   | Required key not available |
| EKEYEXPIRED     | 127   | Key has expired |
| EKEYREVOKED     | 128   | Key has been revoked |
| EKEYREJECTED    | 129   | Key was rejected by service |
| EOWNERDEAD      | 130   | Owner died |
| ENOTRECOVERABLE | 131   | State not recoverable |
| ERFKILL         | 132   | Operation not possible due to RF-kill |
| EHWPOISON       | 133   | Memory page has hardware error |
