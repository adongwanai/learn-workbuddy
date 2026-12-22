

## 助手说「收到」，这句话留下来了吗？

你和助手正在对照项目根目录与第一章目录里的两份 README。为方便以后核对，你又补了一句。

> 你说「以后对读笔记都要保留两份 README 的相对路径。」
>
> 助手答「收到，会保留两条相对路径。」

写下答复时，程序突然停了。重新打开会话，屏幕上两句话都在。你准备再给这段对话加一个标题「对读笔记约定」。**既然能读回两句话，就一定能把标题接在后面吗？**

[上一章](/zh/s08/)里，我们查过[每档模型的费用和次数](/zh/s08/#source/s08/A/1/0/279)。一次请求即使没得到回复，也可能已经计入费用。现在要核实对话里究竟留下了什么，还得看程序逐条保存的记录。

可以直接从这里开始。一次会话就是有自己编号的一段交互。程序把其中发生的一件事叫作**事件**，比如收到一条消息或生成一个标题。会话日志（Transcript）按顺序保存事件。把记录留在文件里，让程序结束以后还能读，叫作**持久化**。重新读这些事件，整理出下一次对话要用的消息，叫作**回放**。

本课用 A 到 F 六个案例追踪同一个会话编号 `sess_0001`。上面的对话是为本课准备的。网页展示的是规则推演。我们另在本机临时目录里用[固定版教学程序](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript)和日志副本核对过结果，没有接入真实模型，也没有让旧工具重做工作。

<a id="format"></a>

## 先在文件里认出一条消息

打开一份 `.jsonl` 文件，每一行都是一个 JSON 对象。对象用花括号包住一组字段，比如 `"role":"user"` 说明这条消息来自用户。这里没有文件头，也没有最外层的数组。每写完一条，程序就在后面放一个换行符，下一条从新的一行开始。

下面先省略格式版本、时间和编号，只显示消息类型、角色和内容。请沿着每一行找到最后那个右花括号。屏幕窄时，一行可能折成几段显示，文件里仍然只有两行。

```jsonl
{"type":"message","role":"user","content":"以后对读笔记都要保留两份 README 的相对路径。"}
{"type":"message","role":"assistant","content":"收到，会保留两条相对路径。"}
```

这里要分清两个记号。`}` 结束一个对象。文件里紧跟在它后面的换行符另占一个字节，记作 `LF`，Python 写作 `\n`。丢了这个字节，最后的对象仍可能完全合法。单看打印出来的两行，很容易看不出差别。

[原章举例](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.md#L103-L117)，按工作区把会话文件放在不同目录里。工作区就是这次处理的项目目录。例如 `~/.workbuddy/projects/myproject/` 下面分别放 `session_abc123.jsonl`、`session_def456.jsonl` 和 `session_ghi789.jsonl`，另一个项目的 `session_xyz000.jsonl` 单独放。本课只在临时目录里用 `sess_0001.jsonl`。

### 谁给记录编号？

[创建日志对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L161-L181)时，调用者指定文件路径，程序创建缺少的上级目录，取文件名去掉最后一个扩展名的部分作为会话编号。文件内容靠 `append` 一条条追加。追加时，程序复制调用者给的事件，再给它加五个字段。代码把这组公共字段叫作 `envelope`，下面按第二条消息来读。

| 字段 | 属于这一条消息的值 | 能回答什么 |
| --- | --- | --- |
| `schema_version` | `1` | 按哪一版格式写的 |
| `sequence` | `2` | 是这个会话的第几个事件 |
| `recorded_at` | 写入时的 UTC 时间，带 `+00:00` | 什么时候记下的 |
| `session_id` | `sess_0001` | 属于哪个会话 |
| `event_id` | `transcript:sess_0001:2` | 以后怎样精确指出这条记录 |

[这五个字段由程序填写](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L183-L212)。假如调用者自己塞进 `sequence`，哪怕数值碰巧正确，也会在读旧日志之前收到 `TranscriptValidationError`。普通输入经过深复制，原来的字典不会被加上新字段。

`event_id` 由固定前缀、会话编号和事件序号拼成。它不含路径、正文和内容摘要。同一会话重开时，仍可以按这个编号找到原记录。如果把文件改名再读，里面原有的会话编号反而可能对不上。两个项目若使用相同的文件名和序号，也得另凭项目范围区分。

<a id="complete"></a>

## A　两行都完整，试着追加一个标题

<a class="step-link" href="#walk-A" data-jump="A01">清除上次标记，读取文件 · 看第 1 步 ↗</a>

我们先准备一份正常日志，写入开头那两条消息。下面这段 Python 只说明调用顺序，`path` 代表临时目录里那份文件的路径。先猜最后两个数字。追加标题以后，日志里有几个事件，能回放出几条消息？

```python
log = JSONLTranscript(path)
before = log.replay_state()
log.append({"type": "ai-title", "title": "对读笔记约定"})
after = log.replay_state()
print(after.total_events, len(after.messages))
```

[读取函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L223-L275)先把上次的两个标记清掉。文件不存在就返回空列表。文件存在时，它取出字节，检查非空文件的末字节是不是 `LF`，再把字节解读成文字，分行解析。空白行跳过，不占序号。

接着逐条检查。每条都得是 JSON 对象。序号从 1 开始连续递增，会话编号要和文件名相符，事件编号也要和本次期望的编号相符。A 的两条都通过了。[回放时](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L298-L325)，每条 `message` 各产生一条对话消息。此时有两条事件、两条消息，下一个序号是 3。

### 再读一次，才落笔

1. 调用 [`append`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L183-L203) 后，程序检查保留字段，**重新读一遍文件**。上一次回放成功，不能说明此刻文件仍然完整。
2. 确认没有忽略的残缺片段，非空文件也以 `LF` 结束，才[分配序号并写入](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L204-L221)。标题得到编号 `transcript:sess_0001:3`。程序按键名排序，将对象转成 JSON 文字，保留中文，末尾补一个 `LF`，再编码成 UTF-8 字节。
3. 打开文件时，`O_WRONLY` 表示只写，`O_CREAT` 表示缺文件时创建，`O_APPEND` 让写入从文件当前末尾开始。新建时请求的权限是 `0o600`，供文件所有者读写。
4. 一次 `os.write` 返回实际写入的字节数。若少于预期，程序报 `OSError`。写够后，程序调用 `fsync` 请求把文件数据同步到存储设备，再返回。打开成功后，无论中间是否出错，`finally` 都会关闭文件描述符，也就是这次打开文件取得的编号。

本机在追加标题时观察到一次追加打开、一次同步。再次回放，输出 **`3 2`**。新标题已单独保存在状态里，消息列表仍只有一问一答。你刚看到第一种差别，文件里多一条事件，给模型的消息数可以不变。

<a id="unterminated"></a>

## B　只少最后一个字节，两句话还能读吗？

<a class="step-link" href="#walk-B" data-jump="B01">清除上次标记，读取文件 · 看第 1 步 ↗</a>

回到追加标题之前。另取同一份两行日志的副本，只去掉最后的 `LF`。第二条消息的右花括号还在。先猜两件事。助手的答复会不会回来？程序会不会打开文件写标题？

| 要观察的地方 | A | B |
| --- | --- | --- |
| [末字节检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L231-L234) | 看见 `LF` | 看不见 `LF` |
| 解析第二个对象 | 成功 | 成功 |
| `ignored_partial_tail`，是否忽略残缺尾部 | `False` | `False` |
| 回放消息数与下一个序号 | 2 条，下一号 3 | 2 条，下一号 3 |
| 打开文件准备追加的次数 | 1 | 0 |

最早的分歧就在第 233 行。B 的内部标记 `_missing_final_newline` 为真，表示非空文件没以 `LF` 结束。两条消息都能解析，程序没有忽略任何一条。直到再次请求追加，[第 199 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L193-L203)才用到这个标记，抛出 `TranscriptCorruptionError`。

假如忽略检查，把标题直接接上去，第二行就会出现 `}{`，两个对象挤到同一行。下次逐行解析时，这一整行就读不回来了。这也是为什么**下一号是 3，只说明已经读到了两条，不能拿它当成能继续写的保证**。

本机故意把「B 会打开一次文件准备追加」写成断言，断言失败了。实际追加打开次数是零，尝试前后的文件字节完全相同。这里数的是以追加方式打开，前面为检查而读文件的动作仍然发生了。

<a id="partial"></a>

## C　第二条刚写了个开头，能保住第一条吗？

<a class="step-link" href="#walk-C" data-jump="C01">清除上次标记，读取文件 · 看第 1 步 ↗</a>

继续从 B 改一处。这次第二条只写到 `{"content":` 就中断，后面没有换行。实际写入时按键名排序，所以 `content` 会出现在前面。我们选了能完整解读为文字的位置截断。

这一回末尾仍然没有 `LF`。和 B 相比，第一次不同的结果出现在[解析第二行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L235-L247)时。`json.loads` 读到冒号，找不到后面的值，抛出 `JSONDecodeError`。程序接住它，检查两个条件。

- 出错的是分行后的最后一行吗？
- 这行还没有换行符吗？

这里两个答案都是「是」。于是程序把 `ignored_partial_tail` 设为 `True`，停在这个片段之前。回放得到第一条用户消息，下一个序号是 2。屏幕上少了助手的答复，旧文件里的残片却原样保留。**忽略只发生在这一次读取中。**

再请求加标题，两个标记都为真。[程序先检查残尾](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L190-L203)，因此这次报告 `partial tail`，同样没有打开文件准备追加。即使先前从没回放过，直接请求追加也会重新读取并拒绝。

再看[程序怎样数行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L432-L437)。`count_lines()` 数的是有非空白内容的行，文件不存在时返回零。A、B、C 在加标题前都能数到两行。C 却只读出一条事件，可见数行不能检验内容。

<a id="corrupt"></a>

## D　给残片补个换行，会好一点吗？

<a class="step-link" href="#walk-D" data-jump="D01">清除上次标记，读取文件 · 看第 1 步 ↗</a>

只在 C 的残片后面多放一个 `LF`。那一行仍然是 `{"content":`，没有值，也没有右花括号。请先判断程序会不会像 C 那样交回第一条消息。

分歧有两处。第 233 行认出文件有结尾换行。[第 241 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L238-L247)判断这行已经结束，不能再把解析错误当成写到一半的尾部。程序报告第 2 行损坏，抛出 `TranscriptCorruptionError`。虽然它已经检查过第一行，**这次读取没有返回任何回放状态**。另行尝试追加时，重读文件也在这里失败。

| 起点都是同一问一答 | 第 2 行能解析为对象吗 | 文件以 LF 结束吗 | 回放给你什么 | 能否在原文件追加标题 |
| --- | --- | --- | --- | --- |
| A　完整两行 | 能 | 是 | 两条消息 | 能 |
| B　少一个换行 | 能 | 否 | 两条消息 | 不能 |
| C　只写了开头 | 不能 | 否 | 一条消息，报告残尾 | 不能 |
| D　残片后有换行 | 不能 | 是 | 读取失败 | 不能 |

这里可以回答开头的问题了。B 和 A 的画面完全可能一样。若要继续写，程序还得核对文件本身。原章建议保留有问题的文件，需要继续时另建日志。代码没有自动删掉残尾、补换行、复制历史或迁移会话。另建空日志会从 1 号开始。

### 哪些错误也不能跳过？

**先看能不能解读成文字。** [分行函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L88-L92)先对整份字节做 UTF-8 解码。若写到一个汉字的几个字节中间就停了，程序会先抛 `UnicodeDecodeError`，还没到判断残尾的地方。C 能读回第一条，有一个前提是全部字节还能解码。

**再看分隔符。** 读取时会把 `\r\n` 和单独的 `\r` 统一为 `\n`，然后只按 `\n` 分行。正文里出现的 Unicode 字符 `U+2028`、`U+2029`、`U+0085` 也可能让某些分行方法断开文字。这里保留它们，以免把一条记录误拆成两条。文件末尾若是单独的 `\r`，读取时虽能分行，原始末字节仍然不是 `LF`，所以下次追加会被拒绝。结尾只有一段未换行的空白也一样。

**还要看失败发生在哪一步。** 只有最后一行没有结束且解析 JSON 报错，才走 C 的分支。程序没办法从这种错误证明发生过崩溃。例如末尾是没有换行的 `abc`，程序也把它当成残尾。反过来，末尾是 `null`，它能解析为 JSON 值，却不符合「对象」要求，[程序会直接报错](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L248-L275)。中间坏行、跳号、会话编号不符或事件编号不符都会失败，后面有完整记录也救不了。

**旧版日志有个例外。** 如果对象缺少序号、会话编号或事件编号，读取函数会按已接收的事件数和文件名在内存中补值。已经写出的编号有冲突时，程序不会替它纠正。空行不占事件序号，错误里报出的行号却把空行也算在内。它不会为旧记录补写真实的记录时间。

<a id="part-diagram"></a>

## 原图有六行，能还原出几条消息？

![原章的 JSONL 图。左侧六种事件，右侧有追加方向、完整记录检查和回放说明，底部从稳定编号经显式选择得到记忆候选。](/s09/jsonl-transcript.svg)

先看左侧蓝色标题栏里的 `session-2026-01-15.jsonl`，旁边的 `append-only` 表示只在末尾追加。图里每个彩色格子代表一条记录。格内折成两行只是为了排版。图里的文件名和内容来自原例，与 A 的日志不同。

| 图里的位置和颜色 | 什么时候写下什么 | [回放时怎样处理](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L390-L430) |
| --- | --- | --- |
| L1 蓝色 `message` | 用户要求读文件。助手的答复也用这个类型 | 保留 `role` 和 `content`，得到用户或助手消息 |
| L2 黄色 `reasoning` | 原例用一条预设说明表示准备使用读取工具 | 统计次数，不直接转成消息 |
| L3 绿色 `function_call` | 助手请求 `read_file`，目标是 `/src/main.py` | 生成助手消息，里面的 `tool_use` 块记录编号、工具名和输入 |
| L4 绿色 `function_call_result` | 记录返回的程序片段 | 生成 `user` 角色的消息，里面的 `tool_result` 块带原调用编号和输出 |
| L5 红色 `file-history-snapshot` | 文件变动后记路径和哈希值（用来比对内容的短标记），图中用 `a1b2` 示意 | 收进文件快照列表，没有保存整个文件的副本 |
| L6 紫色 `ai-title` | 自动标题「读取 main.py 文件」 | 更新标题，不生成消息 |

按这六类事件补全必要字段后，L1、L3、L4 共生成三条消息。这里的 `user` 角色也可以装工具回执，不必然是用户亲手输入的文字。下方竖着的省略号表示文件还会增长。右下角小图例只列了五个简写，`snapshot` 指文件快照。别漏掉左侧的标题，[源码共定义六种](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L71-L82)。

### 原图里的片段能直接复制成测试文件吗？

要留意 L3 和 L4。图把输入写成 `input`，省去了两边的调用编号。[程序真正读取](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L404-L423)的是 `arguments` 和 `callId`。下面只列这两条的业务字段，公共字段由 `append` 补齐。

```jsonl
{"type":"function_call","name":"read_file","arguments":{"path":"/src/main.py"},"callId":"call_001"}
{"type":"function_call_result","callId":"call_001","output":{"content":"def main():\n  ..."}}
```

回放时，第一行的 `arguments` 才转为 `tool_use.input`。两行的 `callId` 分别转为 `id` 和 `tool_use_id`，说明哪一个结果属于哪一次调用。调用和回执各有自己的事件编号，不能用这两个不同的事件编号互相配对。回放只重建数据，不会重新读取文件。

假如直接照抄图里的调用片段，缺少必填字段，可能已经存下一行、也能认出它是 JSON 对象，却在[转换消息时失败](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L399-L430)。此处缺字段会由 `KeyError` 转成 `TranscriptCorruptionError`。普通消息缺 `role`、回执缺 `output` 也会这样。只检查末尾换行当然不够。

### 沿着原图右侧读下去

右上角蓝框列出四个特点。纯文本方便人读、能增量追加、可以从完整记录恢复、可用 `git diff` 对照变化。A 到 D 给「从完整记录恢复」补上了条件。蓝色虚线向下表示追加方向。红框里的弧线提醒你先核对行和序号，再逐条累积，得到 `ReplayState`。图中把逐条累积叫作 `fold`。

[英文原图](/s09/jsonl-transcript-en.svg)的底部也有两根横箭头。从稳定事件编号出发，先给摘要和理由，再得到带出处的记忆候选。请暂时不要把这两根横箭头接在红色回放框后面。下面的 E 专门检验这两条路线能不能分开走。

<a id="window"></a>

## E　回放最后一个事件，为什么消息列表是空的？

<a class="step-link" href="#walk-E" data-jump="E01">清除上次标记，读取文件 · 看第 1 步 ↗</a>

接上 A 追加完标题的那份日志。三条依次是用户的约定、助手的答复和自动标题。现在只取最近一个事件，猜猜模型会再看到哪句话。随后我们还要选出最早那条约定，试试回放范围会不会妨碍选择。

```python
state = log.replay_state(max_items=1)
print(state.total_events, state.next_sequence, state.messages, state.title)
```

结果是 `3 4 [] 对读笔记约定`。[第 301 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L298-L325)先截取最后一个**事件**，得到标题。后面才按类型转换，标题不会变成消息。程序没有继续往前凑一条消息。把上限改为 2，才会多看见助手那句「收到」。改为 3，可以看见完整的一问一答。

| 调用 | 返回什么 | 取多少 |
| --- | --- | --- |
| [`replay`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L277-L296) | 只有按原顺序重建的消息列表 | 只转换最近一段事件 |
| [`replay_state`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L298-L325) | 消息、标题、快照、事件总数、推理记录数、下一序号、残尾标记 | 消息受上限约束，标题取整份日志里最后一次记录的值，快照和推理记录数也看整份日志 |
| [`recover`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L371-L388) | 把回放状态整理成字典，另加消息数 | 内部按默认上限调用 `replay_state()`，自身不接收窗口参数 |

这里的**窗口**指本次只拿最近多少个事件来转消息。设为 0 或负数时，前两个方法都给空消息列表，已读的事件总数不变。[原章简写](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.md#L195-L208)只写了 `events[-max_items:]`。如果照搬这句，`-0` 仍是 0，切片反而会取全部。实际代码先判断是否大于零。

默认上限是 `SESSION_MAX_ITEMS = 1000`。一轮提问、推理、调用、回执和答复如果占五到十条事件，约能容纳一百到两百轮。一条很大的工具输出仍可能占去模型的大量输入空间。只限制事件个数，不能限制总字数。

[原章回放图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.md#L161-L193)把长文件末段的调用、回执、消息、推理和标题圈在一起。假如共有 1,001 条有效事件，默认会取第 2 到第 1,001 条来转消息。原文还给出从文件末端向前查找、用户向上滚动时再加载旧历史的设计，用 `CODEBUDDY_SESSION_MAX_ITEMS` 表达上限。教学程序实际先读完整份文件再切片。本机放入 1,001 条普通消息，默认得到 1,000 条，显式指定 1,001 就能取全。

还记得第一条约定吗？它已经不在 E 的回放窗口里。我们仍然可以明确指定它。

```python
candidate = log.select_memory_candidate(
    "transcript:sess_0001:1",
    summary="对读笔记保留两条相对路径",
    reason="方便复核引用",
)
```

[选择函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L327-L369)先把摘要和理由里的连续空白整理成单个空格，拒绝空白文本。它重新读完整份日志，按编号找到了第一条，检查类型和记录时间，返回一个 `TranscriptMemoryCandidate`。这是**待评估的记忆候选**。即使刚才一条消息也没回放出来，仍然可以取得它。

<a id="selection"></a>

## F　如果改选刚刚回放到的标题呢？

<a class="step-link" href="#walk-F" data-jump="F01">清除上次标记，读取文件 · 看第 1 步 ↗</a>

保留 E 的摘要、理由和窗口，只把编号末尾的 `1` 换成 `3`。标题在窗口里，状态中也确实显示了它。能不能直接选它呢？

[第 345 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L342-L355)能找到这条事件，到了第 352 行却不合格。程序抛出 `MemorySelectionError`。允许选择的只有 `message` 和 `file-history-snapshot`。推理记录、工具请求、工具回执、自动标题都不能直接成为候选。编号不存在、摘要或理由只有空白、没有可用的记录时间，也各有自己的拒绝位置。

老日志可以靠推算补齐编号，仍可能因为没有 `recorded_at` 而在[时间检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L356-L369)被拒。这里检查的是取出的时间转成文字后是否为空，不核验日期格式。选择函数也不负责证明摘要准确，调用方仍要核对原记录。选择成功只代表通过了这几个条件。

回到 E。可以分别查两个地方，看看下一章实际能拿到什么。

- [候选对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L125-L142)保留来源类型 `transcript`、来源编号、会话编号、序号、事件类型、原记录时间、给出的摘要和选择理由。程序没有把原事件的 `content` 复制进来。
- [`candidate.source_metadata()`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L143-L151)返回四项出处信息。`source_id` 仍是 `transcript:sess_0001:1`，`source_type` 是 `transcript`，`title` 是用编号生成的 `sess_0001 event 1`，`captured_at` 来自那条记录。这里的标题也和「对读笔记约定」不同。

[原章还举了一个数据库决策的例子](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.md#L278-L288)。以用户明确确认的决定为由，选 `transcript:session_abc123:17`，摘要写项目使用 SQLite WAL。要运行它，日志中得真有对应事件。后面的默认演示只写十条，不会自动产生第十七条。

### 两条路线从哪里分开？

[原章代码关系图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.md#L12-L25)先把事件加上格式和序号，写入日志并同步。从这里开始分成两支。

```text
日志 ── 按序检查，逐条累积 ──→ 回放状态 ──→ 接手这段会话的程序
日志 ── 指明编号、摘要和理由 → 记忆候选 ──→ 后续各类记忆的保留规则
```

原图从日志指向回放的虚线强调，重建状态时保留原记录。重建出来的结果可以丢掉再算。换一代程序时，模型客户端、锁、端口和中止标记仍要重新准备。从候选指向后续章节的虚线提醒你，候选能否长期保留，还得分别看 s10 工作区、s11 用户、s12 远程记忆的规则。本章没有把任何候选写入长期记忆。

上一章的选择器面对给好的一批候选，返回其中的编号。本章从日志里**已经指明的一条事件**生成候选。这两件事的输入和输出方向不同。没有程序在回放时自动把整段历史交给上章的模型筛选。

<a id="storage"></a>

## 有了数据库，为什么还要一份日志？

假设手边有两个问题。「最后一次工具调用给了什么结果？」要看事件正文。「哪些会话还在运行？」更适合按状态查一张表。原章用这两个需求解释 JSONL 和 SQLite 的分工。SQLite 是一种把数据组织成表、用 SQL 语句查询的数据库。

| 想做的事 | 逐个会话的 JSONL 文件 | 原章设想的 `workbuddy.db` |
| --- | --- | --- |
| 存什么 | 消息、推理记录、工具请求和回执、快照、自动标题 | `sessions` 管编号、标题、工作目录和状态，`usage_stats` 管词元和费用，`automations` 管时间、重复规则和提示 |
| 怎么写和查 | 末尾追加，读时按序扫描 | 可以增删改查（CRUD），适合按字段查找 |
| 怎么恢复 | 从日志重新计算会话状态 | 还要考虑数据库自己的备份与恢复 |
| 多人同时操作时要想什么 | 不同会话写不同文件，同一文件要协调写入者 | 需要考虑连接、锁和事务之间的影响 |
| 格式变化怎么办 | 读者根据版本和字段理解每一行 | 表结构变化时可能需要迁移已有数据 |

助手自动生成的标题可以从日志还原。用户后来手改了名称，若没在日志里记录这一动作，单靠回放就得不到它。这正是[原章分工图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.md#L292-L326)要说明的取舍。能重建的内容尽量不再维护第二份，另存无法从对话推导的设置和索引。这部分为 s21 的数据库设计铺路，s09 没有启动数据库。

也可以用 `INSERT` 把消息逐行写进数据库，按会话编号查询。原章给出的 `SELECT * FROM messages WHERE session_id = ?` 就是把问号换成指定编号，取出这个会话的所有消息。选哪种方式，先问几个实际问题。

1. **中断在哪里？** 数据库要看哪些事务已经提交。日志也要检查写入和同步有没有成功。程序只发出一次写入请求，不能保证突然断电时一整行要么全在，要么全不在。哪怕报了短写错误，也可能已经留下部分字节。
2. **按什么粒度保存？** 想边生成边保存时，可以把各个片段组织成事件追加。若把整段答复放在一行反复更新，处理方式就不同。数据库也能做按事件追加的设计。原章举了 `fs.writeFileSync` 同步写入和流式写入的例子，预计逐条保存最多丢失一条。教学版每次追加一个完整事件。我们用模拟短写检查了残尾，没用真实断电验证丢失上限。
3. **怎样查看、导出和定位？** 原章用 `cat`、`jq`、`grep` 和 `cp` 说明文本可以查看、筛选和复制。实际写出的冒号后面带空格，照着完全紧凑的 `"type":"function_call"` 查字面文本可能漏掉记录。按 JSON 字段查更可靠。复制为其他文件名时，还要考虑重新打开时的会话编号检查。
4. **怎样查最近一段？** 文本可以从尾部读最近若干行，类似 `tail -n 1000`。数据库可以用 `ORDER BY timestamp DESC LIMIT 1000` 按时间倒序取最近一千条，再恢复顺序。取到物理行还要验证内容。当前代码追加前也会通读日志，不能从「只追加」推断每次都只读最后几行。
5. **谁来分配下一号？** 原文假定一个会话由一个写入者管理。`O_APPEND` 省去了先移动到文件末尾的动作，两个写入者仍可能读到同一个旧序号，算出相同的新序号。本程序没有在检查、编号、写入之间提供互斥保证。
6. **旧数据还认得吗？** 原章示意可用新版本扩充字段，如流式编号、唯一标识 `uuid`、时间戳或模型资料。数据库可能要用 `ALTER TABLE` 改表。当前程序写版本 1，读时没有逐版校验。遇到不认识的事件类型仍会计入总数、保留原行，只在转换消息时跳过。

<a id="practice"></a>

## 用原程序核对一遍

如果有上游固定版仓库，可以从仓库根目录分别运行下面两条命令。普通演示和交互模式都用临时目录，不需要模型服务。只有一个 `code.py` 时会缺少仓库里的公共模块。仅跟着下面的记录读，也能核对每一步。

```sh
python3 s09_jsonl_transcript/code.py
python3 s09_jsonl_transcript/code.py --interactive
```

[公共入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L49-L56)另有 `--demo`，加上后只打印本章关系和资料提示就退出。要看真实的文件追加和回放，使用上面不带该参数的第一条命令。

### 为什么同一章里会出现六行、七行、十行？

原图给每种事件各画一条，所以是六行。[说明文的字符图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.md#L65-L97)在快照和标题间多放了一条助手答复，画成七行。图上从会话中的消息向下画到日志，表示边工作边记录。它的下半段再从文件回到消息列表。实际演示先把每个事件追加到文件，再把需要给模型的内容放进内存列表。

[默认脚本](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L442-L487)模拟修复 `main.py` 中的登录判断。按下表遮住最右一列，自己数数能转成多少条消息。

| 序号 | 预先写好的事件 | 产生的消息条数 |
| --- | --- | --- |
| 1、2 | 用户求助，随后有一条准备读文件的说明 | 1 |
| 3、4 | 读取请求和结果，调用编号 `call_001` | 2 |
| 5 | 记录把赋值号改为比较符号的判断 | 0 |
| 6、7 | 写入请求和回执，调用编号 `call_002` | 2 |
| 8 | 文件路径与示例代码内容算出的 MD5 摘要 | 0 |
| 9、10 | 助手答复和自动标题 | 1 |

[第一幕](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L518-L549)中，`MockLLM` 每次取出一条事件，取完返回 `None`。日志路径在临时目录的 `myproject/session_abc123.jsonl`。终端用不同颜色和缩短的预览显示消息、工具参数或摘要，`jsonl line` 从 1 增加到 10。文件里的原始记录保留了更多内容。脚本没有实际读写 `main.py`。举个可核对的细节，预设回执写「89 bytes」，本机把脚本里的修改后字符串编码成 UTF-8 只有 79 字节。回执文字本身不能证明写入成功。

[第二幕](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L551-L559)把内存中的消息列表换成空列表，文件仍在。屏幕上说进程被终止，实际没有结束进程。[第三幕](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L561-L602)用新的日志对象打开同一文件，重建出 6 条消息、2 条推理记录的计数、1 个快照和标题「修复 main.py 登录 bug」。总事件数是 10，下一号为 11。最后打印原始行、路径和大小。本机将恢复的消息逐项与原脚本转换结果比较，内容和顺序一致。这里没有模拟整机掉电。

### 用自己的输入复现 A

第二条命令会创建另一份临时日志。依次输入下面几行，不要在中间插空行。

```text
raw
user 以后对读笔记都要保留两份 README 的相对路径。
assistant 收到，会保留两条相对路径。
title 对读笔记约定
replay
recover
raw
q
```

第一次 `raw` 显示空。`replay` 显示两条消息，`recover` 还显示标题和计数。第二次 `raw` 可以找到三个事件编号。这里的文件名固定为 `session_interactive.jsonl`，所以前缀与 A 的例子不同。每次重新启动交互模式都会另建临时目录。

[交互入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/code.py#L605-L660)还接受 `reason`、`tool` 和 `result`，分别写预设说明、工具请求和结果，不会执行工具。请求使用空参数，编号按非空白行数加一生成。结果沿用最近的调用编号。没有先输入请求时，会使用初值 `call_interactive`，可见这里没做完整的配对检查。没有单独输入快照或改回放上限的命令。未知命令显示用法，空行、`q`、`quit`、`exit`、输入结束或键盘中断都会退出。

### 哪些失败实际试过？

本机在隔离目录中运行了七个上游测试文件里与本章有关的 52 项，全部通过。两份跨章文件中另有 39 项属于其他模块，没有计入本章。分开核对了以下现象。

- [追加、重开与候选](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_jsonl_transcript.py#L28-L236)核对输入不变、保留字段、序号、状态重建、残尾与来源。删去测试副本或换成正常文件后，下一次读取会重新计算两个标记。
- [缺末尾换行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s09_unterminated_complete_line.py#L50-L188)与[不同截断位置](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s09_unterminated_line_adversarial.py#L36-L234)覆盖少写最后一字节、截在 JSON 中间、截在汉字中间、末尾空白、单独回车和前面已有坏行。拒绝时核对写入前后的原始字节。
- [分隔字符](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_jsonl_unicode_line_separators.py#L103-L114)和[混合换行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_jsonl_unicode_line_separators_adversarial.py#L38-L74)覆盖实际字符与字面转义、空文件、不同分行方式。带特殊字符的正常记录后面若有残尾，仍旧拒绝追加。
- [零长度窗口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s09_replay_max_items_zero.py#L49-L114)和[消息缺字段](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s09_incomplete_message_keyerror.py#L62-L111)核对了两种不同结果。窗口小，可能只看见空列表。选进窗口的消息缺字段，却会在转换时失败。

还有一处要分清。读取时会检查全文件的格式和编号，转消息时只检查进入窗口的那部分。本机把一条缺 `role` 的消息放在标题前面。只回放最后一个标题能得到空列表，扩大窗口才会出现错误。单独按编号选这条消息时，程序也没有替你验证它能否转成对话消息。

<a id="challenge"></a>

## 独立挑战　只剩工具结果时，调用还在吗？

另开一份测试记录，按顺序放四个事件。第 1 条是开头那条用户消息，第 2、3 条是原图一节补全过的 `call_001` 请求和回执，第 4 条是标题。把回放上限依次设成 1、2、3。先写出三份消息列表各自的长度和角色。哪一次可能只看见工具结果，看不见请求？

再换一个条件。保留四条记录，把第 3 条的 `callId` 改成另一个值，事件序号和事件编号不变。只验证事件编号连续，能查出调用配错了吗？请给出一个能揭示这个问题的检查。

<details>
<summary>完成判断后，再核对转换顺序和两个编号</summary>

上限 1 只取标题，消息数为 0。上限 2 取回执和标题，得到一条 `user` 消息，内容是 `tool_result`。上限 3 才有两条消息，依次为携带 `tool_use` 的 `assistant` 和携带 `tool_result` 的 `user`。三种结果都从同一份文件得到，旧请求并没有消失。

事件编号检查只问某条记录在会话中排第几。若要保证工具回执配对，可以先收集请求编号，再检查每个回执能否找到对应请求。先看全日志，再检查窗口内是否成对，才能分清「请求在窗口外」和「请求编号真的不对」。这是给下一层加的检查，当前转换函数不会自动补齐请求。

</details>

### 沿着原章的三道练习再走一步

1. **只恢复最后一轮。** 设计一个从尾部往前找起点的办法。遇到 `type=message` 且 `role=user` 的原始事件才停止，随后按正序转换。用上面的回执反驳「遇到回放后的 `user` 就停」。没有找到起点时，先约定返回什么，再写测试。
2. **区分两种损坏。** 用相同副本重做 C 和 D，只改最后的换行。除返回值外，要求检查残尾标记、异常位置、是否打开过追加文件、文件字节是否不变。再在坏行后面加一条完整记录，检查程序会不会跳过中间错误。
3. **超过一万行后分文件。** 原章建议把后续事件放到 `session_abc123_2.jsonl`，在 SQLite 中登记分片。先想第 10,001 条该用哪个会话编号。按当前代码直接换文件名，会话编号会变，新文件的序号也从 1 起。要保持旧引用稳定，可以把逻辑会话编号和文件路径分开，登记各片的首尾序号。再用跨两片的回放和切换中断验证。原程序还没有实现分片。

<a id="next"></a>

## 明天新开会话，还记得这条约定吗？

同一份日志能回答昨天说过什么。明天在这个项目新开会话，你想让助手沿用「对读笔记保留两条相对路径」。换到另一个项目，也要照做吗？E 只拿到带来源的候选，还没有决定它属于哪个工作区，也没决定保留多久。

s10 将把项目里的事实写入[按工作区和日期组织的日志](/zh/s10/#source/s10/A/1/0/945)，再[按规则挑出值得沿用的内容](/zh/s10/#source/s10/A/1/0/1962)。原章结尾提到的 [30 天](/zh/s10/#source/s10/A/1/0/83)，下一章的[默认设置](/zh/s10/#source/s10/A/1/0/246)把它用于筛选前的最低时间要求。不能据此推断 s09 的原始对话在第 30 天会被删除。

[本章完整源码](/s09/code.py) · [上游中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.md) · [上游英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s09_jsonl_transcript/README.en.md) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)

[进入 s10，让同一个项目记住约定 →](/zh/s10/)