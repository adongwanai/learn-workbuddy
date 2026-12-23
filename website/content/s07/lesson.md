<a id="part-2098aedfa87f3d7e"></a>

## 同一段对话回来时，谁在接着工作

你让桌面助手比较两份 README。收到答复后，你关闭会话，再从列表里选中 `sess_0001`。两条消息都在，连端口号也和刚才一样。端口是这台电脑上用来找到某个网络服务的数字。只凭这些，你敢断定刚才接收请求的那条线程还在工作吗？

先写下你的判断，再加一个条件。假如界面依旧列出两条消息，却不再显示端口，你会改判吗？一会儿我们会让两种情况都出现。

![会话生命周期原图。左上创建身份，中间按代分配资源，右侧关闭后记录仍在，下方展示六种运行状态。](/s07/session-lifecycle.svg)

[英文原图](/s07/session-lifecycle-en.svg) · [完整教学源码](/s07/code.py) · [上游固定版本](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management)

先沿蓝线看到中间的青色区域。把一次创建到关闭之间配给会话的执行对象和资源合起来，叫作**一代运行时**。紫色区域里的记录可以留得更久。顺着右边橙色箭头关闭，再沿紫色虚线回到记录上，这一次要用里面的信息准备下一代。右上的橙色虚线没有箭头，它提醒我们，另有一类跨对话使用的记忆。下方的状态条稍后再读。

这是桌面运行时模块的第七章。我们读的是独立的 Python 教学实现。全文的行号均指上面的 `code.py`。为免把真实模型是否回答正确也混进来，下面把那一问一答固定成上游测试的 `hello` 和 `offline answer`。我们要追的是哪一刻写入了这两条消息，下一轮能否读到它们。

<a id="part-6d9ac8ccca475917"></a>

## 先把窗口、管理器和会话分开

如果从第二章直接跳来，可以从这里接上。用户发来一句话，模型可能先请求一个工具，收到工具的结果后再继续，直到给出答复。我们把这一整段称为一轮。助手周围负责安排调用、管理权限和保存记录的程序，合起来叫 Harness。

前面几章逐步回答了工具何时加载、谁有权批准一次操作，以及桌面窗口怎样把请求交给后台。第五章把显示界面的部分和管理应用的主进程分开。第六章再把托管助手的工作交给独立的后台服务 Sidecar。主进程能向它发请求，Sidecar 负责把请求分给相应的处理函数，并保留近期日志。

现在再开一扇窗口，处理另一份材料。假如只知道后台服务在运行，我们仍然不知道该把下一条回复写到哪一段对话里。[第 38–47 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L38-L47)的 `PROGRESSION` 保留了 Sidecar 托管这个安排。新增的 `SessionManager` 在服务内部按会话编号管理多段工作，分别处理创建、关闭和恢复，还给每代运行时提供一个简化的本地通信入口。

读[原章架构图的源文件](/s07/original.mmd.txt)时，可以把实线看成以下几条关系。桌面或命令行把管理请求交给 `SessionManager`。管理器一边访问内存存储 `InMemorySessionStore`，里面按编号保存 `SessionRecord`，另一边管理负责执行的 `SessionProcess`。后者既能接收类似 ACP 的 HTTP 请求，也能运行刚才说的那一轮模型与工具调用。这里的 ACP-like 只指原章演示的几种通信操作。

两条虚线最值得追。恢复时，记录把可恢复的信息交给新运行时。反过来，运行时把状态和已经提交的消息写回存储。于是，即使原窗口已被销毁，你也可以在新窗口里找到同一段工作。

<a id="part-eaecdcfb53b3243b"></a>

## 第一次创建就要留下什么

看看[第 660–663 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L660-L663)。管理器同时维护两处信息。

```python
self.store = store or InMemorySessionStore()
self._runtimes: dict[str, SessionProcess] = {}
self._counter = self._highest_existing_counter(self.store.list())
```

`store` 负责回答“这个编号下面保存了什么”。`_runtimes` 是当前管理器的活动表，按编号查到这一次负责执行的对象。前者可以由别的管理器传进来，后者每次都从空表开始。第三行从已有编号里找最大的数字后缀，防止换管理器后从头发号。[第 666–672 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L666-L672)只认形如 `sess_数字` 的编号，找不到时从 0 开始计数。

假设我们选了已存在的工作目录、先计划再行动的 `plan` 模式和 `pty` 后端，把标题设为 `Lifecycle`。创建从[第 674–696 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L674-L696)开始。

```python
resolved_cwd = self._validate_options(cwd, mode, backend)
self._counter += 1
session_id = f"sess_{self._counter:04d}"
```

工作目录 `cwd` 决定命令从哪里开始。[第 780–788 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L780-L788)先展开并严格解析目录路径，再检查它确实指向一个目录。模式只能是 `craft`、`plan` 或 `ask`，后端只能是 `pipe` 或 `pty`。把模式改为 `invalid`，或者只把后端换成 `socket`，都会在编号加一之前失败。第一次合法创建得到 `sess_0001`，四位不足的地方用零补齐。

[第 686–693 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L686-L693)把这些参数和模型标识放进记录。[第 147–158 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L147-L158)还给出了默认值。标题默认为 `Untitled session`，模式和后端默认为 `craft` 与 `pipe`。新记录有创建及更新时间、空消息列表和空错误原因。它从第 1 代、`creating` 开始。这里的代次记录该编号开始过第几代运行时，即使这次尝试随后失败，也可能已经加过一。

```python
self.store.create(record)
self._start_runtime(record)
return session_id
```

[第 694–696 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L694-L696)先写记录，再启动，最后才把编号交给调用者。这个顺序在出错时有用。通过了参数检查，却没能启动监听时，列表里仍可能有一条能解释失败的记录。

### 存储怎样避免一次查看改掉原记录

[第 178–189 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L178-L189)的 `SessionStore` 只要求五个操作。`create` 新增，`save` 更新，`load` 按编号取一条，`list` 列出全部，`delete` 删除并说明有没有删到。这里的接口约定让管理器无需了解底下用的是字典还是数据库。

[第 201–230 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L201-L230)的内存实现用一把可重入锁保护每次操作。同一线程可以再次取得它，其他线程需要等待。重复创建同一编号会报错，更新或加载不存在的编号会抛出 `SessionNotFoundError`。写入时复制一份，取出时再做深拷贝，连嵌套的消息列表也另复制一份。

现在取出 `sess_0001`，仅在手头这份副本里把状态改成 `running`。再查一次会看到什么？只要没有调用 `save`，库里的状态就没有跟着变。后面读到工作线程修改消息时，也要问它有没有完成这一步。

<a id="part-2e94e5ab82a58fbf"></a>

## 第一代怎样接到请求

[第 770–777 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L770-L777)构造一个 `SessionProcess`，把 `self.store.save` 作为以后写回记录的函数传进去。直到 `runtime.start()` 成功返回，管理器才把它登记到活动表。

```python
runtime = SessionProcess(record, self.store.save)
```

先看[第 330–362 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L330-L362)。运行时持有记录副本，能从中读出编号、目录、模式、后端、状态和消息。它另建两把锁和一个中断信号。状态锁保护状态变动，轮次锁限制一次只处理一个输入，中断信号供正在执行的循环检查。监听服务、监听线程和端口的初值都是 `None`，表示还没有分配。

这里的 `Process` 容易让人误会。操作系统进程有自己的运行环境，线程是其中一条能执行代码的路径。这个类在当前 Python 进程内使用线程。它的名字不能证明启动了一个独立的工作进程。

### 为什么请求端口零

[第 372–389 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L372-L389)先要求状态为 `creating`，然后尝试创建本地监听服务。

```python
server = SessionHTTPServer(("127.0.0.1", 0), self)
```

`127.0.0.1` 指这台机器自己，`0` 请操作系统在绑定时一起分配端口。如果先去问哪个端口空闲，稍后才去占用，中间可能已有别的程序抢先使用。把选择和占用放进同一步就避开了这段空隙。

成功时，[第 390–402 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L390-L402)读出实际端口，启动一条后台线程等待请求，再发布 `idle`，表示可以接收输入。原图把 HTTP 和 TURN 分开画。前者指监听器和端口，后者指这一轮运行所在的线程和用来互斥的锁。等待连接的线程和执行模型请求的线程可能各自在做不同的事。

如果教学环境禁止绑定，构造器抛出 `PermissionError`，[第 379–389 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L379-L389)仍发布 `idle`，打印 `socket binding unavailable` 并返回。没有监听器、线程或端口，你依然能从代码里直接调用这个运行时。此时不能给读者一个号称可访问的地址。

换成其他启动错误，[第 403–413 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L403-L413)会尝试关闭已分配的服务，清掉引用，把原因写进 `last_error`，发布 `error`，再向外抛出异常。管理器没有走到登记那一行。修好环境后可以关闭并恢复。这里区分的是监听权限和启动失败，尚未讨论用户是否允许助手操作文件。

### 选了 pty，到底保存了什么

后端决定实际系统可以怎样接入工作程序。伪终端 PTY 模拟交互终端，能表达颜色、光标和窗口尺寸，信号处理也更接近真人操作终端，适合逐条输入命令、交互式命令行和终端界面。管道 Pipe 连接普通的标准输入、输出与错误流，适合非交互工具和结构化结果，需要明确约定控制消息和进程信号。

保存 `pty` 这串字母足以重新选择后端。真正恢复时还得重新创建工作程序和伪终端，或者工作程序和管道。旧进程用来访问它们的文件描述符或句柄，拿到另一个进程中未必还指向同一个对象。真实的 PTY 实现还要处理窗口变化、ANSI 控制序列、哪个进程组在前台以及信号转发。

[第 521–547 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L521-L547)的跨平台演示只调用 `subprocess.run` 捕获输出，两个选项都走这条路。我们的实验保留了 `pty` 配置，没有启动伪终端或运行任何命令。

<a id="part-538dc9de2929bb46"></a>

## 一轮对话何时才算写进历史

此刻 `sess_0001` 在活动表里，状态是 `idle`，消息数是 0。我们向它发送 `hello`。在[第 415–439 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L415-L439)先看两道检查。

```python
if not self._turn_lock.acquire(blocking=False):
    raise SessionLifecycleError(f"session {self.id} already has a running turn")
```

`blocking=False` 表示拿不到轮次锁就马上拒绝，不排队。即使拿到了锁，状态也得是 `idle`。比如刚才那一轮报错了，锁已释放，状态却是 `error`，此时还得先放回锁，拒绝这条输入。两次拒绝都不会调用模型。

```python
self._abort_requested.clear()
self._transition(STATE_RUNNING)
try:
    result = self._call_provider(user_message)
    if self.status == STATE_RUNNING:
        self._transition(STATE_IDLE)
    return result
```

[第 426–432 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L426-L432)清除上一轮可能留下的中断信号，发布 `running`，然后才请求提供模型服务的一方，原章称它为 provider。请求成功后还要再看一次状态。为什么不能直接改回 `idle`？先记下这个问题。[第 433–439 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L433-L439)处理异常，记录错误原因，在仍为 `running` 时转入 `error`，继续抛出异常。进入这段 `try` 后，无论成功或失败，退出时都会释放轮次锁。

### 客户端和工具什么时候出现

[第 444–447 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L444-L447)提供了第一个容易错过的时间点。

```python
client = Anthropic(base_url=os.getenv("ANTHROPIC_BASE_URL"))
system, tools = self._provider_context()
messages = copy.deepcopy(self.messages)
messages.append({"role": "user", "content": user_message})
```

SDK 是程序调用模型服务时使用的开发工具包。这里刚创建的客户端负责发出请求。中英文原说明[第 83 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/README.md#L83-L83)把客户端也列在恢复时要重建的资源中。具体到这份代码，创建客户端的时刻在进入这一轮之后。只恢复会话、还没说下一句话时，创建客户端的次数保持不变。

[第 492–519 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L492-L519)按模式准备给模型的指令和工具。`ask` 只回答问题，工具列表为空。`plan` 要求先计划再行动，`craft` 要求立即行动并简明作答。后两种都提供 `bash` 工具，要求输入对象里有一个字符串字段 `command`。请把提示中的“先计划”和真正的权限检查分开，前者不能代替后者。

这一轮在消息副本上工作。[第 449–465 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L449-L465)先看中断信号，再把模型标识、指令、消息、工具和 `max_tokens=8000` 交给客户端。如果没有工具，传入 `None`。这个数字是本次请求传入的输出上限参数。返回后，循环把助手给出的内容块加进副本。如果停止原因不是 `tool_use`，它就准备提交。

返回工具请求时呢？[第 466–479 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L466-L479)遍历内容块，跳过无关块，从工具请求中取出命令，记录最多前 60 个字符，按顺序逐个执行。每个 `tool_result` 都通过 `tool_use_id` 指回原请求。循环把这一组结果作为一条 `user` 消息追加到副本，再回到循环顶部。这个角色表示协议中把结果送回模型的一侧。读者没有亲自输入这条工具消息。

[第 530–547 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L530-L547)的示例只用几个固定子串拦截命令。随后会在会话目录下交给系统命令解释器，合并标准输出和错误输出，去掉两端空白，最多返回 50,000 个字符。空输出给出 `(no output)`，120 秒超时与操作系统异常各有错误文本。这里没有用退出码区分成功和失败。真实系统还需要受权限管理的执行器和操作系统级隔离。本章读代码就能分析这段逻辑，无需把模型生成的命令交给电脑。

### 两条消息一起提交

回到只返回 `offline answer` 的那一轮。我们在模型替身发回答复前，看到存储中仍有 0 条消息。要解释这个现象，请看[第 631–640 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L631-L640)。

```python
with self._state_lock:
    if self.status != STATE_RUNNING:
        return False
    self.record.messages = messages
    self.record.last_error = None
    self._publish()
    return True
```

这把锁把检查状态和写入放在一起。状态仍是 `running`，才把整份消息副本交给记录，同时清除上次错误。[第 642–645 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L642-L645)更新写入时间，把记录深拷贝交给 `_record_sink`，即创建时传入的 `store.save`。所以从库里观察到的变化是这样。

| 刚发生的事 | 状态 | 已保存的消息 |
| --- | --- | --- |
| 第一代就绪 | idle | 0 |
| 收到 hello，进入本轮 | running | 0 |
| 提交问答 | running | 2，依次是 hello 与 offline answer |
| 函数返回，结束本轮 | idle | 仍是这两条 |

[第 481–490 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L481-L490)把最终答复中的文本块拼起来交给调用者。存储里保留的是内容块，窗口里看到的是合并后的文字。第二行和第三行都显示 `running`，只看这一个词就会漏掉一次关键写入。

<a id="part-919eb5dabbe9e70a"></a>

## 现在关闭，哪一项先消失

请先猜，关掉 `sess_0001` 后，`get_session` 和 `load_record` 是不是都会找不到它？

[第 717–723 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L717-L723)从活动表移走运行时，再调用它的关闭方法。

```python
runtime = self._runtimes.pop(session_id, None)
if runtime is not None:
    runtime.close()
    return True
```

所以活动表里查不到对象的那一刻，清理工作甚至可能还没有开始。接着读[第 563–580 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L563-L580)，顺序就很重要了。

1. 已是 `closed` 就直接返回。平常从 `idle` 或 `running` 进入 `closing`。如果已在关闭，或者这一代已经报错，就跳过这个转换。
2. 设置中断信号，请这一轮在适当的时候停下来。
3. 如果有监听服务，先 `shutdown()` 停止服务循环，再 `server_close()` 释放监听资源。
4. 如果有监听线程，`join(timeout=2)` 最多等它两秒。这个超时只管本次等待，不能保证两秒内结束所有工作。
5. 最后在 `finally` 里清除监听器、线程和端口引用，发布 `closed`，打印带时间和会话编号的日志。

这时[第 742–748 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L742-L748)的 `get_session` 已经返回 `None`，`load_record` 还能读到第一代和两条消息。重复关闭会走[第 726–731 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L726-L731)，已有 `closed` 记录时不再改写，返回 `False`。如果活动项不存在，但记录里还写着别的状态，管理器会把它标为 `closed`，更新时间并保存，也返回 `False`。连记录都找不到时，加载仍会报错。

这就是这里所说的**幂等**。对仍有记录的同一会话重复关闭，最终仍然只有一条关闭的记录。第一次和第二次调用的返回值可以不同。[第 765–768 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L765-L768)保留的旧名字 `destroy_session` 也只是关闭。

### 关闭时，回答还在路上

先前的问题现在有答案了。假设发出 `hello` 后，模型一直没答复。我们先等到调用确实进入了等待，再分别只改变一个动作，最后让模型返回同一条最终文本 `late answer`。

| 等待期间做什么 | 返回前 | 返回后，调用者拿到什么 | 最后保存了什么 |
| --- | --- | --- | --- |
| `abort()` | 信号已设，调用仍在等 | 本例拿到 late answer | idle，2 条 |
| `close_session()` | 运行时已关闭，调用仍在等 | `(turn discarded because the session runtime closed)` | closed，0 条 |

这次用空历史起步，便于看清有没有新增。[第 549–553 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L549-L553)的 `abort` 只设置信号并记日志，监听器和记录都还在。[第 450–453 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L450-L453)只在循环顶部检查它。如果在那里发现请求，会在副本中追加 `(aborted by user)`，尝试提交，再把中断文字返回。已经在等待同步请求时，代码必须等这次调用返回才有机会继续。

表中返回的是最终文本，[第 463–464 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L463-L464)直接跳出循环，没有下一次顶部检查。只请求中断的那一组仍能提交。关闭的那一组已经离开 `running`，提交函数返回 `False`，[第 481–485 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L481-L485)丢弃回复。[第 430 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L430-L430)也不会再把 `closed` 改成 `idle`。

这里拒绝的是迟到的历史写入。如果回复要求调用工具，[第 466–479 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L466-L479)还可能先处理工具请求，再回去检查中断。不能由“没有新消息”推出“外部什么也没做”。这是从控制流看出的风险，本实验没有执行工具。要强制收回真实工作进程，还需要模型侧取消、进程信号、超时和最终回收策略。

<a id="part-0e1f950f27238ed9"></a>

## 让另一个管理器接手

现在回到正常完成并关闭的那段对话。下方是原章的最小例子，`/workspace` 代表已经存在的工作目录。原例没有发送消息，方便先判断编号和代次。

```python
store = InMemorySessionStore()

manager_v1 = SessionManager(store)
sid = manager_v1.create_session("/workspace")
manager_v1.shutdown_all()

manager_v2 = SessionManager(store)
manager_v2.resume_session(sid)
```

[第 759–763 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L759-L763)的 `shutdown_all` 先复制活动编号列表，再逐个关闭。这样关闭一个时，活动表的变化不会打乱正在遍历的列表。新管理器拿到同一个 `store` 后，列表中还看得到 `sess_0001`。此时再新建一条，会得到 `sess_0002`。

把之前的两条消息放回这个例子。先别着急看结果。假如第二个管理器没有收到这个 `store`，只知道 `sid`，会在哪一行第一次走不同的路？

### 两种失败，连查库次数都不一样

```python
if session_id in self._runtimes:
    raise SessionAlreadyRunningError(session_id)
record = self.store.load(session_id)
self._validate_options(record.cwd, record.mode, record.backend)
record.status = STATE_CREATING
record.runtime_generation += 1
record.last_error = None
self.store.save(record)
self._start_runtime(record)
return session_id
```

这是[第 706–715 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L706-L715)。初始化新管理器时，[第 663 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L663-L663)读取列表就能看到两种库的区别。真正进入 `resume_session` 后，两个新管理器的活动表都为空，直到[第 708 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L708-L708)，一个能加载记录，另一个抛出 `SessionNotFoundError`。连工作目录都还没有检查，代次自然没有变化。

换回来，用共享库成功恢复一次，再立刻请求恢复同一编号。活动表里已经有人接手了，[第 706–707 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L706-L707)就抛出 `SessionAlreadyRunningError`。这次连 `load` 都没调用。刚才两次失败的共同点是没有新分配资源，分歧却出现在不同的位置。

| 这一次恢复的条件 | 加载次数 | 保存次数 | 尝试创建监听器 | 新建模型客户端 |
| --- | --- | --- | --- | --- |
| 原库，当前管理器没有活动项 | 1 | 2 | 1 | 0 |
| 刚恢复过，又交给同一个管理器 | 0 | 0 | 0 | 0 |
| 换空库，其余条件相同 | 1 | 0 | 0 | 0 |

这些计数只覆盖本次恢复。为什么第一行保存两次？通过检查后，[第 710–713 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L710-L713)把副本改成 `creating`，代次加一，清掉旧错误，先保存。随后[第 714 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L714-L714)启动，成功时运行时再把 `idle` 写回。若工作目录已消失，[第 709 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L709-L709)就失败，旧代次不动。若在启动监听时才失败，第 2 代早已写入，接着保存的是 `error`。若只是不允许绑定，第二次依旧保存 `idle`，端口为空。

### 回到开头那两个相同的端口号

下表来自本机隔离实验。我们故意让两个监听器替身都报告 `31001`，用真实 Python 线程等待和退出。这样可以检验一种判断方法，既不依赖系统怎样分配号码，也不需要开放网络端口。

| 观察点 | 编号、代次和消息 | 管理器查到谁 | 监听资源 |
| --- | --- | --- | --- |
| 关闭前 | sess_0001，第 1 代，2 条 | 旧对象 | 第一条线程在等待，31001 |
| 关闭后 | sess_0001，第 1 代，2 条 | 没有活动项 | 监听器收到两次不同的清理调用，旧线程已退出，端口引用清空 |
| 共享库恢复后 | sess_0001，第 2 代，2 条 | 新对象 | 新监听器和新线程，仍报告 31001 |

怎么证明它们换过？先留住旧对象的引用，关闭后查看旧线程是否还在运行，然后直接比较前后的运行时、监听器、线程、两把锁和中断信号是不是同一个对象。本次比较全部换了。标题、工作目录、模式、后端和消息内容都保留了。下一轮真的开始时，才又创建一个客户端。

原章测试的假监听器让端口号逐次加一，所以它断言新旧端口不同。两种替身都能创建新对象。由此可以回答开头的两个问题。端口相同不足以证明线程沿用。没有端口也可能有可供直接调用的运行时。查身份要看记录，查当前由谁负责要看活动表，查资源是否确实退出还要去检查资源本身。

### 这个保证在哪儿失效

把旧管理器的关闭步骤拿掉。现在旧管理器还持有第一代，另一个管理器却刚构造好，自己的活动表里什么也没有。本机对照中，第二个管理器竟然成功创建了第二代，两个管理器分别持有第 1、2 代。

所以原说明[第 93 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/README.md#L93-L93)的重复恢复保护，只能按同一个管理器内先后到达的请求理解。存储的锁能保护一次读写，却没有把“查活动项、加载、更新、启动”合成一个不可分割的操作。两个执行者都写历史可能相互覆盖，工具产生的外部变化也可能失序。这里证实了两个对象能并存，未制造实际的数据丢失。

同样，存储里写着 `running` 或 `idle` 只说明最后一次看到了什么。我们人为留下一条 `running` 记录，给没有活动项的管理器，它仍能恢复。真实应用崩溃后，判断旧进程是否还活着需要可靠的所有权记录或进程探测。这个例子只有内存存储，Python 进程退出时连字典也随之消失。我们更换的是管理器，还没有证明进程重启后能够恢复。

<a id="part-3e7aa9b63b0abb9a"></a>

## 再读图底下的六个状态

到这里，我们亲自走过了正常路径，也遇到了出错和迟到。现在回看原图底部。深灰箭头把创建和就绪连在一起，`prompt` 表示收到输入，绿色回弧表示一轮结束。橙色 `close` 从执行中转向关闭中，深灰线接到关闭完成，红色虚线标出这一轮出错的支路。

这条图带只选了几条常见路径。[第 90–113 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L90-L113)定义六个名字，旧称 `STATE_TERMINATED` 也指向 `closed`。把[第 321–328 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L321-L328)的完整转换表补上，才能回答“空闲时能否直接开始关闭”。

| 当前状态 | 在这一代里意味着什么 | 允许改到的其他状态 |
| --- | --- | --- |
| creating | 正分配资源 | idle、closing、error |
| idle | 等待输入 | running、closing、error |
| running | 正处理一轮 | idle、closing、error |
| closing | 已请求关停，正在清理 | closed、error |
| closed | 这一代的关闭流程已结束 | 没有 |
| error | 这一代发生错误 | closing、closed |

[第 619–629 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L619-L629)的 `_transition` 持有状态锁，目标状态与当前相同时直接返回。否则从表中取允许的后继，不在其中就抛出 `SessionLifecycleError`。只有合法的变更才会改状态并发布。HTTP 和命令行都把轮次交给运行时处理，避免各写一套判断。

请特别核对最后两行。原文[第 117 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/README.md#L117-L117)只列出了从 `error` 到 `closing` 的路径。模型替身抛出 `provider unavailable` 时，我们观察到 `running → error → closed`。原因在[第 565 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L565-L565)，已经报错时会跳过 `closing`。错误原因在关闭后仍然能查到，下次恢复才清空。

`closed` 这一行没有出口，怎么又能看到 `creating`？[第 710 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L710-L710)改的是管理器刚加载的记录副本，接着用它创建下一代。旧对象始终停在 `closed`。这正是原图右侧虚线要带你回到记录层的原因。

<a id="part-5fade34e04b6b22b"></a>

## 四个操作中，哪一个会让历史消失

我们已经两次查到那两条消息。现在试着在第二代仍活动时要求删除。[第 736–740 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L736-L740)先查活动表。

```python
if session_id in self._runtimes:
    raise SessionLifecycleError(
        f"close session {session_id} before forgetting its record"
    )
return self.store.delete(session_id)
```

`forget_session` 要你先关掉这个运行时。关闭后再调用，内存存储移除记录，返回 `True`。再删一次返回 `False`。下一次尝试按这个编号加载，结果就是 `SessionNotFoundError`。留意代码检查的是当前活动表，并未逐个探测所有进程，也没有强制核对记录里的 `status` 字段是否等于 `closed`。

| 操作成功后 | 编号和消息 | 当前运行时 | 再发恢复请求 |
| --- | --- | --- | --- |
| create 创建 | 新编号，空历史 | 第 1 代 | 已活动，不能直接再恢复 |
| close 关闭 | 原编号，保留已提交的消息 | 这一代结束 | 若库和目录仍可用，可以恢复 |
| resume 恢复 | 原编号，沿用消息 | 新一代 | 先关闭当前一代 |
| forget 遗忘 | 这条记录和消息都被移除 | 删除前应已关闭 | 已无可加载的记录 |

把关窗口直接连到删除操作，普通退出就可能误删对话。反过来，单靠关闭也无法满足用户明确删除历史的要求。设计界面时应让使用者看清自己正在选择哪件事。

### 消息保留下来，就会在别的对话里被记住吗

假设换到 `sess_0002`，问助手“刚才比较的那两份文件分别说了什么”。[第 446 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L446-L446)只复制当前会话自己的消息，第二条会话没有自动取得第一条的历史。原图橙色框里的长期记忆还需要另一套办法。

| 要判断的事 | 会话历史 transcript | 长期记忆 memory |
| --- | --- | --- |
| 谁能用 | 一个会话编号 | 按用户、项目或工作区、组织划分范围 |
| 用来做什么 | 接着这段对话，维持消息和工具协议的上下文 | 在新任务中找回仍有用的信息 |
| 怎样写 | 按轮积累问答与工具结果 | 提取、筛选、去重、合并，也要按策略遗忘 |
| 怎样读 | 顺序读取或取最近窗口，本章复制当前消息 | 按问题查询、过滤、排序，再按规则选择，也可用于检索增强生成 |
| 何时消失 | 只要存储还在，关闭后可保留，forget 删除 | 有独立的保留规则，关闭一次会话不应顺手清空它 |
| 要防什么 | 消息太长，工具请求和回执被拆散 | 召回不相关或过时的内容、混入错误信息、让一个范围的材料泄露给另一个范围 |

检索增强生成常写作 RAG，指生成答案时先找来相关材料作为依据。以后还会从外部知识源取证据。即使会话历史、跨会话记忆和外部证据最后都进入同一段给模型的输入，也应分别注明它们从哪里来、给谁用、能保留多久。把一段会话压短，仍然只改变了这段会话的内容。

<a id="part-3f669c5e766a667f"></a>

## 窗口怎样拿到这两条消息

把时间退回到删除之前。一个窗口只要显示会话列表，另一个窗口要展开全部消息。两者向运行时索取的内容不同。

[第 160–175 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L160-L175)的 `summary` 给出编号、目录、标题、状态、模式、后端、模型、代次、消息数、活动端口和最近错误。[第 616–617 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L616-L617)的 `info` 用当前端口生成摘要。[第 750–757 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L750-L757)的管理器先列出库中的记录，再查自己的活动表，把当下的端口填入摘要。于是你会在关闭后看到消息数仍为 2，端口却空了。这个摘要没有暴露线程或锁，里面的目录和错误文字仍可能涉及私人信息。

### 从 HTTP 进入同一套判断

HTTP 是客户端发送请求、服务端返回响应的一种约定。[第 238–259 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L238-L259)用支持多线程的服务包装这代运行时，允许复用地址，处理请求的线程设成后台线程。处理器从 `server.session` 取得它，省掉默认访问日志。以下四条入口由[第 261–294 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L261-L294)解释。

| 请求 | 谁接手 | 客户端得到什么 |
| --- | --- | --- |
| `GET /agent/status` | `info()` | 当前一代的摘要 |
| `GET /agent/messages` | `transport_messages()` | 可用 JSON 传输的消息视图 |
| `POST /agent/send` | `run_agent_loop(message)` | 一轮的答复 |
| `POST /agent/abort` | `abort()` | `abort_requested`，只确认已请求中断 |

发送时，处理器按请求声明的字节数读取内容，用 JSON 解析，空体按空对象处理。消息必须是去掉首尾空白后仍有内容的字符串，传入运行时的是原字符串。读不到有效消息或解析值有误时返回 400，路径没匹配返回 404，这一轮与当前状态冲突返回 409，发送过程中其他未分类异常返回 500，成功返回 200。[第 296–302 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L296-L302)把响应写成 UTF-8 编码的 JSON，附上类型和字节长度。

例如同时按两次发送，第二个输入可能在[第 418 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L418-L418)被轮次锁挡下，处理器只负责把生命周期异常翻成 409。我们把请求内容放进内存，直接调用处理器，分别得到了上面的五种状态码。这个检查没有打开任何网络端口。

### 显示消息时，别把原记录改掉

JSON 是能跨程序传递字符串、列表和对象等数据的文本格式。[第 591–614 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L591-L614)的 `transport_messages` 新建一份显示用的列表，每行有角色 `role` 和内容 `content` 两个字符串。

原样保留已经是字符串的内容，包括看起来像 JSON 的文字和空字符串。内容若是列表，先逐项处理。字典一类的映射复制字段，SDK 文本块则取 `type` 和 `text`，随后用 `json.dumps` 把列表变成 JSON 字符串，保留中文。其他类型用 `str` 转为字符串。缺少字段时默认空字符串，显式给出空值 `None` 的角色会变成文字 `"None"`，数字角色 `7` 会变成 `"7"`。空列表的内容会变成 `"[]"`。

回到这一轮。第一个内容仍是 `hello`。第二个内容是字符串，把它按 JSON 解析一次，就能取出带 `type` 和 `text` 的列表，读到 `offline answer`。如果直接把 Python 对象打印成 `TextBlock(...)`，另一个程序就很难按标准 JSON 读它。原记录依旧可以保留文本块对象，显示用的转换无需覆盖它。

原测试还用 `hello from model`、`tu_1` 和 `ok` 检查文本块和工具回执。另一组把“你好”“世界”分成两个块，用 `tu_中文`、换行、单双引号和 `is_error=False` 验证回执字段与顺序。要注意[第 604 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L604-L604)的前提。非映射对象得有 `type` 和 `text`。给它一个只有 `type` 的模拟块，转换会抛出 `AttributeError`。不能据此声称任意 SDK 对象都能传输，也不能把这个模拟块当作真实服务返回的样本。

<a id="part-24f919156ed88eaf"></a>

## 按原章的六步自己核对

先在纸上列出编号、状态、代次、端口和消息数五列。原章保留了两个入口。下方第一行在完整上游仓库中显示章节关系、资料和使用说明。第二行会启动交互程序，可能尝试本机监听，直接输入文字可能触发真实模型调用。只验证生命周期时可用下面的固定操作和离线实验，不需要模型服务。

```bash
python3 s07_session_management/code.py --demo
python3 s07_session_management/code.py
```

为什么第一行不能证明恢复成功？[第 53–64 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L53-L64)先调用共享演示入口，`--demo` 打印完说明就退出。普通路径还会准备服务商、载入 SDK 和环境设置，可选的 `readline` 负责交互输入，随后用当前目录作为工作目录。单复制本章的 `code.py` 不包含这些依赖。

真正的交互入口在[第 813–833 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L813-L833)。它先新建内存存储、管理器和默认会话。原章建议的顺序如下，先不要额外发送消息。

```text
/sessions
/close sess_0001
/sessions
/resume sess_0001
/sessions
/forget sess_0001
```

这三次列表依次显示 `idle / 第 1 代`、`closed / 第 1 代`、`idle / 第 2 代`。这里没有那次 `hello`，消息数始终为 0。第六步要求先关闭，再删除。[第 796–810 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L796-L810)用三角标出当前会话，用短横线表示没有活动端口，还列出模式、后端和目录。读表时先分清“选中了哪条记录”和“这条记录现在能否接收输入”。

想再多试一步，可以顺着[第 835–928 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L835-L928)读。`/new plan pty` 会新建并选中另一条会话。`/switch` 只能切到仍有运行时的编号，关闭当前会话后选中项会清空。`/close` 不带编号时取当前项，`/destroy` 是旧写法。`/resume` 成功后会选中目标。`/mode ask` 只允许在空闲时切换，模式通过状态锁和发布函数写回记录。没有活动项就无法直接发消息，少了参数或遇到已处理的生命周期、参数错误时命令行会显示错误。空输入被跳过，`q`、`exit`、`quit`、输入结束或键盘中断会退出循环，随后关闭全部活动运行时。

还有个适合查源码的小陷阱。[第 919–923 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L919-L923)打印的文字看起来像一次 HTTP 请求，下一行实际调用 `runtime.run_agent_loop(query)`。在禁止监听的替身实验里，日志出现 `localhost:None`，仍可直接得到回答。别拿一行日志证明网络请求确实发出过。

### 怎样复查这组结果

在完整上游仓库中，[生命周期测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_session_lifecycle.py)与[消息视图测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s07_agent_messages_python_repr.py)提供了原始输入和判断依据。前者用假监听器验证创建、轮次、同库换管理器、重复恢复、关闭与删除、错误、迟到回答和参数检查。后者检查内容转换是否损坏历史。

本章的[本机复验脚本](/s07/verify.py.txt)只需 Python 标准库和固定版本的上游仓库。它跳过普通导入，给原测试函数体换上受控装配，另外执行同端口、无监听、空库、双管理器和同步等待等对照。按[复验说明](/s07/README.md.txt)在脚本所在目录运行，或直接打开[结果记录](/s07/observed.txt)。读 `A.publications` 时每行依次看状态、代次、消息数。先找消息数从 0 变成 2 的地方，再找代次从 1 变成 2 的地方，它们相隔了哪几步？

<a id="part-dfbd99b18264078a"></a>

## 自己设计一次能推翻错误判断的实验

有人提议把自动测试改成“端口号变了，恢复就算成功”。请先写下接受或拒绝的理由，再设计两个输入，只改变一个条件。分别写出第一个不同的判断、预期新增的分配次数，以及哪些记录必须保持相同。还要能验证自己确实测到了那个分支。

第一条提示，先把 `load`、`save` 和创建监听器的次数分别计数。第二条提示，让监听器替身每次都给出相同数字，另外保留旧对象，直接比较前后的对象身份。

一种可复查的解法是从同一条关闭记录出发。一次把原库交给新管理器，另一次只换成空库。前者在[第 708 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L708-L708)取到记录，两次保存，创建一个新监听器，编号、目录和两条消息的内容不变，代次变为 2。旧线程应已退出，新线程应是另一个对象。后者仍到达[第 708 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L708-L708)，查找失败，没有写入或分配，原库也不变。把原库那次的第二代端口固定为第一代的号码，原建议会误判成功的恢复。最后把“重复恢复不会查库”的预期故意写成“会查一次”，检查断言是否真的能报错。

再独立换一题。原库在，记录也在，目录被移走了。请先写下最早失败处，再查第 709 和 781 行。然后把目录还原，只让监听器构造抛出普通的 `OSError`。这两次失败后，列表里的代次、错误原因和活动表会分别怎样变化？

### 把原章四道练习接着做下去

下面是原章的四个实现任务。先选一题独立写出方案和测试，再读参考做法。每题都给一个能让方案失败的条件。这里讨论扩展设计，当前的教学代码尚未实现它们。

1. **换成 SQLite 存储，保持管理器不变。** 先找[第 178–189 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L178-L189)的五个方法，再想哪些字段能写入数据库。可用编号作唯一键，保存记录字段，把消息块转成能恢复原意的结构，统一处理重复创建、更新缺失和删除返回值。用事务把有关写入一起提交，给数据格式标版本并设计迁移，防止两个写者覆盖彼此。测试应关掉连接、重新打开、恢复同一记录，并加入并发更新或中途崩溃的失败用例。仅让两个管理器共享同一个字典，证明不了这一步。
2. **启动时找出上次崩溃遗留的 `running` 记录。** 先想哪些证据能说明旧执行者已经离开。可把进程探测和有期限的所有权登记结合起来，确认失效才标为可恢复，保留旧状态和原因。拿不准时先保留现场，避免启动第二个执行者。用一个仍活着的旧管理器做反例，检查你的办法会不会误接管。
3. **给消息设容量上限，并加入压缩入口。** 先给一组工具请求和回执编号，再测试上限恰好落在二者之间时会怎样。可以按完整轮次选保留范围，把旧段落压成摘要，保留原始证据的引用，摘要失败时保住旧历史。分别测低于、达到和超过上限。这个入口只处理当前编号的历史，并没有实现跨会话筛选和召回。
4. **把关闭拆成请求中断、等待超时、强制终止。** 先定位[第 573 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L573-L573)等的是哪一条线程。可先禁止新输入，通知模型取消，给工作程序一段退出时间，仍未退出时由有权管理它的进程负责终止和回收，分别记录请求、超时和实际退出。测试用能控制返回时机的替身，覆盖主动退出、一直阻塞和迟到回写。仅设置 `threading.Event` 或清空线程引用都无法证明进程已退出。

### 两道留给下一次接手的设计题

假设应用进程已经真正退出。除了要保存历史，你还需要哪些证据才能决定是否启动新工作程序？再假设目录仍在，用户却撤销了访问某份文件的权限。第二个问题与是否允许监听端口有什么区别？

参考思路是把记录可读、原执行者已退出、当前动作获准分别核对。第一题至少需要独立于旧进程的存储和可靠的存活判断。第二题应依据当前的文件权限和工具审批重新判断，拒绝时不重做旧操作。[第 709 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s07_session_management/code.py#L709-L709)只复查目录、模式和后端。历史里出现过某个工具请求，不能代替今天的授权。这两题没有在本章模拟真实进程退出或权限撤销。

现在再看开头的两份 README。知道了是谁接手，还得决定接下来用哪个模型。简单查找和复杂比较可能需要不同的能力、花费也不同。第八章在这代运行时的上下文里加入模型路由，按任务选择 `lite`、`default` 或 `craft` 等档位。这里的档位与本章控制行动方式的同名模式要分开理解。模型选择属于这一次执行的配置，仍可以沿用同一个会话编号。


[进入 s08，为恢复的会话选择模型 →](/zh/s08/)