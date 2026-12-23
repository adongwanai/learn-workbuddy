

## 第 3 号请求收到了第 3 号回复，就对了吗？

桌面助手开了两个标签，一个是你比较两份 README 时写笔记的项目，另一个也有一份配图说明。你在第一个标签里发出「检查配图说明」。回来的消息带着正确的请求编号 `3`。能确定助手检查了第一个项目的文件吗？

先试着补完这句话。「请把编号为（甲）的请求，交给编号为（乙）的会话。」如果两个空都填 `3`，下一次追加一句「只看标题」时，哪个数该变？

[上一章](/zh/s05/)里，窗口通过一座叫 Preload 的桥传话。桥把 `agent/message` 和那句话放进队列，主进程 Main 取出来，自己调用模型和工具。消息里没说是哪一个项目。就算再加上请求编号，也还缺一条线索。

第一次来这里，先把**会话**理解成一张记录，上面写着工作目录和到目前为止的对话。助手每次可以请模型回答，也可以先执行模型请求的工具，再把结果交回模型。这一串动作叫助手循环。安排这些动作的外围程序叫 Harness。本章引入一个专门管理会话、接收调用的后台服务，叫 **Sidecar**。

我们要追两条线。一条从点击发送追到会话里多了几条消息，另一条从日志里的一句中文追到内存里的几个字节。读到最后，请用它们判断一次断线会丢什么。只看这篇和[教学代码](/s06/code.py)就够了，不需要安装 Electron。

<a id="picture"></a>

## 先数进程，再顺着箭头找人

![左上蓝色 Main 启动紫色 Sidecar，右边是本机连接和多份命令行会话。下方的环单独说明近期日志怎样覆盖。](/s06/sidecar-arch.svg)

[英文原图](/s06/sidecar-arch-en.svg) · [原章里的组件和双向通路](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md#L55-L86)

先遮住图的下半部。这是上游用来讲解桌面架构的设计图。左上角蓝框是 Main。它要管窗口、托盘、菜单和系统接口。如果助手循环也在这里跑，重任务可能抢占处理器和内存，严重故障可能带着窗口一起退出，更新助手也可能得重启整个应用。

紫箭头 `spawns` 表示启动一次。按图里的设计，Main 启动一个独立的 Node.js 子进程 Sidecar。两者各有自己的内存。接着 Main 通过黄色的 Unix Socket 与它来回传话。这是操作系统提供的本机通信端点。**启动服务和每次给服务发消息，是两个动作。** 读图时别把紫箭头当成每条请求的路线。

右上黑箭头从服务指向连接，再向下指向绿色的命令行会话。服务决定把任务交给哪个会话，管启动、查询状态、关闭，这部分叫**控制面**。具体会话里运行助手循环、使用工具，这部分叫**执行面**。图上 A、B、C 代表可分别管理的会话。下文案例 A 到 F 是几次实验，和图上的会话字母无关。

现在揭开[本章真正的启动代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L459-L482)。这里有创建子进程的语句吗？

| 看谁启动谁 | 两端怎样配合 |
|---|---|
| s05 的 Python 示例 | Renderer 负责显示，Main 负责处理。两个应用进程用两条队列传话。桥在显示这一侧 |
| s06 的 Python 示例 | 同一个进程里创建服务对象和客户端。客户端另开一条后台线程处理连接。一段程序可以分几路运行，每一路叫一条线程，同一进程的线程能访问同一份内存。这里连窗口也用终端代替了 |
| 上图的设计 | Main 和 Sidecar 分属两个进程，服务还可为每个会话单独启动命令行程序 |

所以从 s05 带来的，是桌面端和执行端需要分工的问题。本章重点看双方约定怎样传话。同进程的演示不能验证崩溃隔离，也没有保证多个请求能同时执行。

<a id="connect"></a>

## 把一次提问放进三次来回里

<a class="step-link" href="#walk-A" data-jump="A01">请求编号加一，带上会话编号和问题 · 看第 1 步 ↗</a>

远程过程调用简称 **RPC**。意思是「把要调用的函数名和参数交给另一端，请它算完传回结果」。这里两端都在本机。JSON-RPC 约定用一组有名字的字段把这件事写下来。

先看[连接的建立](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L419-L439)。`socketpair()` 一次给出两端已经接通的套接字。服务端交给后台线程，客户端留在 Main 这边。源码没有创建带路径的监听口。[原章讲解](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md#L264-L274)提到内存队列，这里请以具体调用为准。代码里暂停的 0.05 秒能给线程一点时间，单凭时间到了还不能断定服务准备好了。

来跟一遍案例 A。实验沿用普通入口的前三次调用，把工作目录换成示例路径 `/proj`，固定时钟，让会话编号每次都好认。我们让模型替身只答一句「已收到。」核对时保留了本章的线程和消息处理代码，把套接字的两端换成两条内存队列来传字节。案例里的目录、模型回答都是预设的，没去读项目文件。

| 客户端依次请求 | 服务端做什么 | 客户端拿到什么 |
|---|---|---|
| 1　`sidecar/ping` | 记下收到探活消息，计算已过的秒数 | `status` 为 `ok`。至少这一问得到了回答 |
| 2　`session/create` | 新建一张会话记录，写上 `/proj` | `sessionId` 为 `sess_1000` |
| 3　`agent/send` | 先找这张记录，才有机会做下一步 | 这一问的回复仍带 `id` 为 3 |

[编号从 0 开始，每次先加 1](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L441-L448)。第 3 次请求把两个编号都带上了。为方便阅读，下面把中文直接写出来。实际发送时，序列化函数会把它写成转义序列。

```json
{"jsonrpc":"2.0","method":"agent/send","params":{"sessionId":"sess_1000","message":"检查配图说明"},"id":3}
```

`method` 指名要做什么，`params` 带上这次要用的参数。**外面的 id 配对一次来回，里面的 sessionId 找回一段对话。** 如果紧接着追问「只看标题」，同一客户端下一次请求就用 4，会话仍写 `sess_1000`。切到另一个项目，先要有那个项目自己的会话，再把它的编号交给服务。脚本入口只创建一个会话，两个标签是让你想清字段用途的设想。

有编号还得有人核对。回看上面链接的最后三行，客户端发完就等，收到一条便返回。先给它预放一条 `id` 为 0 的老回复，再发第 1 次请求，实测它原样交回了 0。它没检查编号，也没给这次等待设置期限。s05 留下的旧回复问题，只解决了一半。

<a id="frame"></a>

## 读到半条消息，该不该去查会话？

<a class="step-link" href="#walk-A" data-jump="A02">在第一个换行处切开，解析前一行 · 看第 2 步 ↗</a>

把套接字想成一串连续到达的字节。发送方写两次，接收方可能第一次只拿到半条，也可能一次拿到两条。下面故意只留编号来观察边界，`\n` 表示真正的换行。

```text
第一次收到    {"id"
第二次收到    :1}\n{"id":2}\n{"id":3}
随后对端关闭
```

写下连续三次读取的结果。第三段有右花括号，能交给处理函数吗？

[发送端](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L153-L160)把一份对象写成 JSON 文本，在最后补一个换行，再编码成 UTF-8 字节发出去。[接收端](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L162-L173)每次最多取 65,536 字节，先存在这条连接的 `_recv_buffer` 里。找不到换行就继续取。找到后只在第一个换行处切开，左边解码并解析，右边留给下一次。这样读日志时也容易看清每条消息，无须先读一个表示长度的数字。

本机把上面两块字节依次交给原函数，得到了编号 1、编号 2、`None`。第三段缺换行，等到对端关闭也没凑齐一条。若收到的整行本身就无法解析，例如只有一个问号和换行，[连接处理循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L365-L380)会退出，随后[关闭连接并记日志](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L395-L396)。这两种情况都还没走到查方法那一步。接收用的这块内存也没有下文日志缓冲区的容量限制。

<a id="route"></a>

## 先按方法名查一次，再按会话编号查一次

<a class="step-link" href="#walk-A" data-jump="A03">先记日志，再按完整的方法名找处理函数 · 看第 3 步 ↗</a>

Sidecar 刚创建时就[准备了两张表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L195-L224)。第一张 `rpc_handlers` 用方法名找负责干活的函数，也就是 handler。第二张 `sessions` 用会话编号找记录。先用手指沿第 3 号请求里的斜杠读一遍，看看能否在第一张表里找到完整的名字。

| 方法名前半段 | 本章实际登记的后半段 | 查到之后做什么 |
|---|---|---|
| `sidecar/` | `ping`、`status`、`shutdown` | 探活、看状态、请求关闭 |
| `session/` | `create`、`list`、`destroy` | 创建、列出、删除会话 |
| `agent/` | `send` | 把一句话交给指定会话 |
| `tool/` | `list` | 返回三条工具简介 |
| `memory/` | `getProfile` | 返回指向 s11 用户记忆和 s10 工作区记忆的占位文字 |

一共 9 个方法。斜杠便于按用途分组，程序直接拿完整名字查字典。每收到一条可处理的请求，服务都[先记方法和请求编号，后查函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L376-L385)。所以日志里出现 `RPC: agent/send (id=3)`，只证明服务已经读到这条请求。

进入 [`_handle_agent_send`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L284-L296)，才查第二张表。如果没提供会话编号或文字，函数会把缺少的那一项当作空字符串。编号找不到就立即返回。找到了，才把编号和文字的前 80 个字符写进日志，接着进入助手循环。

来看看案例 A 找到的那张记录。[创建函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L247-L258)把时钟换算成整数毫秒，前面加上 `sess_`。案例里时钟固定在 1 秒。记录里还写下创建时间、工作目录、模式、模型、状态和消息列表。默认目录取启动时的当前目录，模式默认 `craft`，模型默认取环境里的设置。刚创建就写 `running`，消息列表仍然是空的。

这里有个影响两个标签的小陷阱。本机固定住时钟，再以另一个目录 `/other` 创建一次，返回的仍是 `sess_1000`。新记录覆盖了原记录，旧对话也随之消失。要可靠地区分项目，还要防止两个会话拿到相同的编号。

<a id="agent"></a>

## 什么时候才算把一句话记进会话？

<a class="step-link" href="#walk-A" data-jump="A05">把目录放进指令，带临时问题列表调用模型替身 · 看第 5 步 ↗</a>

试着盯住 `session["messages"]`。在日志已经出现「检查配图说明」的瞬间，里面一定有这六个字吗？

1. [准备模型请求](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L308-L325)时，程序把目录 `/proj` 写进给模型的指令。它把旧消息列表和新问题拼起来，得到一份临时列表。会话原来的列表还没换掉。案例 A 创建记录时特意写了模型名 `declared`，模型替身实际收到的却是环境里设置的 `offline`。这里还没有按会话配置选择模型。
2. [请求模型](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L327-L335)时，一次回答的上限设为 8,000 个 token，也就是模型计量文字的单位。先把整份回答追加到临时列表。如果停止原因不是 `tool_use`，就跳出循环。案例 A 直接走了这条路。
3. [保存并取出回答](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L352-L361)时，程序才把临时列表交给会话，将状态改为 `idle`，也就是空闲。它只把最后一次回答里的文本块依序拼起来，交回调用者。

会话现在有两条消息。下面是 Main 收到的整份答复。它能说明找到了哪个会话吗？单看这一行，没有会话编号。要回头找第 3 号请求和服务端查表的结果。

```json
{"jsonrpc":"2.0","result":{"response":"已收到。"},"id":3}
```

再往前追一步。模型说「已收到」，这次并没请求工具。把目录写进指令，也没有把目录里的文件交给模型。到这里，我们还不能说配图说明检查完了。

**如果回答里有工具请求呢？** [工具列表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L274-L282)列出 `bash`、`read_file`、`write_file`，这一轮实际给模型的说明只有 `bash`。[执行分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L337-L350)逐个找类型为 `tool_use` 的块，直接取 `command`，缺少时用空字符串。它没再按工具名分派，也没接上 s04 的审批。

原函数会在会话目录里把文字交给系统命令解释器，等待上限为 120 秒。它把标准输出和错误输出接起来，去掉首尾空白，保留前 50,000 个字符。工具执行时的普通异常会变成一段 `Error` 文字。程序按每次工具调用自己的编号配回结果，合成一条用户消息，再问模型。这里没有限制循环轮数。连接处理线程要等这次循环返回，才能在同一连接上读下一问。

本机另用替身给出一条工具请求和固定输出 `MOCK DATA`，没有运行命令。历史变为四条，依次是问题、工具请求、工具结果、最后回答。日志只看到命令预览，最多 60 个字符，找不到这段输出。原章的一般入口可能调用真实模型和执行命令，读这段分支用纸笔即可。

<a id="errors"></a>

## 同样没有回答，先在哪一步停了？

<a class="step-link" href="#walk-B" data-jump="B04">用 sess_9999 查会话表 · 看第 4 步 ↗</a>

每次从同样的空会话重新开始。保留编号 3，只改一处。先猜哪一次会留下「检查配图说明」的日志，哪一次连助手循环都进不去。

| 案例 | 相对 A 改了什么 | 第一处走不同路的地方 | 返回给 Main 的字段 |
|---|---|---|---|
| A | 无 | 两张表都查到，模型正常返回 | `result.response` 是「已收到。」 |
| B | 会话编号换成 `sess_9999` | 第二张表没这张记录 | `result.error` 是 `session not found` |
| C | 方法换成 `session/send` | 第一张表没这个方法 | 外层 `error.code` 为 `-32601` |
| D | 模型替身抛出普通异常 | 两次查表都成功，调用模型时出错 | 外层 `error.code` 为 `-32603` |

B 和 C 都没有调用模型。D 的日志里先出现提问预览，后出现 `RPC error: agent/send: offline failure`。B、C、D 的原会话里都还没有消息，状态仍写着 `running`。光看状态会误判。

为什么 B 的错误藏得更深？[服务端的三条返回路径](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L382-L394)可以逐条指给你看。B 的处理函数正常返回了一个字典，服务把整个字典放进 `result`。C 找不到方法，D 执行时抛出异常，服务都直接在回复外层写 `error`，带上错误码和说明。四种回复无一例外都带回了 3。

[终端显示代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L517-L524)只检查最外层有没有 `error`。拿 B 的实际答复按下一行去取 `result["response"]`，本机会得到 `KeyError`，因为这个字段根本不存在。这里是对返回值单独做的取值实验。普通入口沿用自己创建的会话，不会让你在提问时手动改编号。

现在你能判断哪条日志最有用了。只有方法名的日志还分不清 A、B、D。带会话编号的提问预览把 B 排除了。要区分 A 和 D，再看错误日志、回复和保存后的消息。

<a id="inspect"></a>

## 查一次日志，会用掉下一个请求编号吗？

[交互入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L484-L516)接收普通问题，也识别三个特殊输入。假设刚收到 A 的回复，现在依次输入下面三项。

| 输入 | 到哪儿取 | 能看见什么 |
|---|---|---|
| `/logs` | 直接读同一个服务对象的内存 | 解码后的末尾最多 2,000 个字符 |
| `/status` | 发出第 4 号 `sidecar/status` | 会话数、日志已用字节和容量、处理函数个数 |
| `/sessions` | 发出第 5 号 `session/list` | 每个会话的编号、状态和工作目录 |

这里的编号次序按代码推得。只有后两项经过 RPC。`/logs` 能直接看到对象，是同一进程的便利。[状态函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L234-L245)还返回一个「日志是否已满」的字段，终端没打印它。它统计的是会话张数，空闲的也算。探活回复里的运行时长从[类定义处的时间](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L398-L398)起算，不能当成某一次会话的年龄。

注意，查状态本身也要留日志。本机另起一次实验，创建完会话立即查状态，处理函数读到 348 个已用字节，容量 1,048,576 字节，已经算进刚写的那行查询。这是固定时钟和目录下的一次读数。换个目录，字节数也可能变。

日志由服务[主动写入](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L226-L230)。每行有时分秒、`[sidecar]`、正文和换行。注册方法、新建连接、收到请求、创建会话、部分提问和工具调用、出错或断开，都能留下痕迹。想追最近发生了什么，可以用它。想找完整对话，要看会话记录。长期审计还得另存。

<a id="ring"></a>

## 六个字节够放「中文」，为什么分开读会坏？

<a class="step-link" href="#walk-E" data-jump="E01">按容量分配字节数组 · 看第 1 步 ↗</a>

回看原图下半部。蓝色虚线环和五个蓝点画的是一圈可反复使用的位置。中间的 `bounded` 表示容量有上限，蓝点个数不规定容量。绿色点指向下一次要写的位置，黄色点提示从哪里读。[本章的环形缓冲区](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L79-L102)只保存一个写入位置，读取时自己算起点，不维护第二个移动的指针。

把原来 1 MiB（1,048,576 字节）的日志区缩成六个格子，每格放一个字节。为了看清覆盖过程，接下来直接给缓冲区写两段测试文字，不带时钟和日志前缀。先写 `ab`，再写「中文」。你猜会留下一个字、两个字，还是有一个字会变成乱码？

[写入函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L104-L112)先把文字编码成 UTF-8。传进来的如果已经是字节，就直接使用。下面用两位十六进制数记一个字节。`a` 是 `61`，`b` 是 `62`，「中」占 `E4 B8 AD`，「文」占 `E6 96 87`。格子从 0 开始数。每写一格就把位置加一，再除以容量取余数，越过末尾就回到 0。

| 案例 E 的写入过程 | 格 0 | 格 1 | 格 2 | 格 3 | 格 4 | 格 5 | 下一格 |
|---|---|---|---|---|---|---|---|
| 先写 ab | 61 | 62 | — | — | — | — | 2 |
| 第二次写入，先放完「中」 | 61 | 62 | E4 | B8 | AD | — | 5 |
| 再放「文」的第一个字节 | 61 | 62 | E4 | B8 | AD | E6 | 0 |
| 写完，最早的 ab 被覆盖 | 96 | 87 | E4 | B8 | AD | E6 | 2 |

中间两行是把第二次写入放慢到逐个字节的纸上推演。原函数给写入和整次读取各加了一把锁。一次写还没结束，另一个调用 `read_all()` 的线程得等一等。

[读取时先判断写满了没有](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L114-L133)。没满，从 0 读到下一格之前。满了，下一次将被覆盖的格子恰好是现存最老的那个。累计写入 8，实际保留 6，下一格为 2。于是先读格 2 到 5，再读格 0 和 1。

```text
按存放位置看    96 87 E4 B8 AD E6
按写入先后读    E4 B8 AD E6  +  96 87
拼好再解码      中       文
```

「文」的三个字节跨过了数组末尾，但都还在。[原章的 JavaScript 示意](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md#L150-L171)分两段各自转成文字才相加，还省掉了没写满的判断。用 Python 试着按两段分别解码，读出了「中」和三个替换符。固定版 Python 先拼字节，再一次解码，实测读出「中文」。

原图左下写着读写为 `O(1)`。在这里可以说，写一个字节、移动一次指针只需固定几步。写一大段要逐个处理字节，读完整个缓冲区也要拼接、解码。容量固定限制了原数组的大小，没限制会话历史的大小，也没让整段操作变成一步。

<a id="loss"></a>

## 只少一个格子，为什么多出两个替换符？

<a class="step-link" href="#walk-F" data-jump="F01">按容量分配字节数组 · 看第 1 步 ↗</a>

案例 F 保留同样两次写入，只把容量从 6 减到 5。先挡住最下面一行，找一找 `E4` 还在不在。

```text
按存放位置看    E6 96 87 B8 AD
从格 3 开始读   B8 AD  +  E6 96 87
整段解码        两个 U+FFFD，再接一个「文」
```

这一次累计仍写了 8 个字节，只能留下最近 5 个。「中」开头的 `E4` 已经被覆盖。剩下的 `B8` 和 `AD` 原本只能跟在开头字节后面，如今各自无法解码。`errors="replace"` 给这两处各放了一个替换符，编号为 `U+FFFD`。后面完整的「文」照常读出。其他损坏形式可能合成一个替换符，别拿替换符的个数倒推丢了多少字节。

把两次实验并排看。E 的字节散在两头，按顺序拼回去就能读。F 的字节已经少了，拼接也补不回来。验证时可以另拿一张纸，把每次来的字节都追加到右边，超过容量就划掉最左边一个。最后只解码一次。这种检查完全不需要知道指针移到了哪里。

<a id="disconnect"></a>

## 连接断了，日志和会话还在吗？

图的左下还写着「进程崩溃后可恢复」。要先问，哪个进程停了，保存这块内存的对象还在吗？

本机用两种方式核对。在有四条消息的工具实验里，关掉客户端，再用新客户端连接**原来的服务对象**。旧会话和工具预览还在。接着新建一个服务对象，它的会话表为空，日志从登记方法重新写起。前一种情况能读回旧内容，后一种情况即使拿着原编号，也没有用。这里换的是对象，没有制造真实崩溃，代码里也没有自动重连或持久存储。

再把「关掉」说具体些。

- [删除会话](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L260-L272)会从字典里删掉那一张记录。重复删除得到 `result.error`。删掉会话也不会顺手擦掉日志。
- [请求关闭服务](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L400-L403)会设置一个标志，返回 `shutting down`。处理连接的循环没有检查这个标志。本机在同一连接上紧接着发探活，仍然收到了 `ok`。
- [终端退出](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L487-L496)时，输入 `q`、`exit`、`quit`，或遇到输入结束、键盘中断都会跳出循环，空行只会继续等待。随后[先请求关闭，再由客户端关连接](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L526-L533)。对端读到连接结束，才走到这条连接的清理代码。

<a id="architecture"></a>

## 把桌面设计图和这份 Python 对上

现在把黄色框和下方的环放回整张图。图右下写着「命令行标准输出 → 环形缓冲区 → 套接字 → 界面」。这是把近期输出送回窗口的一条设计路线。Python 里只收集显式日志，`/logs` 本地读取。第 3 号请求的回复走套接字，根本不需要先从环里取出来。

[原章的完整路线](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md#L234-L260)还包含这几层。

1. Renderer 收到输入，经进程间通信 IPC 交给 Main。桌面入口 `index.js` 找到服务入口，示例用当前可执行程序启动它，通过 `--socket` 指定带主进程编号的路径。它给标准输入、标准输出和错误输出各配一条管道，另行监听后两条来收集服务自己的日志。
2. [Node.js 示例](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md#L186-L232)在服务入口 `sidecar-entry.js` 建会话表、方法表和缓冲区，用 `net.createServer` 建服务，`listen` 监听，Main 用 `net.createConnection` 连接。每条连接单独积累数据，收到一段就把其中带换行的完整消息逐条取出。图上的 `.workbuddy/sock`、文字里的 `/tmp/wb.sock` 和 `/tmp/workbuddy-sidecar.sock` 都是路径举例，双方得约好用同一个。
3. 服务还可以安排工具执行，维护 MCP 连接池，也就是供外部工具连接复用的一组资源。它为会话启动命令行程序。交互式程序可用伪终端 PTY 保留颜色、光标和终端信号行为。只需输入输出的工具可用更简单的管道 Pipe。单凭一条标准输出流，很难告诉对方改变窗口大小、停止任务、截取最近输出或重新接入。
4. 原文用 ACP 描述会话和调用方之间的通信约定。会话经 HTTP 把结果交还服务，服务经本机连接交给 Main，最后由 Main 通过 IPC 送回窗口。[原章另一张流程图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md#L12-L22)把桌面应用、服务管理器、HTTP 服务、助手运行时和 JSON 答复连起来，虚线画出保存运行状态与恢复的方向。s06 的 Python 脚本没有启动这个 HTTP 服务，也没有单独启动会话进程。

本机通信也可用命名管道。原章选择 Unix 域套接字，看重本机传输、双向读写，以及监听时能分别接待多条连接。原文还提到，本机通信不用绕经 TCP 的网络协议栈。本章没有测速度，多连接也不能单独保证慢任务不耽误别的请求。

最后对照[原文的报文和领域表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md#L108-L136)。原文先举了第 1 号 `session/create` 返回 `abc123`，再举第 2 号 `tool/execute` 返回输出。那组报文在解释字段。照抄第二个方法到本章 Python，会像 C 一样找不到方法。

| 原章还举过哪些用途 | 实现前要回到登记表核对的名字 |
|---|---|
| 会话发言、工具执行与权限、保存记忆设置 | `session/send`、`tool/execute`、`tool/permission`、`memory/saveSettings` |
| MCP 连接管理 | `mcp/` 下的 connect、disconnect、list |
| 技能管理 | `skill/` 下的 load、list、execute |
| 定时任务 | `automation/` 下的 create、update、list |

这些例子和[注释](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L180-L193)还提到的专家、连接器、权限等分组，都不能替代一次实际查表。

<a id="evidence"></a>

## 哪些现象能在离线复核中看到？

[原章的一般入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L18-L46)和离线导览用途不同。共享入口先处理参数，`--demo` 会显示本章承接关系、配图和资料提示，随后退出。[导览代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/mini_workbuddy/chapter_demo.py#L356-L405)根本没走到连接那一步。`--eval` 是另一条可能调用外部模型的路径。

普通路径先选择模型服务，尝试设置终端输入，再导入模型库并加载配置。[入口检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L60-L72)发现 `MODEL_ID` 缺失或为空就给出提示，服务不会启动。为什么助手循环里也检查了，还得在入口检查？如果等后台线程才退出，调用者可能只收到空结果。处理普通异常的分支也接不住 `SystemExit`。

本章依据上游 `8f74e678` 的独立教学实现。复核在临时目录内进行，未连接真实模型、网络或系统服务，也没有执行示例中的系统命令。

- A 到 D 使用构造的请求和模型替身。本机记录了原函数收发的对象、日志和最终会话状态。上面逐步展开的函数内部动作按源码解释。E 直接使用[上游六字节用例](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s06_ring_buffer_utf8_wrap.py#L77-L108)。F 为了只改变容量，保留了 E 的前缀。原测试的五字节例子直接写「中文」，写入位置为 1，解码结果相同。
- [回绕测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s06_ring_buffer_utf8_wrap.py#L64-L145)和[字节顺序测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s06_ring_buffer_adversarial.py#L46-L148)共 38 项直接通过。它们还检查了恰好写满、空写、没写满、单字节文字、多次绕圈、分块写入、重复读取，以及不同起点的重音字母、中文、表情和非法编码。测试中有一组用独立的先进先出队列逐字节核对。
- [入口测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s06_missing_model_id_hint.py#L27-L131)的三项断言在替身环境通过。测试原本会另起 Python 进程，复核改在同一进程内分别运行入口，禁用真实配置加载，用队列代替套接字。缺失和空值都会提前结束。已有模型名或选择 DeepSeek 的两条路径能显示状态并退出，离线导览只显示说明。这些结果不能说明真实子进程和本机通信设施是否正常。

<a id="challenge"></a>

## 独立挑战　指针回到零，日志是不是空了？

给一个全新的六字节缓冲区先写「中文」，再写「日志」。每个汉字都占三个字节。有人说，两次写完指针都在格 0，所以两次读到的都是空字符串。请分别写出累计写入量、当前有效字节数、是否已满，以及连续读两遍的文字。指出哪一行能推翻他的算法。

**换个条件。** 容量还是 6，第二次改写 `ab`。这回哪一个汉字完整保留？把读出顺序写下来，再解释为什么不能用删除所有替换符的办法「修复」日志。

<details>
<summary>写下两次的结果，再核对读法</summary>

第一次累计 6，第二次累计 12。两次都是 6 个有效字节，均已满。第一次连读两次都是「中文」，第二次连读两次都是「日志」。[判断条件](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/code.py#L114-L124)比较累计量和容量。指针为零时，第一段取整圈，第二段为空。读完不清空数据。[上游也专门测了这两个边界](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s06_ring_buffer_utf8_wrap.py#L110-L130)。

改写 `ab` 后，累计 8，下一格为 2。按先后读到 `AD E6 96 87 61 62`。最早的 `AD` 是「中」的最后一个字节，所以先读出一个替换符，再读出「文ab」。删除替换符会掩盖已经丢了字节的事实。即使屏幕看起来整洁，原来的「中」也没有回来。

</details>

[原章的三个练习](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md#L291-L295)也可以接着做。每次只改一处，先写出能检查的预期。

1. 设计 `read(since_timestamp)`，只返回指定时刻之后的日志。若最老一行的时间只剩半截，或者同一秒写了两行，你准备用什么标明起点和缺失？
2. `sidecar/status` 已经存在。给它补上进程内存和缓冲区使用率。若容量 6，累计写入 12，使用率应为 100%。从哪里取进程内存，还需要单独决定。
3. 纸上模拟服务重启。让 Main 区分连接断开和服务丢失，重新启动、探活，再决定能恢复哪些会话。把恢复依据逐项列出来，尤其要指出旧服务退出前哪些数据必须另存。

<a id="next"></a>

## 再打开会话，还是刚才那个助手在等你吗？

回到写对读笔记的项目。你请助手比较两份 README，拿到一问一答后关闭会话。再次打开时，想继续追问配图说明。s06 若直接调用 `session/destroy`，连那两条消息所在的记录都会删掉。能不能只停下执行任务的程序，把对话留给下一次？

[下一章，关闭和恢复一段会话](/zh/s07/)会重新建一个叫 `sess_0001` 的例子，把会话记录和占用线程、端口的运行时分开。它不会读取本章的 `sess_1000`。留意恢复后看到的两个线索，消息还在，端口号也可能相同。它们足够证明原来的线程还在吗？

[本章完整源码](/s06/code.py) · [上游中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.md) · [上游英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s06_sidecar_server/README.en.md) · [独立教学项目说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)