

## 已经显示 main alive，能马上再问一句吗？

[上一章](/zh/s04/)里，助手想改一篇对读笔记的头图说明 `notes/cover.md`。你要判断它有没有权限改标题。现在把审批按钮搬到桌面窗口，显示按钮的程序也要亲自读写文件吗？先不改标题，试着发一句「检查配图说明」。假如助手要花 30 秒读材料，你能立刻在同一个窗口里发第二句吗？

启动时，终端已经显示了 `main alive`，意思是负责处理请求的一端刚刚回了话。处理请求的程序和接收输入的程序也确实分开运行。凭这两点，能确定下一次输入提示会马上出现吗？

先把猜测写下来。等我们找到程序里**谁在等谁，等到什么才会继续**，你就能分清三种情况。界面还在等工具做完，界面收到了一条空回复，或者处理请求的一端已经退出。三种情况都可能让屏幕上暂时看不到回答。

不需要先学过桌面开发。下文把负责显示和接收输入的部分叫 **Renderer**，把接收请求、决定怎么处理它的部分叫 **Main**。模型能提出工具请求，程序执行后再带着结果询问模型，这一来一回可以重复，叫 **Agent 循环**。

本章对照的是[上游固定版的独立教学实现](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell)。它用 Python 终端模拟桌面应用，没有启动 Electron 窗口。A 到 F 是本课的六组对照，模型回复预先写好，用测试文件名 `notes.txt` 代指那份说明，没有沿用上一章的目录或审批记录。只跟着文字和原图也能走完，网页不会替你执行命令。

<a id="roles"></a>

## 图上有三个角色，代码里有几个进程？

<a class="step-link" href="#walk-A" data-jump="A01">建两条队列，只给 Main 启动一个子进程 · 看第 1 步 ↗</a>

**进程**是一个运行中的程序实例。两个进程有各自的内存，一端改动自己的变量，另一端通常需要通过消息等方式才能知道变化。**线程**是进程里按顺序执行一组指令的单位。同一进程的多个线程通常共享内存。

原章用 Electron 举例。这种桌面应用可以用网页技术绘制窗口。为了让页面专心显示内容，又不把系统操作全部交给页面，原章把职责分给三方。

| 谁 | 在桌面方案里做什么 | 在本章 Python 程序里在哪里 |
| --- | --- | --- |
| Renderer，渲染器 | 显示页面，接收点击和输入 | [入口进程的主线程](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L252-L254)运行终端读写循环 |
| Preload，预加载脚本 | 在渲染器中给页面提供少数允许调用的方法 | [渲染器创建的一个 `PreloadBridge` 对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L197-L214) |
| Main，主进程角色 | 管窗口和其他进程，把请求转给合适的处理者 | [入口程序另起的子进程](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L244-L250)，这里连模型和工具也由它调用 |

原图题目写「三进程架构」。试着数数[程序入口中的 `mp.Process`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L239-L254)。入口已经在运行，`start()` 又启动一个负责 Main 的子进程。**承担这三项职责的是两个 Python 应用进程。** 预加载桥和终端在一起。这里数的是应用分工，解释器的辅助进程和工具临时启动的命令不算在内。

这也解释了一个容易叫反的名字。角色叫 Main，代码却在**子进程**里运行它。原来的进程调用 `renderer_process(...)`，这是一次普通函数调用。名字里的 `process` 不会替你启动进程。

<a id="bridge"></a>

## A　从一声问候认清两条队列

<a class="step-link" href="#walk-A" data-jump="A02">发 ping，等回复 · 看第 2 步 ↗</a>

两个进程需要交换消息。这叫进程间通信，英文缩写 **IPC**。这里用两条**队列**来传话。程序用 `put` 把一条消息放进去，接收方用 `get` 取出一条。没有消息时，取消息的那行代码通常会等下去。

```text
Renderer 中的桥  ── renderer_to_main ──→ Main
Renderer 中的桥  ←── main_to_renderer ── Main
```

先把两端对好。桥的发送队列，就是 Main 参数里的 `recv_queue`。桥的接收队列，就是 Main 的 `send_queue`。[入口传参](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L239-L254)时还给 Main 传了第三个实参 `None`，表示没有值。名字叫 `renderer_queue` 的那个形参在函数体里没有用上，别多画一条线。

A 从启动开始。终端还没问你要输入什么，程序就先来回传了两条消息。

1. [桥发出 `{"type":"ping"}`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L93-L97)，问 Main 在不在。它立即到回程队列等，最多等 5 秒。
2. [Main 取出消息](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L148-L156)，看 `type` 字段认出这是探活请求，送回 `{"type":"pong","data":"main alive"}`。
3. [渲染器显示回信](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L211-L222)，然后才第一次调用 `input` 读你的问题。

这里的 `type` 表示消息种类，`data` 装内容。正常启动时，这条回信能说明 Main 当时处理过一次探活请求。它没有要求模型回答，也没有运行工具，无法预先保证下一条消息会成功。

<a id="request"></a>

## A　把同一条路线换成你的问题

<a class="step-link" href="#walk-A" data-jump="A04">桥发 agent/message，随即等待 · 看第 4 步 ↗</a>

输入「检查配图说明」。终端调用 [`bridge.send_message`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L82-L86)，往去程队列放了一条消息。

```json
{"type":"agent/message","data":"检查配图说明"}
```

看完 `put` 再往下读一行。桥马上调用 `self._recv.get()`。这一次，括号里**没有写超时时间**。终端也要等这个函数返回，才能打印回答，再回到下一次 `input`。

Main 看到 `agent/message`，就[为这次提问新建消息列表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L161-L176)。第一项是角色为 `user` 的提问。Main 请求模型，把完整回复按 `assistant` 角色追加进去。A 的模型只回两段文字「收到」「了。」，模型在回复上附了一个停止标记 `stop_reason`，值是 `end_turn`，表示当前回复到这里结束。

[Main 扫描最后一条回复](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L186-L192)，把其中所有文字按顺序拼起来，一次送回 `{"type":"result","data":"收到了。"}`。桥取出 `data`，[终端打印后才重新读输入](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L220-L231)。下一次提问又从一张新列表开始。本机用预设模型连发两条问题，两次首轮交给模型的消息数都是 1。

再看[桥上第三个方法 `list_sessions()`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L88-L91)。它发 `session/list`，也没有设等待期限。Main 会[返回会话字典里的全部键](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L146-L159)。这份程序只建了空字典，没有往里登记会话，所以提问前后都得到空列表。终端的输入循环本身只会发送问题或退出，这个方法得从桥上单独调用。 这三个方法收到的字典如果缺少 `data`，发消息和探活会返回空字符串，列会话则返回空列表。

<a id="wait"></a>

## B　读文件花了时间，哪一边能继续？

<a class="step-link" href="#walk-B" data-jump="B01">发同一个问题，等回复 · 看第 1 步 ↗</a>

还是同一句问题。这次模型把读取 `notes.txt` 的请求放进回复的一小段里。我们把这样的片段叫工具块，它有自己的编号 `call_1`。本机用一个只返回预设文字的函数代替真实读取，下文叫它读取替身。预设的停止标记是 `tool_use`，表示还有工具要处理。把时间停在「读取还没完成」这一刻，猜一猜终端已经调用过几次 `input`。

| 时刻 | Main 在做什么 | Renderer 在做什么 |
| --- | --- | --- |
| 刚提交 | 收到 `agent/message`，准备问模型 | 已调用 1 次输入，桥在等回信 |
| 读文件时 | 根据工具块中的 `command` 处理命令 | 仍在等，输入次数还是 1 |
| 读取返回 | 把结果配回 `call_1`，再问一次模型 | 仍在等，尚未收到最终答复 |
| 第二轮结束 | 把「已读」「说明。」合成一条 `result` | 取出「已读说明。」，打印后才第 2 次读输入 |

这里有两个名字很像的结果。**`tool_result` 给模型，`result` 给终端。** 在[组装工具结果](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L178-L184)的地方，程序把 `tool_use_id` 设成原编号 `call_1`，内容填入读取替身返回的「普通内容」。同一轮有几个工具块就逐个处理，结果收在一起，以 `user` 角色放回本次对话。这里还没有往回程队列放东西。 这里只有一个工具，程序看到工具块就直接取命令，不再按工具名称查找处理函数。

要验证开头的猜测，我们在本机让读取替身等一个放行信号。暂停期间，处理请求和接收输入的两个测试线程都还在运行，终端只调用过一次 `input`。放行并收到最终回答后，第二次输入才发生。这个实验数的是程序何时再读输入，不判断键盘能不能提前打字。

所以，哪怕两边分成两个进程，终端仍会停在[等待回复的 `get()`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L84-L86)。Main 自己也在处理这条请求，暂时不会回到外层队列取另一条 `ping`。若希望桌面窗口能同时处理点击，接收回复期间还要让负责交互的代码继续工作。例如可以先交还界面的控制权，等回复到达时再更新页面。后面原图的事件通道表达的就是这种设计方向。

<a id="stop"></a>

## C　画面上没有回答，回程队列一定是空的吗？

<a class="step-link" href="#walk-C" data-jump="C01">发同一个问题，等回复 · 看第 1 步 ↗</a>

这次只改 B 的一个条件。第一轮回复仍然只含 `call_1` 这个工具块，仍有相同的读取参数，把停止标记从 `tool_use` 换成 `end_turn`。请先找出最早改变执行方向的那一行，再猜回程队列里有没有消息。

答案在[检查停止标记的地方](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L169-L181)。这版循环先追加完整回复，接着只问 `stop_reason` 是否等于 `tool_use`。C 不相等，于是跳出内层循环，根本没走到遍历工具块的地方。[上一章的循环](/zh/s04/#source/s04/A/1/0/738)也先看停止标记。不同之处在于，上一章会带上此前的对话，还给循环规定了最多能问几轮。

后面仍要[提取文字并送回结果](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L186-L192)。最后一条回复只有工具块，找不到任何 `text`，所以得到下面这条消息。

```json
{"type":"result","data":""}
```

C 问了模型 1 次，读了文件 0 次，回了 1 条消息。终端取出的是空字符串，可以继续读下一次输入。把最后一条回复换成带有部分文字、标记为 `max_tokens` 的回复，已有文字仍能送回，因为这里对所有非 `tool_use` 的标记都走同一出口。

反过来也值得一试。如果标记为 `tool_use`，里面却没有工具块，程序会追加一个空的结果列表，然后再问。它把每次模型请求的 `max_tokens` 设为 8,000，限制的是这一次请求允许生成的长度。本章的内层 `while True` 没有设置总轮数上限。

<a id="failure"></a>

## D　这一次真的没有回信

<a class="step-link" href="#walk-D" data-jump="D01">发同一问题并等待 · 看第 1 步 ↗</a>

回到 B，保留 `tool_use`，只删掉工具输入里的 `command` 字段。Main 已经回过 `pong`。你预计它能给终端发一条错误消息吗？

沿着[取参数的那一行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L178-L184)读。Python 要先从 `block.input` 中取出 `"command"`，才能调用 `run_bash`。键不存在就抛出 `KeyError`，连命令函数都还没进。外层没有接住这个异常，`main_process` 提前结束，最后的 `send_queue.put` 没有发生。

这次和 C 的差别可以用一个动作判断。**回程队列能不能取出一条消息？** C 能，虽然内容为空。D 不能，桥会一直等在那里，除非另外有消息或外力中断它。本机用两个测试线程重放这一段时，处理函数已经退出，发送问题的线程还在等待。测试最后另外放进一条消息释放线程。原程序没有这一步恢复措施。

### 命令超时，为什么倒能得到答复？

[命令处理函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L124-L144)对少数情况有自己的处理办法。Main 告诉模型工作目录在哪里，只提供一个执行命令的 `bash` 工具，要求字符串参数 `command`。命令文字命中四个禁止片段中的任一个会直接返回拦截文字。其他命令在程序启动时的工作目录运行，最多等待 120 秒，时间耗尽会返回 `Error: Timeout (120s)`。这两种错误都可以作为工具结果交给模型，模型仍有机会给终端答复。

本课用替身让命令报告超时，又给模型安排了和 B 相同的最后一句话。终端收到的仍是「已读说明。」，回到 `call_1` 的内容才发现它收到的是超时错误。**只看最后的文字，连工具是否成功都判断不了。**

正常返回时，代码把标准输出和错误输出按这个顺序拼接，去掉两端空白，最多保留前 50,000 个字符。空内容用 `(no output)` 占位。拼接次序不能反推出两路输出产生的先后，代码也没有按命令退出码判断成败。

[原测试开头](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s05_bash_non_utf8_output.py#L1-L8)还描述了一种会让 Main 提前退出的故障。文件有时采用 GBK 编码，也可能是二进制图片。按 UTF-8 强行解读这些字节，可能中途报错。固定版给两路输出都设了 `errors="replace"`，遇到无法解读的字节就用替代字符继续。这能保住后续处理，但不能把 GBK 原文准确还原。

<a id="startup"></a>

## E　同样是 Main 退出，为什么这次只等五秒？

<a class="step-link" href="#walk-E" data-jump="E01">Renderer 进入启动探活 · 看第 1 步 ↗</a>

把故障挪到第一次提问之前。在本机给程序换上离线模型客户端，并省去模型名称 `MODEL_ID`。[Main 初始化](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L113-L124)时先创建客户端，再检查模型名。这个条件下它会在取第一条消息之前退出。

Renderer 也在启动。两边谁先走到自己的检查位置没有保证。可以确定的是，这次没有 `pong`。桥的 [`ping()`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L93-L97) 最多等 5 秒，超时后抛出表示队列里没取到消息的 `queue.Empty`。终端没有进入首次输入。程序会去做清理，异常仍会传出。

| 等待的位置 | 等的对象 | 到时间会怎样 |
| --- | --- | --- |
| E 的 `ping` | 回程消息 | 5 秒取不到就抛异常 |
| D 的 `send_message`，以及 `list_sessions` | 回程消息 | 源码没有指定等待上限 |
| Main 内的 `run_bash` | 单次命令执行 | 120 秒超时转成错误文字 |
| 入口的第一次 `join` | Main 子进程退出 | 最多等 5 秒，再检查它是否仍在运行 |

现在可以回答开头的问题了。探活时那五秒只属于这一次探活，后面发送问题并不会继承它。要是 Main 收到一个无法识别的消息类型，分支里也没有默认回信，等待方同样需要考虑收不到回复的情况。

<a id="close"></a>

## F　关闭窗口后，谁负责结束工作？

<a class="step-link" href="#walk-F" data-jump="F01">识别 q，退出读取循环 · 看第 1 步 ↗</a>

在终端可以输入时敲 `q`。[输入循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L220-L234)还接受 `exit` 和空行，会先去掉首尾空白并忽略大小写。读输入时遇到文件结束或键盘中断，也会退出这个循环。随后 Renderer 往去程队列放一个 `None`，Main [取到它就停止](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L148-L153)。

这里还有一个容易漏掉的动作。[入口的 `finally`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L252-L261) 在 Renderer 返回或抛错时都要运行。它会再送一个 `None`，然后调用 `join(timeout=5)` 等待 Main 退出。正常输入 `q` 时，两个地方各发了一次停止消息。Main 取到第一条就够了。它可能先退出，也可能在第二条发出之后才取到第一条。

等完检查 `is_alive()`。如果子进程还活着，程序请求终止它，再调用一次没有超时参数的 `join()`。本机正常退出已走通，仍存活的条件用可控的进程替身验证。这里不能推出「退出最多用五秒」。

D 如果一直停在等待回信处，输入循环就还没有机会读到下一条 `q`，入口也不会平白开始清理。这份程序把正常关闭和停止 Main 连在了一起。要让桌面应用在关掉一个窗口后仍保留任务，需要另行设计任务的生命周期，也就是何时创建、运行、结束和恢复。

<a id="shell"></a>

## 回到第一张图，桌面窗口应该把什么交出去？

前面的等待实验用 Python 模拟进程分工。现在翻回原章的 Electron 方案。假设「检查配图说明」来自一个网页按钮，你希望页面拿到的是「发消息」这个动作，还是启动任意程序的能力？

![原章的桌面分工图。左上蓝色 Main 和右上绿色 Renderer 通过黄色 IPC 桥双向通信，下面是预加载脚本、Sidecar 和数据库。](/s05/electron-arch.svg)

从右上角开始，沿着两对黑色实线追一次去程和回程。绿色 **Renderer** 用 Chromium 浏览器引擎显示网页，用 HTML、CSS 和 JavaScript 组织内容、外观和交互。React 或 Vue 可以协助更新页面上的元素，这些元素组成的结构叫 DOM。图里把渲染器放在受限环境里运行，让页面把需要系统能力的请求交出去。

中间黄色块是 **IPC 桥**。下面的浅蓝色 **Preload** 是加载页面时运行的脚本，图上有两根虚线从左右两端指向它。原章设想它在渲染器内与网页脚本分开运行，用 `contextBridge.exposeInMainWorld` 向页面提供有限的一组方法。**只让页面提出约定好的请求**，就是这里说的窄接口。

[原章的 JavaScript 示意](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/README.md#L94-L109)把这些方法放在 `window.workbuddy` 上。按设计，React 组件调用 `window.workbuddy.sendMessage("hello")`，请求经 IPC 交给 Main，Main 转给 旁边的服务进程 Sidecar，服务再送到相应的命令行会话。

| 页面侧的设计示例 | Python 版实际提供什么 |
| --- | --- |
| `sendMessage("hello")` 用 `ipcRenderer.invoke` 请求 `agent/send` | `send_message` 发的是 `agent/message` |
| `onResponse(callback)` 用 `ipcRenderer.on` 订阅 `agent/response`，回复到达时通知指定函数 | 桥直接等队列，没注册通知函数 |
| `listSessions()` 询问 `session/list`，扩展示例还有 `createSession` | 能询问列表，不能通过桥来创建会话，另有 `ping` |

示意接口没有把读写文件的 `fs`、启动进程的 `child_process` 或加载模块的 `require` 交给页面。原章担心的是，一旦网页里混入意外脚本，例如发生跨站脚本注入（XSS），脚本可能使用页面能拿到的全部能力。如果桥上提供一个能随意执行命令的入口，换成传消息也没有解决这个问题。接收方还得判断发来的是谁、要做什么、能否获准。

回想 s04 的[请求、决策、审批和执行记录](/zh/s04/#source/s04/A/1/0/605)。s05 的[章节声明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L30-L35)保留的是「通过请求让助手工作」这一点。这版只用几个字符串检查命令，没有接上 s04 的审批、钩子和审计流程。Python 渲染器也只是按约定调用桥，没有操作系统替它禁用文件访问。图上画的安全目标，仍要逐项实现和验证。

### 左边的 Main 要做哪些事？

蓝色 Main 在图里用 Node.js 运行 JavaScript，还可以调用原生系统接口。把图上的文字与原章的职责表合起来看，主要有六件事。

1. 用 `BrowserWindow` 创建、销毁、恢复窗口，通过 `app` 管应用何时启动和退出。
2. 启动、监控、必要时重启服务进程 **Sidecar**。紫色 `spawns` 箭头从 Main 指向这个子进程。
3. 接上菜单、对话框、托盘、全局快捷键、文件关联和自定义网址协议。原章以 `protocol.js` 指代处理网址协议的部分。
4. 按请求的用途选择处理函数。让调用方用方法名和参数请求另一端办事，叫**远程过程调用**（RPC）。两端可以在同一台电脑上。用 JSON 消息约定请求和答复格式的一种办法叫 JSON-RPC。
5. 把连接外部服务的程序组织成进程池。确定哪些连接器可信，启动它们并监控运行情况。
6. 到约定时间触发自动化任务。

原图下方，紫色 Sidecar 标注为 Node.js 子进程，负责管理命令行会话，用本机通信通道 Unix Socket 收发 JSON-RPC，把最近的日志留在容量有限的环形缓冲区里。右侧 SQLite 是本机数据库，列出会话、消息、用量、自动化任务四类记录。看图例，实线表示直接调用，虚线表示间接访问。Main 和 Sidecar 各有一根虚线指向数据库。图把调度和安全检查集中到 Main 一侧。

[英文原图](/s05/electron-arch-en.svg)和[原章字符图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/README.md#L63-L84)也能沿这条路线读。字符图把 Main 和 Renderer 的双向交互放在上方，向下单画 Main 启动 Sidecar。原文用 `route_to_sidecar(task)` 示意转发、用 `quit` 示意退出。[当前代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L148-L176)实际接收的是字典或 `None`，Main 在自己的消息循环里直接问模型。

<a id="topology"></a>

## 第二张图里，关掉的到底是窗口还是会话？

想象你同时打开两个窗口。窗口一有两个标签，分别讨论项目一和项目二。窗口二只有一个标签，讨论项目三。合起来是两个窗口、三个会话。关掉第一个窗口，消失的是显示两个标签的地方。底下的两个任务要不要一起结束，还需要另外决定。按原章设计，每个会话有自己的对话记录、工作目录和可用工具集合。

![完整进程图。顶层从渲染器经预加载桥指向本机数据库，中部为服务和命令行会话，下方两条虚线分向外部连接器与安全审计。](/s05/process-architecture.svg)

这张图画的是后续章节要拆开的设计。对照着读，可以避免把同一个大框里的所有东西数成一个进程。

**先看顶行。** 淡紫色大框标出 Main 统筹的窗口、系统集成、IPC 和进程生命周期。两根灰箭头从 Renderer 指向 Preload，再指向 SQLite。Renderer 用 React 编写界面，Vite 负责构建，桥上标着 `contextBridge / IPC`。数据库旁的 `better-sqlite3` 是图中选用的访问库，`WAL` 表示先写日志的记录方式。图上这条线只表达访问关系，不能推出网页可以直接读写数据库。

下面一行写着「多组 RPC 领域通道」，并注明双方用 JSON-RPC 通信。可以把它想成按职责整理的方法清单。原章以 `index.js` 为例，用 `ipcMain.handle()` 登记处理函数，渲染器通过预加载桥间接使用 `ipcRenderer.invoke()` 发起调用。

| 负责的事 | 原章列出的方法示例 |
| --- | --- |
| 会话 | `session/create`、`session/destroy` |
| 工具 | `tool/execute`、`tool/list` |
| 记忆 | `memory/getProfile`、`memory/saveSettings` |
| 外部连接 | `mcp/connect`、`mcp/disconnect` |
| 技能 | `skill/load`、`skill/list` |
| 自动化 | `automation/create` |

**再看中间。** 绿色 Sidecar 区域标出独立子进程、本机套接字或命名管道（Named Pipe）以及空闲 30 分钟后自动退出。它们是图里的设计条件。s05 没有启动这项服务，更没有开始计这 30 分钟。

- 左侧的 `RingBuffer` 是有上限的日志缓冲区。写满后，新内容会逐渐替换旧内容。
- 中间的向下箭头指到 `SessionProcess`，即负责运行单个会话的部分。图中用 PTY（伪终端）让 macOS 或 Linux 上的命令行程序像接着终端一样运行。右侧另画了一条控制通道 `Control Socket`。
- 黄色长条是命令行界面（CLI）会话。原图写了 `cbc / agent-cli --serve --port`，每个会话分配独立的 PTY 子进程，并用 `127.0.0.1:port/api/v1/acp` 表示本机上供客户端和助手通信的地址（图上标为 ACP HTTP 端点）。这里的 `port` 是待分配的端口号。这些是图上标注，s05 里没有这个地址可供访问。

**最后顺着两根虚线向下看。** 左边是用模型上下文协议（MCP）接外部工具的连接器，示例有腾讯文档、飞书或钉钉、GitHub 和企业微信。图中列出流式 HTTP（`streamableHttp`）和标准输入输出（`stdio`）两种通信办法。右边列出受限环境中的命令执行、权限拦截和审计日志。日志以 JSONL 逐行保存记录，用 SHA-256 摘要把前后记录连起来。原章将服务、会话、连接器、审计分别引到 s06、s07、s17、s23。[英文全图](/s05/process-architecture-en.svg)保留了同一组连线。

### 还有两条虚线，为什么在代码里找不到？

[原章的代码关系图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/README.md#L12-L22)把职责串成「Renderer 界面 → Main → IPC 桥 → Python Harness（组织模型与工具的程序） → 发往界面的事件流」。另有两根虚线，一根从桥指向运行状态，标为 `state`，一根从状态指回桥，标为 `recover`，表示按保存的状态恢复工作。

这幅图不能当作 B 的逐行执行顺序。你已经看到，Python 终端先调用桥，再由 Main 取消息。它只返回最后的结果，没有持续推送事件、保存进度或重启会话。若 Renderer 崩溃，进程分离给 Main 留下重新创建窗口的可能。若 Main 崩溃，D 的等待现象又提醒我们，即使另一端还在运行，用户也可能无法继续操作。

同一进程的线程共享内存，一次进程级故障可能影响所有线程，但某个线程里抛出的普通异常并不必然让整个进程退出。进程分离给两边分别处理故障的机会。能否恢复，还取决于有没有察觉故障、保留状态并安排重建。

<a id="practice"></a>

## 怎样复核这几个判断？

原章从仓库根目录运行 `python s05_electron_shell/code.py`，让你观察进程是否分开、等待时能否继续操作、一个角色退出后另一端怎样。默认入口会配置模型服务，也能运行命令。跟着本课练习，无需启动默认入口。

若有[固定版上游仓库](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b)，下面这条命令会在[公共入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L37-L46)打印章节关系后退出，无需密钥。它不会启动两个应用角色，也不能检验等待行为。

```sh
python3 s05_electron_shell/code.py --demo
```

本章的结论分别怎么得到？可以按下表回查。

| 观察的问题 | 本机做了什么 | 可以确认什么 |
| --- | --- | --- |
| A、E 的进程和启动 | 运行原入口，用离线替身代替模型客户端和配置读取，核对进程编号，另跑一次缺少模型名的情况 | Main 在另一个进程，正常时可以反复提问，启动失败时没有第一次输入 |
| B、C、D 的分歧 | 用线程和队列运行原处理函数，以可暂停的读取替身和预设回复控制顺序 | 输入次数、处理函数退出、回复条数、工具结果和等待位置。进程数量看 A |
| F 的清理 | 正常入口输入 `q`，另用替身分别返回存活和已退出 | 正常出口和两条清理分支，不能证明真实的卡死进程一定能回收 |

[上游的四项回归测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s05_bash_non_utf8_output.py#L38-L122)也用了预设模型和线程。前三项在临时目录分别准备 GBK 文本、二进制内容、UTF-8 文本。每次都要求主处理函数返回 `done`，送给模型的 `call_1` 结果非空，随后再发 `ping` 仍能收到 `pong`。第四项把中文放在标准输出，把非法字节夹在错误输出的两个标记之间，检查合并结果的开头、结尾和编号 `stderr_case`。四项都通过了。

测试里为了及时报告失败，取结果的那一端自己加了 5 秒上限。请再对照一次 [`send_message`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L82-L86)。测试设置的等待期限没有出现在桥的这行代码里。

<a id="challenge"></a>

## 独立挑战　收到了消息，就算探活成功吗？

先不看答案。给桥两条空队列，只在回程队列里预放一条上一轮的 `{"type":"result","data":"上一条回复"}`。这次根本不启动 Main。现在调用一次 `ping()`，会等 5 秒、拿到 `main alive`，还是出现第三种结果？请写下去程会留下什么，指出第一处可以发现异常的代码，并想一个会让错误实现暴露出来的断言。

**再换一个条件。** 回程里的旧消息也写成 `{"type":"pong","data":"main alive"}`。你上面的断言还能证明这条回复属于这一次请求吗？设计一个两次探活先后交错的例子，说明你想给消息增加什么。

<details>
<summary>写下判断后，核对一次实际取消息的过程</summary>

[桥先放入 ping，再从回程拿一条](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/code.py#L93-L97)。回程已经有消息，立即就能取到。桥只读 `data`，没有核对 `type`，所以返回「上一条回复」。去程还留着没被取走的 `ping`。本机特意断言返回值是 `main alive`，这个断言果然失败了。

可以在取出消息后、返回内容前核对种类。本机把旧消息换成 `pong`，没有运行 Main，桥照样返回了 `main alive`。仅检查种类，旧消息也能通过。假设第一次探活已经超时，迟到的答复恰好在第二次探活发出时抵达，光比文字和类型就认不出来。可以给每次请求不同的编号，让回复带回原编号。测试预放第一次的回复，要求第二次不得把它当成自己的成功凭据。等待时还得保留总期限。这是改进方案，当前代码没有实现。

</details>

<a id="next"></a>

## 下一步，把请求送到正确的会话

如果窗口一的两个标签都发来「检查配图说明」，一个指向项目一，另一个指向项目二，Main 怎么知道该读哪一份？回看 `agent/message`，里面只有消息类型和这句文字。就算把挑战里的请求编号加上，也只解决了哪条回复配哪次请求。**还缺一个能指明会话的标识。**

s06 将引入 Sidecar 服务。发出请求前，先要知道怎样连到服务、确认它已经能接收消息。可以先看它[怎样登记多组方法](/zh/s06/#source/s06/A/1/0/195)，以及[怎样用会话编号找回项目和消息](/zh/s06/#source/s06/A/1/0/247)。服务通过 JSON-RPC 接收请求，用有界的环形缓冲区保留最近的日志。对照上面的完整架构图时，别忘了再数一次进程。下一章的[教学连接](/zh/s06/#source/s06/A/1/0/423)用一对本机套接字和后台线程模拟服务通信。

[本章完整源码](/s05/code.py) · [上游中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/README.md) · [上游英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s05_electron_shell/README.en.md) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)

[进入 s06，把请求交给独立服务 →](/zh/s06/)