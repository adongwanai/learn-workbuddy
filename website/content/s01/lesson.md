

## 模型说完了，文件读了吗？

你刚接手一个陌生项目，打开工作区，对助手说，“读根目录的 `README.md`，告诉我项目名。”

你在这轮回复里看见一句话，“我先查一下。”你去看提供模型接口的服务方（provider）发来的回复。它在这轮回复上标了 `end_turn`，意思是这一轮生成结束了。

**现在可以断定助手不会再读文件了吗？** 先选一个判断，再想想，要是只能多看一处，你会看回复里的哪个地方？

一次回复可以分成几个**内容块**。写给人看的句子放在 `text` 块里。模型还可以用 `tool_use` 块请求程序替它做事。比如，让程序把一条命令交给系统的命令解释器（Shell）。本章给这个工具起的名字是 `bash`，命令 `cat README.md` 的意思是输出文件内容。

请比较下面两份回复。两边的用户问题、文字和停止标记全都一样。我们只在第一份里多放一个块。字母 A 是这次调用的编号，稍后要用它找回结果。

| 这轮回复里有什么 | 有调用 | 无调用 |
| --- | --- | --- |
| 文字块 | 我先查一下。 | 我先查一下。 |
| 工具请求块 | A 请 `bash` 执行 `cat README.md` | 没有 |
| 服务方的 `stop_reason` | `end_turn` | `end_turn` |

先分别写下你预计会执行几次工具。再加一个问题，假如只准问模型一次，哪一边的对话记录里还会多出文件内容？

推演用**案例 A 到 E**标记五种走法，**调用 A、B**则标记同一份回复里的两次工具请求。看到字母时，先看它指的是整个案例还是其中的一次调用。

这是第一章，可以从这里直接开始。会读 Python 的列表、字典和 `for` 循环就够了。我们用虚构项目“星桥”推演，固定回复、文件内容和轮数，便于只改一个条件。网页不读取你的工作区，不执行命令，也不需要模型密钥。后面会把这组例子和上游的实际测试分开核对。

<a id="request"></a>

## 一次提问怎样变成一次模型请求

想象你和一个只能回消息的模型聊天。它写出 `cat README.md`，你得自己运行，再把输出贴回去，它才有机会看见项目名。上游原题更长，“看看我的目录里有哪些文件，再执行 XXX.py。”如果先要目录清单才能选脚本，你就得来回传递好几次。只发一次提示词，第二步所需的信息从哪里来？

把传递消息和调用工具的工作交给一段程序，这层程序在书里叫 **Harness**。模型提出下一步，程序处理请求，再让模型根据结果决定后续行动。这样配合起来的助手就是这里的 **Agent**。反复走这一段叫 **Agent Loop**。原章用 ReAct（Reasoning + Acting）帮助理解这种配合，模型根据已有信息判断，程序执行，新的观察又能影响下一次判断。我们能检查请求和结果，无须猜测模型心里想了什么。

先从[命令行入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L283-L297)看程序怎样接收那句提问。程序把它放进一份按时间排列的消息列表，入口叫它 `history`，传给 `agent_loop` 时参数叫 `messages`。两个名字指着同一份列表。下面是第一条消息。

```json
{"role":"user","content":"读根目录的 README.md，告诉我项目名。"}
```

`role` 说明消息站在哪一方，`content` 放实际内容。第一次请求时，模型只收到这一条对话消息。打开[发请求的这段代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L240-L246)，还能找到对话以外的四项信息。

- `model` 选择模型。`system` 交代当前工作目录，要求编码助手用 bash 动手解决任务。
- `tools` 告诉模型有哪些工具可请求、怎样填写参数。[唯一的工具定义](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L93-L107)写了名称 `bash` 和用途，还给出输入格式 `input_schema`。输入应是一个对象，必须有字符串字段 `command`。这一步只把用法发过去。
- `max_tokens=8000` 限制这次回复最多生成多少个 token。token 是模型处理文本等内容时使用的计量单位，和汉字没有固定的一一对应关系。

本章把**请求模型一次并处理这次回复**算作一轮。为看清边界，先让 `max_turns=2`，整次提问最多可以请求模型两次。刚才那次已经占了一轮。接下来无论模型在同一份回复里提出几个调用，都还只算第一轮。

<a id="turn"></a>

## 从哪一行开始，两份回复走了不同的路

<a class="step-link" href="#walk-A" data-jump="A03">检查同一条回复 · 看第 3 步 ↗</a>

假如你只看到“我先查一下。”，两份回复确实分不出来。打开 [AgentTurn.from_response](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L128-L165)，跟着 `for block in content` 再看一遍。程序只遍历一次内容块，整理成一个代表本轮的对象 `AgentTurn`。这一步叫归一化。它让后面判断是否继续和实际执行工具的代码共用同一份解析结果。

| 字段 | 有调用的回复 | 无调用的回复 |
| --- | --- | --- |
| `content` | 依次保留文字块、请求块 A | 只含文字块 |
| `text` | 我先查一下。 | 我先查一下。 |
| `tool_calls` | 一项调用 A | 空 |
| `provider_stop_reason` | `end_turn` | `end_turn` |

读取文字块时，程序把几段文字按原顺序直接拼起来，不补空格。遇见 `tool_use`，才会在[这个分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L149-L158)生成一个 `ToolInvocation`，也就是待执行的一项调用。把同样的命令写进普通文字块，调用列表仍然为空。

A 只有三个要交给执行函数的字段。`tool_use_id` 是从块的 `id` 取出的编号 A，`name` 是 `bash`，`arguments` 是从 `input` 复制的参数 `{"command":"cat README.md"}`。这样执行函数就不用了解某一家服务的回复对象长什么样。

[写入历史的这一行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L247-L251)值得单独停一下。程序保存的是 `turn.content`，也就是整轮助手消息。哪怕后面决定直接返回，这一行也已经执行了。如果这里只保存 `turn.text`，历史里就只剩“我先查一下。”，以后带着编号 A 回来的结果该和哪次请求配对？

接着两边都调用 [stop_reason_for](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L219-L228)。刚才在解析时多出来的那项调用，现在第一次改变循环的去向。

```python
if turn.tool_calls:
    return None
if turn.provider_stop_reason == "max_tokens":
    return LoopStopReason.MAX_TOKENS
return LoopStopReason.FINAL_ANSWER
```

无调用的一边，程序继续检查服务方的标记。这里是 `end_turn`，于是[直接返回](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L253-L262) `final_answer`，工具执行 **0 次**。所谓“最终回答”竟然只是“我先查一下。”这个名称记录的是程序按哪条规则停下，无法保证答案正确，甚至无法保证问题得到了解答。

有调用的一边，第一句条件就成立了。这里的 `None` 表示**目前没有理由跳过本轮的工具处理**。循环会执行 A 一次。至于执行完还能不能再问一次，得继续往下看。

<a id="history"></a>

## 工具读完，模型什么时候才知道项目名

<a class="step-link" href="#walk-A" data-jump="A05">看第三条消息 · 看第 5 步 ↗</a>

现在只跟有 A 的这条路走。我们给 `cat README.md` 约定一行输出 `# 星桥`。在 Markdown 文件里，行首的 `#` 表示一级标题。

[执行函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L201-L216)取出 `command`，检查通过后把它交给 `run_bash`。拿到输出，程序把它包进一个 `tool_result` 块。留意编号从哪里来。

```json
{"type":"tool_result","tool_use_id":"A","content":"# 星桥"}
```

工具已经读完了。可这时 `messages` 里还只有一问一答。返回的块先留在 `results` 里。[接下来的三行动作](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L264-L269)决定了它什么时候才成为对话的一部分。

```python
results = [execute_bash_call(call) for call in turn.tool_calls]
tool_call_count += len(results)
messages.append({"role": "user", "content": results})
```

先收齐结果，再累计调用次数，最后把这一批结果放进**同一条**消息。程序把结果记在 `user` 这一侧，用它回答上一条 `assistant` 消息里的工具请求。看到 `user` 时别急着数人说了几次话，看看里面装的是提问还是工具结果。这一次，你只说过一句话。

沿着表往下读，每一行只看新追加的那条消息。

| 历史序号 | 角色和内容 | 谁能在这一步看到什么 |
| --- | --- | --- |
| 1 | `user` 提出问题 | 第一次请求只带这条历史 |
| 2 | `assistant` 说“我先查一下。”并请求 A | 程序保留整条回复，文件还没读 |
| 3 | `user` 带回 A 的结果 `# 星桥` | 历史中已有标题，模型还没收到新请求 |
| 4 | `assistant` 说“项目叫星桥。” | 第二次请求带上了前三条历史，模型才有依据给出这个回答 |

第 3 条和第 4 条之间藏着一个决定。[回到循环开头](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L239-L246)，还有一轮可用，程序才把三条消息一起送过去。我们给第二轮安排的回复只有文字，停止标记仍是 `end_turn`。程序先存下这条回复，再返回 `final_answer`。到这里是一句提问、两次模型请求、一次工具调用、四条消息。

试着用手遮住表的最后一行。现在程序已经知道标题，模型却还没看到。如果取消第二轮，会留下什么？

<a id="budget"></a>

## 结果已经写回，还能停在第一轮吗？

<a class="step-link" href="#walk-C" data-jump="C06">只给一轮 · 看第 6 步 ↗</a>

只把上限从 2 改成 1，第一轮的输入和回复一个字都不变。程序照样处理 A、得到 `# 星桥`、写入第 3 条消息。等它再走到 `for`，已经没有下一个轮号了。程序沿着[循环外的出口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L271-L279)返回 `max_turns`，标题留在历史里，`final_text` 仍是“我先查一下。”。

**写回结果改变的是本地历史。发起新请求才会把这份历史交给模型。** 两个动作可以只发生前一个。原章默认上限是 8 轮。若每轮都有调用，第八轮的结果也会留下，程序不会自己再发第九次请求。要是每次收到工具请求都无条件继续，模型不停请求工具，程序就没有确定的停止点。

再试一个改动。拿开头**没有调用**的回复，只把 `end_turn` 换成 `max_tokens`。这表示服务方因本次生成达到上限而截断了回复。文字看起来像不像完整句子都不影响判定。程序保留已生成的文字，返回 `max_tokens`。上游测试特意把这段文字设成了 `partial`。

[AgentLoopResult](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L168-L176) 把每次返回的五个字段都留给命令行和测试。下表各行都从同一条用户消息开始，前四列是结果字段。最后一列用来核对第五个字段和实际历史。

| `stop_reason` 程序为何停 | `turns` 已问几轮 | `tool_calls` 已处理几项 | `final_text` 最后一轮文字 | `provider_stop_reason` 与历史末条 |
| --- | --- | --- | --- | --- |
| `final_answer` | 2 | 1 | 项目叫星桥。 | `end_turn`，助手答复 |
| `final_answer` | 1 | 0 | 我先查一下。 | `end_turn`，助手答复 |
| `max_turns` | 1 | 1 | 我先查一下。 | `end_turn`，工具结果 |
| `max_tokens` | 1 | 0 | 我先查一下。 | `max_tokens`，助手残文 |

表里第一行也用完了两轮，为什么没有返回 `max_turns`？因为最后一轮没有请求工具，程序在循环里面就返回了。只有一直走到循环外才会报告轮次用尽。[入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L232-L239)还会检查轮数上限。只要它小于 1，程序就会在第一次请求前抛出 `ValueError`。

同名字段容易混淆。单轮 `AgentTurn.tool_calls` 存放这一轮要做的各项调用。最终 `AgentLoopResult.tool_calls` 是累计处理的项数。调用次数可以比轮数多。下一步我们就让它发生。

<a id="batch"></a>

## 同一轮要读两份文件，历史会多几条

<a class="step-link" href="#walk-E" data-jump="E06">看两项结果怎样回填 · 看第 6 步 ↗</a>

你接着想把根目录说明和第一章的说明放在一起比较。这回假定模型在同一份回复里把两项请求都提了出来。为了能和刚才逐项对照，我们重开一份只有原问题的历史，让模型在首轮多请求 B，连第一句“我先查一下。”也保留。

| 调用编号 | 交给同一个 `bash` 的命令 | 合成输出 |
| --- | --- | --- |
| A | `cat README.md` | `# 星桥` |
| B | `cat s01_agent_loop/README.md` | `# 第一章` |

先在纸上给 A、B 各留一个放结果的位置。A 刚返回时，B 已经开始了吗？此时能把 A 的结果单独添进历史吗？

再读[列表推导式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L264-L269)。它按请求顺序逐个调用函数。A 返回后才轮到 B。B 还在读时，A 的结果已在收集中的列表里，对话历史仍然只有两条，调用累计值还没加。等 B 也返回了，计数一次加 2，第 3 条消息的内容就是 `[结果 A, 结果 B]`。每个结果块都带自己的编号，即使两次都调用 `bash` 也能区分。

如果停在第一轮，这就是一轮、两次调用、三条消息。恢复两轮上限后，第二次请求带着两份结果一起出发。我们约定第二次回复为“项目叫星桥，另一份介绍第一章。”到这里仍然只有四条消息。两份合成文件各只有一个标题，实际比较长文还得读正文。

把这个过程倒过来检查也很有用。假如第 3 条只有 A 的结果，就回到收集结果的位置找 B。假如第 3 条里 A、B 都在，模型却没有答复，先看有没有发第二次请求。两种情况在屏幕上可能都像是助手没说完话。

<a id="shell"></a>

## 读不出字，结果块还会回来吗？

假设 B 的文件名没写错，却是用 GBK 保存的中文。GBK 和 UTF-8 是两种把文字编码为字节的方法。用 UTF-8 去读 GBK 字节，可能遇到无法解码的部分。要是这里抛出错误，把整个循环打断，历史就只记得模型要过文件，找不到配对的结果。

原章的[命令执行函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L180-L198)给出了另一种处理方法。它设了 `encoding="utf-8", errors="replace"`，把无法解码的部分换成替代字符 `U+FFFD`。程序还能拿到字符串，按编号回填。**结果能送回去，原文未必读对了。** 若要准确比较两份说明，还需要先解决编码问题。

沿着一条命令实际经过的位置，再查几种失败会停在哪里。

1. [取参数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L204-L209)。没有 `command`、值不是字符串或只含空白时，程序直接把“需要非空命令”的错误文字装进结果。没有进入 `run_bash`，但这一项仍被计入调用次数，下一项也能接着处理。
2. [检查命令](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L180-L184)。程序检查五段固定字符串，涉及递归删除根目录、提权、关机、重启和向设备路径重定向。命中就返回阻止执行的文字，不开子进程。这样检查一小组字符串会误拦，也会漏掉危险操作。它无法限定命令只读、只访问当前目录，或取得用户许可。
3. [等待系统执行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L185-L198)。`shell=True` 表示交给系统的命令解释器处理，工作目录取程序当前目录。工具名叫 `bash`，代码没有指定必须启动哪一个解释器。单次等待上限 120 秒。超时、找不到文件等系统异常有各自的错误文字。这段代码没有把所有异常都兜住。
4. [收取输出](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L193-L194)。命令平常输出内容的地方叫标准输出 `stdout`，常用来报告错误的地方叫标准错误 `stderr`。程序把前者完整放在后者前面，去掉整体首尾空白，不另补换行。空结果用 `(no output)` 代替，有内容就最多取前 50,000 个字符。这里没有按退出码判断命令成功与否，拼接的顺序也不能说明两路输出原本的时间先后。
5. [显示和返回](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L208-L216)。对非空命令，终端会先显示命令，再显示返回文字的前 200 个字符。结果块装的是函数返回的那段文字，超过 200 个字符的部分未必丢了。错误在这里也可以是一段普通结果文本。

再看看[解析时的默认值](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L137-L165)。如果服务方没有给内容，程序就用空列表。即使服务方标记是 `tool_use`，没有相应的内容块，程序也会以 `final_answer` 结束。认不出的块仍在原始内容列表里，不计入文字或调用。调用的编号、名称按字符串读取，字段缺失时用空串。输入是字典就浅复制一份，其他类型按空字典处理。因此，格式错了的调用也可能走到第 1 步，再因缺少命令返回错误。

还有一个容易漏掉的边界。s01 会记住工具名，却没用它选择执行函数。即使给调用换个陌生名字，只要它仍是 `tool_use` 块，程序照样交给 `execute_bash_call` 检查。若带的是有效命令，就可能实际执行。不要把工具定义当成权限检查。我们这里只让一个记录输入、返回固定输出的替身来验证这个分支，真正的授权问题留到 s04。

<a id="figure"></a>

## 回到原图，哪条箭头需要补一个条件

![上游核心循环原图。用户提问经过消息列表和模型，到达检查工具请求的菱形。有请求向下执行 bash 并写回，蓝色虚线指回历史。无请求从右侧返回。](/s01/agent-loop.svg)

[英文原图](/s01/agent-loop-en.svg) · [上游中文说明与架构图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/README.md#L12-L28) · [英文对照](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/README.en.md#L11-L26)

从左上角的“用户输入”出发。沿**蓝色实线**，新问题进入 `messages`，历史和工具定义一起交给模型。黄色菱形问的是“内容块里有 `tool_use` 吗？”在这里补上程序已经做过的一步，整条助手回复已经写进了历史。

- 有请求，沿**绿色**的“有，执行”向下，再向左。下方两个框分别表示执行工具和把 `tool_result` 写进历史。s01 只有 bash，即便两次都用它，也要逐项收齐再写。
- 看到**蓝色虚线**“下一轮 messages”，先在这里停住。能沿线回到上方、再请求一次模型，条件是还有轮次。若用尽，就带着刚写好的记录走向返回结果。这条通往 `max_turns` 的路在整图中没有单独画出。
- 没有请求，沿右侧**红色**的“无，停止”到返回框。框上简写的 `LoopResult` 对应源码里的 `AgentLoopResult`。框下列出三种可能，直接走这条红线只能到普通结束或回复截断。第三种“轮次用尽”来自刚才虚线前的检查。

图底部的蓝、绿、红图例分别指主路径、工具执行和结束。最右边的小字可以用来复述全程，解析一轮，按需执行工具，最后明确报告停止原因。给自己出一道看图题，手指从左上角出发，只经过一次模型调用，走到“写回”后就停。刚才哪个例子走了这条路？

上游还画了一张按代码组织的架构图。那张图用**浅蓝**标输入与返回值，**紫色**标调用模型的 Anthropic Messages 接口和解析回复的 `AgentTurn.from_response`，**绿色**标 bash 与结果写回。顺着箭头读，问题进入接口，回复交给解析函数。有调用就经 bash、结果写回再回到接口，无调用则从解析处分向结果对象。它和[源码开头的字符图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L4-L25)都省略了一些细节，读回到模型的箭头时，同样要加上轮次条件。

<a id="verify"></a>

## 怎样证明程序真的走过这条路

如果只对照最终文字“我先查一下。”，普通结束、生成截断、轮次耗尽三种情况都可能蒙混过关。换个办法，提前规定每次模型应该交出什么回复，跑原循环，再检查实际消息、工具编号和次数。

上游的[离线测试装配](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s01_agent_loop.py#L15-L68)先用测试版客户端替代模型服务，防止意外请求。测试再给它一个按顺序交付固定回复的对象。前三项的文件位置和文字都和“星桥”不同。

| 上游固定输入 | 预先写下的判断 | 去哪里检查 |
| --- | --- | --- |
| `pwd` 的调用编号是 `call_1`，标记却是 `end_turn`。第二份回复是 `done` | 用替身处理一次命令，问模型两轮。四条历史里，第 3 条指回 `call_1` | [标记与调用不一致](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s01_agent_loop.py#L70-L86) |
| 只有 `partial` 和 `max_tokens` | 保留残文，服务方和程序都报告 `max_tokens` | [截断测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s01_agent_loop.py#L89-L97) |
| 上限一轮，模型请求 `pwd`，标记是 `tool_use`，替身返回 `/workspace` | 停在 `max_turns`，末条还保存着 `/workspace` | [上限测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s01_agent_loop.py#L100-L111) |

[另四项测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s01_bash_non_utf8_output.py#L16-L84)在临时目录中真的让命令读取测试文件。GBK 笔记和二进制图片片段各测一次，都要得到带有 `call_1` 的非空结果，并能走到下一轮。UTF-8 文件要原样读出“中文笔记”。最后一项故意让标准错误带上非法字节，检查 `call_stderr` 收到两个标记，标准输出的标记排在前面。

这里有一处新旧描述要辨认。测试文件开头还描述了解码异常会让程序退出的故障。这一版的 [errors="replace"](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L185-L194) 已经处理了这些输入。本机离线核对时，以上七项原测试都通过了。我们另把“星桥”的固定回复和命令替身交给同版 Python 循环，核对执行次序和每次发出的历史长度。网页展示的是按这些规则安排的推演，真实模型可以提出不同请求。

<a id="challenge"></a>

## 独立挑战，怎样让一个错误版本露出破绽

有人把退出规则改成“看到 `end_turn` 就立刻返回 `final_answer`”。他拿一份只有文字的回复测试，顺利通过了。请你只用**最后一轮**构造一个能让这个版本失败的测试。

先盖住下面的核对方法。给自己一条用户消息、一次可用的模型请求和一份带 `end_turn` 的回复。自己选回复里还要放什么，给每个调用取编号，约定工具会返回什么。写出你要检查的执行次数、末条消息内容、两个停止原因。最后想想，如果你只数请求模型的次数，能抓到这个错误吗？

### 写完再核对

一种做法是给同一句“我先查一下。”加上 A，让命令替身返回 `# 星桥`。正确版本先保存整条助手回复，执行 A 一次，再把 A 的结果作为第 3 条消息写入。服务方标记保留 `end_turn`，循环返回 `max_turns`。错误版本执行 0 次，历史停在第 2 条助手消息，返回 `final_answer`。两边都只问了模型一次，最后一段文字也一样。

要把它写成断言，可以先用原测试里的替身装好这轮输入，用 `entered` 记录执行函数收到的调用编号，再在循环返回后核对下面几项。这里仅列检查部分。

```python
assert result.turns == 1
assert entered == ["A"]
assert result.tool_calls == 1
assert result.provider_stop_reason == "end_turn"
assert result.stop_reason.value == "max_turns"
assert len(messages) == 3
assert messages[-1] == {
    "role": "user",
    "content": [{"type": "tool_result", "tool_use_id": "A", "content": "# 星桥"}],
}
```

### 再换一个条件，试着自己判

最后一轮的服务方标记改成 `max_tokens`。第一份回复有文字和两个调用 A、B，第二份只保留同样的文字。请先给两份历史各画出最后一条消息，再标出哪里用到了服务方标记。

回到[决定本轮去向的函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L219-L228)和[收集结果之后的出口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L264-L279)核对。第一份在检查 `max_tokens` 之前就返回了 `None`，两个结果写入同一条 `user` 消息，最终报告 `max_turns`，同时保留服务方的 `max_tokens`。第二份没有调用，历史止于助手残文，直接返回 `max_tokens`。如果你两次都判成截断，就再找一次第一条 `return` 在哪里。

<a id="cli"></a>

## 在原项目里，三个入口各能看到什么

本章的[学习路径声明 PROGRESSION](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L39-L51)没有前一章依赖。它列出最小循环、单一 bash 工具、工具请求与结果的反馈，以及明确的停止规则。保留的交互入口是命令行（CLI），可以连续输入问题。

如果你只想确认原章安排，在上游完整项目根目录用 `python3 s01_agent_loop/code.py --demo` 就够了。[共享入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L53-L65)先让 [chapter_demo.py](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/mini_workbuddy/chapter_demo.py#L356-L405)打印标题、继承关系、新增机制、保留项以及说明和配图是否存在，随后退出。本机核对过这条离线路径。它没有跑模型循环，不能据此判断哪项工具真的执行过。`--eval` 另走评测路径，可以调用真实服务，不要和离线演示混用。

普通交互走另一条路。以下是读源码时用来辨认入口的说明，完成本课无需启动它。

- 上游第一次准备本地环境时，用 `pip install -r requirements.txt` 安装依赖，其中本章用到 Anthropic 客户端与 `python-dotenv` 配置加载器。原说明让读者从示例生成本地配置，填写 `ANTHROPIC_API_KEY` 和 `MODEL_ID` 后运行 `python s01_agent_loop/code.py`。直接运行可以产生真实请求和费用，还会执行模型生成的命令。仅适合自己能控制的隔离测试环境。原章建议用临时目录，目录本身不能限制访问权限。不要把凭据交给网页。
- [初始化代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L67-L94)尽可能启用终端行编辑，缺少 `readline` 时跳过。它加载本地配置，可覆盖已有同名设置。配置自定义服务地址时会清掉另一种认证变量。程序创建客户端，还会检查模型编号，缺少编号就退出。`--provider deepseek` 由共享入口把对应配置映射到兼容接口，也是在线路径。
- [命令行的外层循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L283-L304)用 `while True` 等你输入下一题。输入 `q`、`exit` 或空行会退出，忽略首尾空白和大小写，读取到输入结束或在输入时中断也会退出。每次新提问都沿用同一份历史。若有末轮文字就打印，若因截断或轮次用尽而停，还会显示停止提示。原说明用 `while` 概括反复提问模型的思路，实际控制一次任务轮数的是内层有上限的 `for`。

原章还给了三道题。不必执行命令，替每道题写一份你预期的首轮回复也能练习。

| 原题 | 对照时请观察 |
| --- | --- |
| `Create a file called hello.py that prints "Hello, World!"` | 模型只贴了代码，还是请求了能写文件的命令？看到什么证据才能确认写入成功？ |
| `List all Python files in this directory` | 哪一条历史第一次有目录内容？如果模型一直请求工具，谁负责让它停下？ |
| `What is the current git branch?` | 怎样区分模型写出的分支名和命令实际返回的分支名？如果当前位置不在仓库里呢？ |

模型可能有不同做法。每题都从回复的内容块开始找，再看有没有配对的结果和下一次模型请求。不能单凭模型说“做好了”就认定操作真的成功。

<a id="architecture"></a>

## 桌面窗口要一直等着这个循环吗？

到这里，我们一直用一张消息列表和几个函数追踪一次提问。把每一轮、每一项调用和退出结果分别写成明确的类型，哪怕先不学复杂框架，也能指出谁提出请求、谁执行、哪里能放测试。后面 23 章逐步加上多工具、记忆和恢复等机制时，就能找到该改动的位置。

下面是[上游给出的桌面架构对照](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/README.md#L192-L240)。这是按可观察行为独立编写的教学模型（clean-room）。它帮助解释为什么可能这样分工，无法据此确认商业产品的内部实现。

想象刚才的 B 要读很久，窗口仍得响应点击。在对照图里，桌面应用由 Electron 主进程管理，主进程通过后台辅助服务 `SidecarServer` 创建、销毁会话或查询状态。会话是一段可以继续的工作。耗时的循环放在单独的命令行会话进程中，界面就不必一直等它。顺着原图的层次往下读，可以看出请求越过了哪些边界。

```text
Electron 主进程
  └─ SidecarServer 后台服务
       └─ 经 Unix Socket 传递 JSON-RPC 请求
            └─ CLI 会话进程
                 └─ ACP HTTP 服务
                      └─ Agent Loop
```

Unix Socket 是同一台电脑上的进程间通信通道。JSON-RPC 约定怎样用 JSON 写清要调用的操作和参数。这里的 ACP 按原章指 Agent Communication Protocol，规定怎样与助手通信。图里通过 HTTP 提供请求入口。模型和程序之间的衔接层还可能要负责定义这些入口、注册和分发工具、处理流式回复以及恢复错误。

拿这张图对照 s01，可以看出三处简化。

1. 教学程序在同一个 Python 进程里直接调用循环函数，省去了桌面界面、Sidecar 和会话进程之间的通信，也没有单独的 ACP HTTP 服务。运行命令时仍然可以启动子进程。后续的 s05、s06、s07 会逐步拆开这几层。
2. 这段程序等一次同步请求返回后才解析。流式接口可以把回复拆成多次事件，内容块和最终的停止标记可能分开到达。若只盯着停止标记，就可能漏掉已经提出的工具请求。这也解释了为什么要保留内容块。s01 没有实现接收和拼接流式事件的逻辑。
3. 原章设想 Sidecar 用固定容量的环形缓冲区（RingBuffer）暂存连续输出，避免缓冲区随输出一直增大。原说明同时写了“不丢失”和“超出会被丢弃”。一旦超过容量，就不能承诺所有内容都留在缓冲区里。助手可以继续工作，旧输出可能已经无法从这里找回。s01 只用普通列表保存消息，没有实现环形缓冲区，单次输出截到 50,000 个字符也不能限制整段对话的总长度。

<a id="next"></a>

## 两份都能读，下一章还要解决什么？

把任务换回上游的两份真实说明。A 读 `README.md`，B 读 `s01_agent_loop/README.md`，比较它们各自讲什么。这里借用真实文件路径，前面约定的“星桥”和“第一章”两个标题到此为止。

s01 完全可以处理这两份文件。模型在同一轮提出两次 bash 调用，循环先执行 A，再执行 B，收齐后把两个结果按 A、B 顺序交回。可是如果 B 读起来更快，谁能告诉程序这两次操作都只读，可以同时开始？如果以后又新增一种工具，谁来检查它需要哪些参数、找到对应的函数？

这类问题还会出现在不同的远程调用（RPC）服务、内置工具和通过模型上下文协议（MCP）接进来的外部工具上。下一章保留问模型、收齐结果、再判断能否继续的循环，把[逐项交给 bash 的位置](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop/code.py#L264-L269)换成交给工具登记表统一分发。登记表按工具名找到处理函数，这种对应关系叫 `dispatch map`。下一章会用两个具名的 `read_file` 请求重做同一道题，看看谁能并发、谁先完成、结果按什么顺序交回。原章预告还提到流式工具调用，固定版本的 [s02 主循环](/zh/s02/source/#L530)仍然按整份回复分发。

带着 A、B 这两个编号进入[下一章，工具分发](/zh/s02/)。我们沿用的是同一个问题，新例子会从自己的历史开始。

[本章完整源码](/s01/code.py) · [上游固定版本](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/s01_agent_loop) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)