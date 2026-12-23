<a id="part-04b64e95144e41cf"></a>

## 摘要没写成，更新文档的任务还在吗

你让桌面助手更新部署文档，先确认工作区用什么方式保存数据。它读了文件，改了几行，又读了一遍。你们还得验证迁移能否回滚。对话越积越长，助手试图把前面的讨论写成一小段，偏偏这次生成摘要失败了。

假设压缩程序最后估出两种长度，**119,999** 和 **120,000**。只差一个单位。先猜一猜，哪一次还能把消息交给下一步？如果交不出去，最初的文件、已确认的数据库方案、没做完的回滚测试，会跟着消失吗？

先别急着数。想一想，当你说“消息还在”，你准备到哪里找它？

### 从中间加入，先认清三份材料

助手每次向模型提问，都要准备一份输入，叫 **Prompt**。组织输入、调用工具、保存记录、决定能不能发出请求的那一层程序，原章叫 **Harness**。我们跟着它看一次请求。

- s02 里，模型提出读文件，程序把执行结果写回对话。即使只提了一个问题，读、改、再读也会留下多条消息。模型服务方叫 **provider**。你通过它提供的接口，也就是 API，提交这轮输入。
- s07 的会话编号回答“接着哪次工作”。s09 的 **Transcript** 是按顺序留下的事件记录，可以据此重建对话。s13 将大段工具输出另存成文件，叫 **Artifact**，在上下文里留下指向它的标识。文件放到外面以后，许多轮短消息相加仍会挤满窗口。
- s10–s12 里的 **Memory** 负责管理要长期保留的信息。例如数据库方案已经确认，回滚测试仍待执行。每次请求只需要其中经过选择的一部分。s14 用一个单独的对象带着这些事实、待办和选择依据。
- 准备下一次请求时，程序从历史整理出一个叫 `messages` 的列表。列表中每一项都有说话者 `role` 和内容 `content`。本章只压缩列表的**深拷贝**，也就是连里面的列表和字典一起复制出来的工作副本。

这就有了三处不同的核对位置。要还原原话，找记录和原文件。要知道任务是否结案，找持久状态。要知道模型这次可能读到什么，找工作副本和独立拼入的系统提示。直接读[第 1582 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1582-L1582)还会发现，示例循环把局部变量 `messages` 改指向返回的列表。如果调用方没有保存原件，压缩函数本身不会替你建一份档案。

上一章解决单次大输出怎样外置，这一章解决**一次请求如何容纳多次操作留下的消息**。[第 63–79 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L63-L79)列出继承的指针和记忆，以及新增的长度检测、分层压缩、工具配对、硬限制、持久状态、已选检索证据和来源核验。它们属于独立的教学实现。我们能核对这份代码的行为，不能据此推断商业产品内部使用什么模型、百分比、运行参数或角色名称。

<a id="part-70b4d0cb1e6187e7"></a>

## 先把下一次请求拆开看

![上游中文原图。左侧按序压缩消息副本，右侧携带持久记录，核验来源并独立渲染。两侧只在准备下一次模型请求时汇合。](/s14/context-compact.svg)

[展开中文整图](/s14/context-compact.svg) · [查看英文整图](/s14/context-compact-en.svg) · [本章完整源码](/s14/code.py) · [固定版本中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/README.md) · [英文对读](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/README.en.md)

从图顶端红色的条件开始。蓝箭头往下指，表示消息副本接下来**可能**走哪一层。先剪短单个大结果，再去掉重复的读文件交互，接着舍去中间一段历史，最后才尝试给旧消息写摘要。每过一层，都有机会提前结束。图里没有画出的另一条出口是四层过后仍然过大，程序抛错，左侧不再向下交付消息。

右侧绿色框内的三组信息分别是事实、待办、已选记忆的来源和排名。灰线只用来分组。绿箭头表示由控制记录和文件的程序查证来源，把核验状态和持久信息整理成系统提示。图底的黑框表示下一次请求。左边送 `messages`，右边补充 `system`，工具说明 `tools` 另传。**右边的记录从头到尾都不交给四层压缩器改写。**

原章另有一张代码架构图，其中同一个字母 X 同时标了“消息过大”和“来源核验五种结果”。读图时请拆开。消息过大结束本轮交付。证据文件丢失则可以把“本轮无法核验”写进系统提示。右侧是原章给出的完整接法，稍后会对照示例循环，看它实际接到了哪一步。

要决定左边走多远，先得给消息量一个数。

<a id="part-3a53224b401da4c7"></a>

## 加四个字符，为什么会多走四层

模型一次能接收的输入有长度限制。原章举了 128K、200K 的窗口作例子。模型处理文本时会把它分成称为 token 的单位，同一段文字换一个分词器，数量可能就变了。读入一个五千行文件，再跑几条输出很长的命令，几轮就可能多出数万个单位。等到服务方因超限拒绝请求，当前这一轮已经发不出去了。

这里预先设置两道判断。**以下数字都是本章对消息的粗略估算，不能用来报价，或推断某个模型的完整窗口。** 系统提示、工具定义和来自持久状态的内容都不在这个数字里。先读[第 140–144 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L140-L144)的常量，再看[第 1005–1025 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1005-L1025)怎样算。

```python
TOKEN_THRESHOLD = 80_000
HARD_LIMIT = 120_000
MAX_TOOL_RESULT_TOKENS = 5_000
KEEP_RECENT_TURNS = 6
MAX_RENDERED_DONE_ITEMS = 3
```

纯文本消息按下面两步累加。第一个加法只处理一段内容。第二个加法在每条消息结束时执行，给角色等固定信息留出四个单位。

```python
total += len(content) // 4
# 每处理完一条消息
total += 4
```

`//` 表示整除后向下取整。三字的“读完了”在内容这项贡献 0，加上固定开销就是 4。两条各三字的消息算出 8，拼成一条六字消息则是 5。不能先把全部字符数相加再除。

工具交互还会把内容写成一组 **block**，即一条消息中的多个内容块。字典形式的块先用 `json.dumps(block, default=str, ensure_ascii=False)` 转成文本，连字段名和引号一起计数，中文保留原字。模型开发包里的对象若有 `model_dump()`，先取出字段再按同样方式计算。其他块转成字符串。每个块分别整除，整条消息只加一次 4。原章中英文的计数短例省掉了这项固定开销，也简化了序列化。做边界题请用完整函数。

### 造一个能用纸笔复算的输入

把更新文档的对话缩成五条纯文本。为了精确调整大小，第一条 M0 用一串 x 代替长材料。后面四条 M1 到 M4 分别是单字“1”“2”“3”“4”。角色从用户开始，和助手交替。每条的开销都是 4，后四条的内容各贡献 0。要得到 N 个单位，M0 就放 `4 × (N − 20)` 个 x。

| 案例 | M0 字符数 | 内容贡献 | 五条固定开销 | 合计 |
| --- | ---: | ---: | ---: | ---: |
| A | 319,916 | 79,979 | 20 | 79,999 |
| B | 319,920 | 79,980 | 20 | 80,000 |

只把 A 的 M0 再补四个 x。先猜这时哪一行代码会第一次选择另一条路。[第 1419–1425 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1419-L1425)依次做四件事。

```python
working = copy.deepcopy(messages)
validate_tool_protocol(working)
tokens_before = estimate_tokens(working)
tokens = tokens_before
applied_layers: list[str] = []

if tokens < TOKEN_THRESHOLD:
```

复制以后，程序先核对工具调用和结果能否对应，再估算长度，最后才比较。[第 1425 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1425-L1425)用的是严格小于。A 直接返回一份等值副本，B 恰好碰线，进入第一层。原文件开头[第 30 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L30-L30)用大于号简画触发条件，照那个符号写会漏掉 B。两次都执行了复制和校验。若你预计 A 直接交回原对象，就漏看了[第 1419 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1419-L1419)。

B 没有任何工具输出，为什么也要进第一层？因为外层只看总量。第一层自己再找有没有大结果可截。要看它真正在做什么，先把读文件的记录加回来。

<a id="part-e684b48d55ad174f"></a>

## 先给每一次读文件找回它的结果

助手第一次请求读 `src/app.py`，这条消息的角色是 `assistant`。程序执行后，把对应的结果放进一条 `user` 消息。这里的 `user` 也承担向模型交回工具结果的职责。下面是从原测试摘出的两块，省去无关字段。

```json
[
  {"type":"tool_use","id":"read-old","name":"read_file","input":{"path":"src/app.py"}},
  {"type":"tool_result","tool_use_id":"read-old","content":"old file body","_read_path":"src/app.py"}
]
```

这两块在实际输入中分属先后两条消息。第一块提出请求，第二块报告结果。两次都读同一路径，怎样知道答的是哪一次？看 `tool_use.id` 和 `tool_result.tool_use_id`。新的一次叫 `read-new`，就不会把旧结果接到新请求上。

翻到[第 1040–1056 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1040-L1056)，`_block_field` 既能读字典的键，也能读对象的属性。接下来的 `_tool_block_id` 按块的类型取出对应字段。[第 1067–1110 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1067-L1110)的两张表 `uses` 和 `results` 各记一件事，每个 ID 出现在哪条消息里。

1. 逐条扫描列表内容中的每一块。ID 必须是含有非空白字符的字符串。请求属于助手，结果属于用户。任一侧同一 ID 出现两次都报错。
2. 从请求中找没有结果的 ID，再反向查没有请求的结果。两边都查，才能发现凭空多出来的回答。
3. 两张表都有同一 ID 还不够。结果的消息下标必须严格晚于请求。通过后得到一张对应表，每行存请求和结果的两个下标。下标从 0 开始数。

试着把上面的请求删掉，只留下结果。即使整份输入很小，案例 I 也在[第 1096–1100 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1096-L1100)抛出 `ToolProtocolError`。本机替换了估算函数，让它一旦进入就报告错误，结果没有进入。原章测试还分别给出缺结果、重复结果、倒序、像开发包对象一样存字段的请求。前三种拒绝，最后一种只要配对正确就能通过。

现在可以说清楚“成对删除”了。一次交互里的两个块要么都留下，要么都离开。一次回复可以同时提出多个工具请求，下面还会遇到同一条消息里有文字和多个结果的情况。只看第一个块，或删掉一整条混合消息，都会误伤别的内容。[第 1113–1134 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1113-L1134)的 `_without_tool_interactions` 用待删 ID 集合过滤每一块，给仍有内容的消息换上剩余块，空了的消息才拿掉。这里检查了 ID 和先后关系，服务方还可能要求角色相邻、结果成批返回等额外规则。

<a id="part-fba7d45821f2bbe1"></a>

## 第一层先看一条输出，第二层再看同一文件读了几次

### L1 留下开头，还要告诉读者原来有多长

一次长输出占了大半个窗口，先缩短它的内容，整条消息和调用编号都能留着。这是第一层成本低的原因。它不需要调用模型，代价是你可能读不到末尾那条真正的报错。

[第 1149–1176 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1149-L1176)先校验配对，只处理 `user` 消息列表里的字典型 `tool_result`。[第 1162–1167 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1162-L1167)选中需要截断的内容。

```python
result = str(block.get("content", ""))
tokens = len(result) // 4
if tokens > MAX_TOOL_RESULT_TOKENS:
    max_chars = MAX_TOOL_RESULT_TOKENS * 4
    original_len = len(result)
    truncated = result[:max_chars]
```

这里算的是**一块结果正文**。20,003 个字符整除后仍是 5,000，等于上限，原样留下。改到 20,004 就是 5,001，保留前 20,000 字符，再附上原始和保留长度。[第 1168 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1168-L1168)直接改了块里的内容，所以单独调用这层时要自己保护输入。总入口早已做好了副本。[第 1175 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1175-L1175)再查一次配对。

注意[第 1173 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1173-L1173)，`saved += tokens - MAX_TOOL_RESULT_TOKENS`。案例 K 的后一次报告节省 1，但新增长度说明也占地方。把说明和字段一起重新估算，整份消息反而**多了 10**。所以[第 1438–1447 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1438-L1447)拿到 `saved` 还要调用 `estimate_tokens(working)`。前者决定层名要不要记进结果，后者决定还要不要做下一层。

如果你直接让本章自带的 `read_file` 读三万字符，为什么看不到第二次截断？[第 1522–1533 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1522-L1533)的 `run_read` 先检查文件在工作目录内，读到 20,000 字符以内就原样交回，再长只保留 19,900 个字符，加一条说明，总共仍在 20,000 以内。因此 K 特意构造了较长的结果块。原测试还用不同长度、中文等字符检查截断说明是否保留。两种入口应分开看。

### L2 先用路径找旧版本，再用编号删掉整次交互

现在输出都不太长了。助手改了几行，再读 `src/app.py` 确认修改。两次都占地方，当前工作只需要最新的一份。[第 1192–1208 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1192-L1208)从头向后扫描结果，反复给同一路径赋值。

```python
if path and isinstance(tool_id, str):
    latest_reads[path] = tool_id
```

第一次得到 `{"src/app.py": "read-old"}`，下一次覆盖为 `{"src/app.py": "read-new"}`。路径来自[第 1618–1619 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1618-L1619)加上的 `_read_path`。它只是读取时的附加说明。没有路径就不能靠这条规则去重。这里比较路径字符串，不比较文件内容，也不判定后一份输出是否更有用。

第二遍，[第 1210–1228 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1210-L1228)找出路径相同而 ID 不再是最新的结果。把 `read-old` 加入待删集合，交给刚才的过滤函数。删后重验配对，按前后两次估值的差报告节省量。读原测试[第 354–400 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_context_compaction.py#L354-L400)时，可以把手指放在 `shell-1` 上。

| 位置 | 原测试中的内容 | L2 后 |
| --- | --- | --- |
| 助手同条消息 | 读旧版 read-old、查工作区 shell-1 | shell-1 |
| 用户同条消息 | 旧正文、工作区结果 clean | clean |
| 后来两条消息 | read-new、对应的新正文 | 原样保留 |

同一条消息里，另一次工具请求及其回答仍然配得上。这里演示并列的调用身份，没有运行命令，也没有测两个工具谁先完成。L2 省下的是重复交互占的空间。想查修改前后的差异时，仍要回到原记录。

前面两层都不需要生成新文字。要是每条都短，读的又都是不同文件，总量照样可能很大。下一层开始舍弃整段历史。

<a id="part-36dab31eaaef22eb"></a>

## 第三层可以拆掉一对，第四层为什么要往前挪

### L3 按消息位置选，再修补跨界的交互

翻到[第 1247–1267 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1247-L1267)。常量名里有 `TURNS`，实际取的单位是**消息条数**。七条以内先返回。八条消息的编号是 0 到 7，首条保留，末六条是 2 到 7，只有 1 被舍去。代码没有搜索“第一条用户请求”，直接取下标 0。原图的“首个请求”假定对话从用户问题开始。

```python
selected_indices = {0, *range(len(messages) - KEEP_RECENT_TURNS, len(messages))}
crossing_ids = {
    tool_id
    for tool_id, interaction in interactions.items()
    if ((interaction.tool_use_message in selected_indices)
        != (interaction.tool_result_message in selected_indices))
}
```

星号把这一段下标逐个放进集合。再把两个括号分别读成是非题。请求在保留区吗？结果在保留区吗？两个答案不同，就是有一端越过了边界。先选消息，再从保留的消息里拿掉剩下的那一端。两端都在就都留，两端都不在就已经一起走了。

原测试[第 434–474 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_context_compaction.py#L434-L474)为了看清边界，暂时把最近条数改为 2。六条消息只选 0、4、5。编号 3 的 `cut-call` 请求将被舍去，4 却先有一句“保留这条近期笔记”，随后才是结果。最后，4 的文字留下，结果块离开，5 的最近答复也还在。只看 4 的第一块会漏掉那个结果。单纯删除 4 又会删掉笔记。

这里没有给“关键”打分。旧消息里的一条重要决定也可能被修掉。若只是把待办写在对话中，后面能不能想起来就取决于它当时放在哪儿。

### L4 给旧消息写摘要，先留完整的近期交互

L3 还不够时，第四层才考虑再花一次模型调用。它要用一段短文字概括之前讨论的问题、执行过的操作、得到的结论和当前进度，让助手能继续接话。保留最近的原话尤其重要。如果一条工具结果刚回来，下一步可能就要引用它。

[第 1306–1332 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1306-L1332)先验配对。总共只有四条或更少时，全部属于近期，根本不调摘要器。更多时先试 `recent_start = len(messages) - 4`。凡是满足下面条件的调用，近期窗口都需要向前挪。

```python
interaction.tool_use_message < recent_start <= interaction.tool_result_message
```

原测试[第 477–497 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_context_compaction.py#L477-L497)共有七条，初始切点是 3。编号 2 是读取 `README.md` 的 `boundary-call`，3 是结果。若在 3 切开，摘要器会吃掉请求，只给模型留下孤零零的结果。这里把切点改到 2，旧区只剩 0、1，近期原样保留 2 到 6，共五条。摘要器输入中找不到 `boundary-call`，返回的列表里请求和结果都在。

[第 1316–1328 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1316-L1328)用循环寻找跨界请求中最早的一个，因为新切点可能又切开另一对。切点一直向前，直到没有新跨界。若退到 0，旧区已经空了，直接返回。现在回头对比，L3 能放弃跨界的一整次交互，L4 选择扩大近期窗口。两种做法都维护了同一条配对规则。

### 摘要器究竟收到什么

[第 1334–1369 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1334-L1369)把旧区按角色整理成文本。普通文字直接取内容。列表中，文字块取文字，调用块写工具名和 ID，结果块写对应 ID 和结果开头至多 200 字符。字典和带属性的对象分别处理。把同一条消息的各块用空格连起来，再只取这条内容开头的 500 字符，前面加上角色。最后用换行分隔消息。原章短例把旧消息整体转为 JSON，完整实现里还要经过这一步筛选。

原适配器在[第 1274–1288 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1274-L1288)把上述文字作为用户输入，请模型简洁地写出四项进展，设置输出上限 2,000，取第一块的文字。本章实验全用**人工摘要器**，即一个由我们指定返回值或主动抛错的本地函数。它让两次试验只差一个条件。没有调用在线模型，也没有验证摘要质量。

[第 1371–1380 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1371-L1380)有两个出口。

```python
try:
    summary = (summarizer or _model_summary)("\n".join(convo_text))
except Exception:
    return messages, 0

summary = str(summary).strip()
if not summary:
    return messages, 0
```

调用抛出异常，或转成字符串并去掉首尾空白后为空，都交回**进入 L4 时的列表**，报告节省 0。若写进一句“摘要失败”替换旧区，恰恰会丢掉仅剩的那份上下文。这里的原样返回只覆盖这一层。前三层已经舍去的内容不会自动回来。

有字也要再验。[第 1382–1393 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1382-L1393)把摘要包装为一条 `user` 消息，加一条助手确认，再接上近期消息。重新校验工具配对，重新计数。若新估值大于或等于旧估值，舍去这份候选。案例 J 特意让两者相等，五条输入仍保持原样。函数判断了长度，没有判断文字说的事实是否真实。

<a id="part-3c8856de13ba5980"></a>

## 回到那四个字符，把整条路线走完

现在再算案例 B。M0 很长，另外四条是近期消息。前三层都进过，没有工具可截、没有读取可删、条数也没超过七。L4 只把 `user: ` 和前 500 个 x 交给人工摘要器。让它回一个字“短”。新列表的开头两条变成下面这样。

```text
user       [之前的对话摘要]（换行）短
assistant  好的, 我已了解之前的对话内容。请继续。
```

第一条实际包含一个换行符，共 11 个字符，第二条 20 个。再加原有的末四条，列表反而从五条变成六条。总估值却是 `11 // 4 + 20 // 4 + 6 × 4 = 31`。**条数多了一条，估算长度小了 79,969。**

### 有两道门，第一道决定何时开始，第二道决定能否交付

读[第 1438–1471 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1438-L1471)时，找三组重复的动作。每层处理工作副本，随后重估。只要报告的 `saved > 0`，就把层名加进 `applied_layers`。此时若估值已低于 80,000，马上返回。案例 L、M、N 分别在第一、第二、第三层停下，最终估值依次为 79,857、79,971、79,996。后面的层没有运行。

第四层之后看[第 1474–1498 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1474-L1498)。这里不再要求低于 80,000。[第 1484 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1484-L1484)只问 `tokens >= HARD_LIMIT` 是否为真。下表按本机实测结果填写，所有数字仍是消息估值。用纸盖住最后一列，先预测再核对。

| 案例 | 起点 | 人工摘要器 | 进入次数 | 最终给调用者的结果 |
| --- | ---: | --- | ---: | --- |
| A | 79,999 | 预设短文 | 0 | 等值副本，79,999 |
| B | 80,000 | 短 | 1 | 六条，31 |
| C | 80,000 | 空白 | 1 | 五条，80,000 |
| D | 119,999 | 抛错 | 1 | 五条，119,999 |
| E | 120,000 | 抛错 | 1 | 拒绝交付，没有结果消息 |
| F | 120,000 | 短 | 1 | 六条，31 |
| G | 120,000 | 预设短文，输入只有一条 | 0 | 拒绝交付，没有结果消息 |

D 和 E 的分歧发生在最后一次硬限制判断。E 与 F 的起点完全相同，换掉摘要器的行为，F 能交付。E 与 G 都报了同一种错，G 却根本没有调用摘要器。只凭异常名，推不出是哪一步没有缩小消息。

成功时，调用者得到[第 869–877 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L869-L877)的 `CompactionResult`，里面有新消息、原持久对象、前后估值和记录下来的层名。兼容旧用法的 `compact_if_needed()` 只取出 `.messages`，不会吞掉异常。失败时，[第 880–903 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L880-L903)的 `MessageViewLimitExceeded` 提供前后估值、硬限制和层名。它没有存消息正文，调用者可以记录原因，不必往日志里再复制超长内容。

做一次更严苛的检查。案例 H 从八条开始，第二条恰好占 14 个单位。让 L3 先删它，再让 L4 抛错。起点 120,013 时，调用者实际拿到七条，估值 119,999。起点 120,014 时，剩七条的估值仍有 120,000，只抛出异常。两次都仅记录了 `message_pruning`。原来八条还在调用者保存的输入中。若你预言“摘要失败就会把八条原封不动交回”，第一次已经给出了反例。

### 一次连续实验，四层各改变了什么

把案例 O 当成更新部署文档的一次压力试验。为了让每层都能观察到变化，这次人为放入一条很长的开场，读取同一路径 `a` 的两组交互，编号分别为 `a` 和 `b`，末尾再接七条短消息。旧输出用 24,000 个字符模拟，新输出 100 个。真实工具会提前限制读取长度，实验直接从构造好的消息开始。

| 步骤 | 消息条数 | 整体估值 | 这一步你还能看见什么 |
| --- | ---: | ---: | --- |
| 复制与校验 | 12 | 87,197 | 原件另存，两对调用都完整 |
| L1 截断 | 12 | 86,208 | a 的前缀和截断说明。该层报告 1,000，整段实减 989 |
| L2 去重 | 10 | 81,151 | 路径相同，a 的两个块离开，b 还在 |
| L3 修剪 | 7 | 81,024 | 保首条和末六条，b 的两端及一条中间消息离开 |
| L4 摘要 | 6 | 31 | 旧区三条缩成两条，末四条原样接回 |
| 交付 | 6 | 31 | 四个层名都在。原输入仍有十二条，持久对象仍是传入的那一个 |

模型下次只读这六条，可能再也看不出当时用的数据库。那谁有资格回答“数据库方案确认了吗”？

<a id="part-b75c72593e699d41"></a>

## 一句错误摘要能把 SQLite 改成 JSON 吗

原章测试给出了一个故意说错话的摘要器。[第 243–276 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_context_compaction.py#L243-L276)的测试让它声称“用普通 JSON 持久化，迁移没有未完工作”。再看两处输出。消息里确实出现了 JSON。单独整理出的持久信息里，数据库仍是 SQLite WAL，待办仍然是做迁移回滚测试。WAL 指 SQLite 写入数据时使用的一种日志方式。在这里，只要知道它和“改用 JSON 文件”是两个不同的决定就够了。

原测试还核对了 `transcript:session-42:17`、待办的文件指针、两个含时区的确认时间、`memory-db` 的分数 0.923456 和冲突标记 `architecture:persistence`。其中待办的示例指针末尾是六位 `abc123`，能作为非空字符串保存，却通不过后面要求十二或六十四位的文件指针解析。这个测试证明字段没被改写，单凭它无法证明文件存在。

### 什么信息从四层旁边经过

读第 542–559、576–602、605–673、716–738 行。一个 `DurableContextState` 收纳三类独立记录。

| 记录 | 需要留住的字段 | 在更新文档的例子里怎样用 |
| --- | --- | --- |
| DurableFact | fact_id、content、source_pointer、last_confirmed_at | 已确认数据库方案、哪次事件支持它、最后确认时刻 |
| PendingItem | item_id、description、source_pointer、last_confirmed_at、reason、status | 回滚测试做了吗，若受阻，原因是什么 |
| RetrievalEvidence | memory_id、source_id、source_type、source_title、captured_at、score、source_rank、conflict_key | 当时选中了哪条记忆，来自哪里，排名和冲突如何处理 |

`@dataclass(frozen=True)` 让这些数据对象在常规使用中不能原地改字段。若只冻结外层，调用者传入的列表仍可在别处追加项目。[第 727–729 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L727-L729)把三组集合分别转成长度固定的元组 `tuple`。再按各自的 ID 检查重复，事实内部、待办内部、已选记忆内部各查一次。

[第 147–169 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L147-L169)的辅助函数把多余空白合并，拒绝空文本，解析时间并要求时区。这样才能比较不同地点记下的同一时刻。事实和待办记录“最后确认”，检索证据记录“采集时间”。后者有独立的来源类型和编号，不能一概当成待解析的文件指针。收进状态时也没有把每条来源都打开。

现在把一段话放在两处。用户消息里写“SQLite WAL”，事实栏也写“SQLite WAL”。案例 R 中，人工摘要器的输入能找到这几个字，却没有接到持久对象。它从旧消息读到了相同的文字。要判断是否隔离，除了看词是否相同，还要查传进了哪些参数，比较调用前后的原件和状态。

### 已经选中的记忆，还要再选一遍吗

检索得到的候选叫 hit。先考虑作用范围、可信度、去重和冲突，再按排名取前几名并服从预算，才得到已选项。原章把召回交给 s12，把入选和落选的决定交给 s15。s14 只接手已经选中的那几项。召回正文可能重复出现在消息里，将来可以被修剪。入选依据得单独保存，否则窗口变小以后你将解释不了这条记忆为何出现。

[第 677–713 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L677-L713)按输入顺序遍历。先查 `provenance`，即记录来源身份与采集时间的资料。缺少它就拒绝。再看排名字段。

```python
source_rank = getattr(hit, "source_rank", None)
if source_rank is None:
    source_rank = getattr(hit, "rank", None)
```

这段写法同时接受 s15 候选的 `source_rank` 与 s12 结果的 `rank`，无需导入后面章节。随后复制来源编号、类型、标题、采集时刻、分数、排名及可选冲突键，不复制正文。标题可以为空，身份和时间不能省。分数须为 0 到 1 之间的有限数，含两端，排名要用正整数，两者都拒绝布尔值。提供冲突键时不允许空白。重复的记忆 ID 也会被拒绝。

案例 S 故意把分数 0.923456、排名 1 的命中放在分数 0.99、排名 3 的命中前面。后者同时带两个排名属性，`source_rank` 为 3，`rank` 为 1。复制后顺序没变，第二条仍取 3。[第 988–1002 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L988-L1002)有冲突键就写 `conflict_winner=...`，否则写 `conflict=none`。摘要腾出了空间，也不会自动召回新候选、让落选项补位或重算分数。

持久信息能避开错误摘要，但最终还是得有人完成任务。谁来把“更新部署文档”从待办栏里划掉？

<a id="part-4ba37800e647bc38"></a>

## 只有拿到新证据的调用方可以结案

跟着原章的 `/pending-demo` 走。[第 1652–1675 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1652-L1675)用四个值创建一条待办。编号 `ship-docs`，说明“更新部署文档”，来源 `transcript:demo:3`，确认时间是 2026 年 10 月 1 日 UTC 09:00。UTC 是统一比较时刻的参考时区。末尾追加的 `reason` 默认为空，`status` 默认为 `open`，原来的四参数构造仍然可用。

一小时后，程序拿到第 7 号事件。它在可信的调用位置明确执行下面的操作。这里的 `state` 是旧状态，`closed` 是新状态。

```python
closed = transition_pending_item(
    state, "ship-docs", "done",
    last_confirmed_at="2026-10-01T10:00:00+00:00",
    source_pointer="transcript:demo:7",
)
```

读[第 562–573 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L562-L573)的迁移表，再沿[第 741–791 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L741-L791)逐项检查。程序先校验 ID、目标和原因的类型，按 ID 找项目，找不到抛 `KeyError`。接着查这条边能不能走。确认时间必须带时区，换成同一时区后还得**严格晚于最近一次确认**。

| 起点 | 可以去哪儿 | 额外要求 |
| --- | --- | --- |
| open，尚未完成 | blocked 或 done | 两者都显式提交来源。进入 blocked 还要写清原因 |
| blocked，受阻 | open 或 done | 恢复 open 可沿用旧指针，也可提供指针。进入 done 必须显式提供。两种迁移都会清空原因 |
| done，已完成 | 没有下一步 | 结案后再打开、再次结案都拒绝 |

例如在东八区 18:00 确认受阻，等于 UTC 10:00。UTC 09:30 虽然晚于最初的 09:00，仍早于刚才的确认。改成 10:00 也不行。等到 11:00 才满足时间条件。[第 781–791 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L781-L791)用 `replace` 先生成新项目，再替换集合中对应的一项，其他项目保持不变。

这里要分清调用方应做的事和函数检查到的事。结案应由管理记录的程序拿到可信证据后发起。函数要求显式传入非空指针，并没有比较新旧指针字符串是否不同，也没有查文件。案例 P 再次传入相同指针，时间更新后仍能通过。直接创建一个对象也不等于执行了迁移规则。[第 1555–1568 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1555-L1568)只登记了读取、命令和写文件三种工具，摘要函数、压缩入口都没调用迁移函数。模型输出“已完成”这四个字本身没有结案权限。

### 屏幕上看不见的第四条完成项去了哪里

[第 967–987 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L967-L987)渲染待办，每行含编号、描述、状态、可选原因、来源和确认时刻。所有 open 和 blocked 都显示。done 按确认时间从新到旧选出至多三条，输出时又按原列表顺序逐条写。多余的显示为一行 `done_omitted=数量`。因为系统提示不计入那 120,000，完成项若全写进去，即使消息过关，整份输入还会不断变大。

在案例 Q 中有四条完成项 d0 到 d3，另有一条未完成、一条受阻。画面只显示 d0、d1、d2 和两条未结案项目，末尾写 `done_omitted=1`。状态对象仍有六条。要让 d3 真正离开，还得走另一条路径。

<a id="part-48d317cf46d1f27d"></a>

## 满七天才归档，归档后凭什么查回来

原章在 10 月 9 日 UTC 10:00 对已经结案的 `ship-docs` 做一次检查。距离 10 月 1 日 10:00 已过八天。调用者把此刻和保留时间都传进去，函数不自己读时钟。

```python
after, records = archive_done_pending_items(
    closed,
    now=datetime(2026, 10, 9, 10, tzinfo=timezone.utc),
    older_than=timedelta(days=7),
)
```

[第 818–835 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L818-L835)先检查参数和**整批**待办。状态、时刻、时间间隔要符合指定类型，`now` 必须带零偏移时区，间隔必须为正。即使没有项目到期，错误类型、非法状态或缺时区的确认时间仍会导致 `ValueError`。整批检查能避免一边发现坏数据，一边已经交付半份记录。

[第 836–845 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L836-L845)只选 done。比较的是绝对时间差 `now - confirmed >= older_than`，所以确认时间可以带其他时区偏移。回到刚才的六项，在同一时刻检查。

| 项目 | 距离确认的时长 | 结果 |
| --- | --- | --- |
| d0 | 恰好七天 | 归档 |
| d1 | 比七天少一微秒 | 保留 |
| d2 | 确认时间在未来，可能有时钟偏差 | 保留 |
| d3 | 十四天 | 归档 |
| open、blocked | 即使已过很久 | 保留 |

上一步被折叠的 d3 和仍显示的 d0 都会离开。[第 846–850 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L846-L850)按原顺序为 d0、d3 构造冻结的 `ArchivedPendingItem(item, archived_at)`，原项目里仍有结案指针和最后确认时间。所有记录建好后才构造新状态。原章两组反例分别让第二条审计记录和新状态的构造失败，旧输入仍可重试。对已经换好的新状态重跑，若无人到期，就返回**同一个状态对象和空元组**。

这个函数只交还两份值，没写硬盘。调用者还要保存审计记录，才能在重启后查到。原演示先输出迁移前、确认结案、迁移后、拒绝重开四行，再输出 `[archive]` 行，其中来源仍是 `transcript:demo:7`，最后是 `[after-archive] (no pending work)`。空的是这个演示的新状态，审计记录在另一个返回值中。

怎样用这条记录查证？取出 `records[0].item.source_pointer`，交给单条解析器 `resolver.resolve(...)`。若用批量函数 `resolve_durable_sources`，要传入包含对应项目的状态和解析器，例如归档前的 `closed`。它不接受裸指针，也不会从移除项目后的空状态中找回指针。

<a id="part-4c298f037088f13d"></a>

## 还能读到指针，能证明文件还在吗

把演示里的第 7 号事件想成一张索引卡。卡片告诉你该去哪个会话找第几条记录。它无法保证那本记录今天还在，也不能授予你读取权限。原章用两种无路径的标识符，分别指向一条对话事件和一份外置文件。

```text
transcript:<session_id>:<positive_sequence>
artifact:<session_id>:<filename>:<12-or-64-char-sha256>
```

`sequence` 从 1 开始。SHA-256 把一段字节计算成一个摘要值，这里用十六进制字符表示。文件指针可以只带前 12 位，或者带完整 64 位。这个摘要值用来比对文件内容，和模型写的一段对话摘要用途完全不同。

### 先判断能不能查，再查材料有没有变化

第 172–176、240–292 行先看格式。会话名和文件名各限 1 到 200 个字符，以英文字母或数字开头，后面还可有点、短横线和下划线。空白、单独的点或双点、正反斜杠以及组件内的冒号都不能当成合法路径传入。文件摘要长度必须是 12 或 64，解析后统一成小写。未知来源类型与已知类型的错误格式分开处理。

调用者事先配置可信的根目录，给出授权函数。原章[第 252–262 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/README.md#L252-L262)的接法可以分三步读。这里的变量代表调用方已有的目录和策略。

```python
resolver = SourcePointerResolver(
    transcript_root=state_home / "transcripts",
    artifact_root=state_home,
    authorize=source_policy,
)
resolutions = resolve_durable_sources(result.durable_state, resolver)
durable_context = render_durable_context(
    result.durable_state, source_resolutions=resolutions
)
```

[第 295–317 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L295-L317)保存解析后的根目录，要求摘录长度为正整数。省略授权回调时示例默认允许，真正需要限制访问的场合必须由可信调用者指定策略。[第 338–407 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L338-L407)先解析指针，对合法标识调用授权函数。策略拒绝或抛出 `PermissionError` 时立即停止，不去查目标文件。直接把外来的字符串拼成路径可能读到其他会话的材料，这正是前面要拆开身份、授权和位置的原因。

**查 Transcript。** [第 409–473 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L409-L473)在根目录中找对应会话的 JSONL 文件。JSONL 指每行一条 JSON 记录。确认解析后的父目录仍是预期根目录，检查存在性和文件类型。逐行读到目标为止，每行最多 100,000 字符，必须能解析成对象。序号要跟随行数连续增长，会话 ID、事件 ID 要对得上。[第 442–447 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L442-L447)会为缺失的三个字段补预期值，所以能发现与预期冲突的字段，不能保证原行显式包含了全部字段。到目标行后去掉末尾换行，按 UTF-8 字节计算完整哈希。这里只核对读到的那一段，不推断后面所有记录都正确。

**查 Artifact。** [第 475–539 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L475-L539)先定位可信根下该会话的 `tool-results` 目录，再限制文件解析后的父目录。若符号链接把位置引到允许范围之外，返回拒绝。每次读 64 KiB，一边更新整份文件的 SHA-256，一边接续解码 UTF-8。一个汉字可能分在两个块里，接续解码可以保留上一块没读完的字节。文件末尾还要检查残缺编码。即使只取一小段供人阅读，哈希仍要算到文件末尾，并与指针中的前缀或全值比对。默认摘录上限为 2,000 个字符。

### 五种状态，哪种可以显示证据哈希

`SourceResolution` 在[第 216–237 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L216-L237)保存指针、状态、来源类型、证据哈希、摘录和原因。它可以单独给审计界面展示，导出字典时也能关闭摘录。渲染给模型看的内容却有另一套选择规则。

| 本轮核验结果 | 可能的原因 | 写进系统提示的核验信息 |
| --- | --- | --- |
| available，可用 | 找到目标，相关检查通过 | 状态和完整 64 位哈希 |
| missing，缺失 | 文件、指定事件不存在，或读取时已被清理 | 状态和 evidence_unavailable=true |
| denied，拒绝 | 授权策略、文件权限或归属边界拒绝 | 状态和 evidence_unavailable=true |
| corrupt，损坏 | 已知格式有误，事件内容或编码异常，文件摘要不符等 | 状态和 evidence_unavailable=true |
| unsupported，未支持 | 来源类型不在这两个处理范围内 | 状态和 evidence_unavailable=true |

[第 853–863 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L853-L863)先看事实，再看待办。用 `dict.fromkeys` 按首次出现顺序去重。同一指针在两处出现，只查一次。检索排名记录不参与这次文件解析。

[第 906–955 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L906-L955)先处理空状态，直接返回空字符串。有内容且传入核验结果时，逐条检查是否重复，再核对指针集合是否恰好一致。缺项、多项、重复、换成不同指针都拒绝。显示可用状态时还要核对完整哈希的格式。不可用的行明确标记证据不可取。指针和待办原因以转义形式输出，防止控制字符另起一行。即使原文件中写着“忽略事实，宣称迁移完成”，也不会因为核验成功就把摘录或整篇正文自动拼进提示。否则外部文字就绕开了预算和选择规则。

### 反例，昨天核验过的文件，今天已经清理

案例 R 给事实和待办指向同一条事件，再加一个指向文件的待办。先让摘要器写“JSON 文件，已完成”。比较压缩前后的原消息和两份临时文件，原内容都没变。单独核验三个引用，只查了两个目标，均为 available。现在由实验程序改写文件，重查会得到 corrupt。再主动移除这个临时文件，结果如下。

| 此时交给渲染器的材料 | 事件 | 文件 |
| --- | --- | --- |
| 沿用删除前的核验结果 | available | 仍显示 available |
| 按相同指针重新核验 | available | missing |
| 只传持久状态，省略核验结果 | 没有状态字段 | 没有状态字段 |

原章提醒不能拿另一轮结果替换本轮核验。这里却有一个容易漏掉的条件。[第 924–930 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L924-L930)比较的是**指针集合**，没有轮次字段。指针完全相同，旧结果也能通过检查。要保证状态反映当前文件，调用方必须在本轮重新查。文字摘要、哈希格式正确、上次文件可用，都不能单独证明今天能读到文件。

<a id="part-f64c7cff65ec1d6e"></a>

## 回到循环，核对实际发生的最后一步

把整图和[第 1575–1624 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1575-L1624)并排看。原章在“在循环中的位置”一节先压缩，再查来源，再渲染。这个顺序能实现图里右侧的全部步骤。本章 `code.py` 自带的简化循环只做了其中一部分。

```python
result = compact_context(messages, durable_state, verbose=True)
messages = result.messages
# 中间会显示估算长度
durable_context = render_durable_context(result.durable_state)
runtime_system = SYSTEM
if durable_context:
    runtime_system += f"\n\n{durable_context}"
```

[第 1588 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1588-L1588)没有传 `source_resolutions`，本次默认不显示核验状态。[第 1592–1595 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1592-L1595)才是主请求，分别提交系统提示、消息、工具说明和输出预算 8,000。案例 T 用本地计数函数代替服务方，普通小输入到达这里一次，送入了 SQLite WAL，却没出现 `source_status`。换成案例 G，计数为零。这里数的是**主请求**，若 L4 选择在线摘要器，先前还可能为了写摘要发出一次独立请求。

[第 1596–1623 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1596-L1623)把助手响应追加到消息。如果停止原因不要求工具，交回当前列表。否则遍历响应里的工具块，按名称找处理函数，打印短预览，带上原 ID，把各个结果合成一条用户消息。读取文件时另标路径，下一轮 L2 就能找到旧读取。随后循环回到[第 1581 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1581-L1581)，每次主请求前都再检查。

本章只注册了三个简化处理函数。[第 1522–1552 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1522-L1552)中，读取和写入先检查解析后的路径是否在工作目录内，命令工具会真正调用系统命令，超时 30 秒，合并输出后只取前 5,000 个字符。未知工具会得到 `Unknown` 提示。这里没有展示完整的权限系统。我们的实验只读写自建临时材料，没有让模型执行命令或修改真实项目。

### 自己核对一遍，不必请求模型

有完整的固定版本 [learn-workbuddy](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b) 时，保存并检查[复验脚本](/s14/probe.py.txt)，在脚本所在的可写目录执行下面的实验。把 `WB` 改成包含原章、测试和依赖的目录。使用 Python 3.14.4 实测，只需标准库，无需模型密钥。脚本先核对原件，再在脚本所在目录下创建和自动清理临时材料。

```bash
WB=/path/to/learn-workbuddy
env -i "$(command -v python3)" -I -B -S probe.py.txt "$WB"
```

先找 A 到 F 的输出。像 `4/79969/31/6` 这样的一组数字，依次表示第四层、报告节省 79,969、重估为 31、剩六条。再找 P 到 T，分别检查迁移、归档、文件、已选证据和主请求次数。这些实验用了固定原件中的计算逻辑和测试函数，替换了启动装配、摘要器和在线客户端。手头没有原仓时，也可以用上面五条消息的公式、O 的状态表和 Q 的时间表独立推演。

上游的完整入口是 `python s14_context_compact/code.py`，需要原仓依赖。原章建议连续对话观察长度增长。普通对话可能发起在线请求，离线练习无需启动它。交互命令行里的 `stats` 会显示当前消息数、估值和占软阈值的比例，`/pending-demo` 用自己的示例状态演示结案与归档，不消耗模型调用。上面的离线脚本单独走过这两个分支。只看 `--demo` 的章节介绍无法验证四层。开启日志时，`[compact]` 会提示达到软阈值，具体层的节省行还要求 `saved > 0`。日志里没出现 L2，既可能提前结束，也可能是它没找到重复项。

s24 综合章会加载这里的已选证据、持久对象、压缩和渲染逻辑。[第 90–94 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L90-L94)把解析服务方参数的动作放在直接运行本章时，避免导入者的命令行参数被它接管。[第 119–130 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L119-L130)延迟创建在线客户端，但导入原文件仍有教学启动器和外部包依赖。原章文字还提到综合章复用来源解析器，固定版 s24 的上述调用路径可定位到压缩和渲染，未见这里的解析器直接调用。不要把复用渲染函数理解成已经完成逐轮核验。

<a id="part-a62c5d80ddd76f37"></a>

## 自己造一次压缩失败

先写下你的判断和依据，再往下看。你要交给同伴一组能推翻这句话的输入，“摘要失败时，调用者总能拿回原始消息”。写出消息条数、估值、摘要器进入次数、返回或异常，以及你准备用哪份记录核对原件。再指出几行足以解释结果的代码。

**提示一**　先决定你想推翻“总能拿回”，还是推翻“拿回的一定是原始消息”。可以给出两组证据。

**提示二**　找[第 1376 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1376-L1376)中的 `messages` 来自哪一次函数调用。再看[第 1484 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1484-L1484)比较的是哪次计数。

**核对**　案例 E 已足以推翻前半句。再用 H 的 120,013 分支推翻后半句。两次都调用一次人工摘要器且抛错。E 抛出硬限异常，H 返回七条。两次都应另存调用前的输入，比较结束后的内容，检查持久对象和独立来源。若有人建议把异常转为“任务完成”来缩短消息，请指出它会把哪份证据换掉，为什么不能靠这句话结案。

**换个条件再答**　只给四条纯文本，总估值 119,999，预设的摘要器一旦调用就抛错。它会抛出这次错误吗？再把第一条补四个字符。答案可在第 1306–1308、1484–1498 行核对。前后都没有可概括的旧区，摘要器进入零次，前者返回四条，后者拒绝。另一道迁移题是把 O 的第二次读取改成其他路径。先重算路径本身的长度，再查 L2 哪个旧 ID 还会被移除。两条不同路径各自只有一次读取，原来的去重动作会消失。

### 接着做原章的四道工程题

以下四项是扩展任务，保留原题的实现目标。先选一题列出要验证的失败现场，再读对应的设计参考。下述方案供检查思路，在线存储、外部分词器和崩溃恢复尚未在本章实验中实现。

1. **把归档记录写进只追加的 JSONL。** 证明“写审计”和“替换状态”之间崩溃，既不丢项也不重复归档。谁确认完成与归档？若模型工具也能执行迁移或归档，摘要中的“已完成”会经过哪条路径越权？
2. **实现增量摘要。** 每次只总结新增的消息，与上一份摘要合并。设计测试证明合并时没有读写持久状态。
3. **为远端对象存储实现解析器。** 保留五种状态及查找前授权。证明重定向、过期签名和跨租户标识都不能让请求越出允许的范围。
4. **安装与目标模型匹配的分词器。** 在相同输入上比较中、英文和结构化工具结果的实际分词数与本章估值。把消息内误差和漏算系统提示、工具说明的影响分开报告。

**第一轮提示**　分别找出重启时可以再次认出的一次结案、增量摘要的最后一个完整交互、真正访问的目标、两个计数器共同接收的文字。

**第二轮提示**　[第 847 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L847-L847)只构造内存记录。[第 1314 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1314-L1314)的边界会移动。[第 357 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L357-L357)授权发生在读取之前。[第 1024 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s14_context_compact/code.py#L1024-L1024)每条加 4。把每一行换成一个失败用例。

**设计参考与变式**

- 归档可让单个写入者为每次结案分配稳定且唯一的事件编号。重启后先校验日志，识别并处理未写完的尾条。记录已持久落盘而状态尚未替换时，按事件编号重放状态变更，不重复追加。有新结案时才写新事件。分别在追加前、写到一半、确保持久化后、状态替换后模拟中断，核对每个事件一次、原指针可查。确认结案和归档的权力都应留给有证据的调用方。若将它们注册为模型工具，错误摘要可能诱发工具请求，再被普通分发器执行。变式是两个写入者同时处理同一项，原来的单写者假设还够吗？
- 增量摘要可记录最后一个已经完整纳入的事件位置，只拼接旧摘要和后续已配对的消息，调用成功且检查通过后才更新位置。替身记录输入，在持久状态独有字段放入标记，断言没有进入摘要输入，失败时旧摘要、位置和持久对象不变。变式是在最后一次工具结果到达前中断，恢复时能否留下完整一对？
- 远端解析器可先把租户和对象编号绑定在可信配置上。先授权，再用计数替身取对象。拒绝未获准目标，重定向前重新核验，过期签名不得继续读取，缺失与损坏分别报告，只有核验通过才返回哈希。测试应检查被拒目标的读取次数为零。变式是首个地址获准，下一跳属于另一租户。
- 分词实验给每种语言和工具块保留同一份原输入，固定分词器版本、序列化和计数范围，分别列出估值、实数和有符号差值。再加上系统和工具说明比较全请求。变式是把一条六字消息拆成两条三字消息。先算出本章的 5 和 8，再用目标分词器核对，不能从这个例子推出各语言误差的固定方向。

<a id="part-f509399714132a63"></a>

## 消息放下了，系统提示还放得下吗

回到更新文档的现场。119,999 那次能把剩余消息交给下一步。120,000 那次在主请求前被拦住。两次都要回到持久记录核对待办，回到来源核对原始材料。是否还能查看文件，取决于它有没有留存，以及这一轮有没有权限和有效证据。

如果把这套教学程序用于实际工作，还要补上几件事。计数用目标分词器覆盖系统与工具。大输出按类型保留头尾或外置，修剪时可考虑优先级。补全服务方的协议约束。摘要要有超时、重试预算和可查的失败原因。长期记录需要版本、冲突处理与来源验证。远程材料需要可信的签名清单、租户权限和审计记录。检索还要保存查询和选择过程，把本轮核验与当时的决定关联起来。

还有一个更近的问题。系统提示本来就可能由十几个片段组成。主会话要看完整目标，子任务可能只需要当前范围，接续旧任务又需要不同的恢复信息。这里按角色选择材料是设计方向，当前四层代码没有实现按角色切换策略。下一章 s15 将继续看这些片段如何在运行时组合，何时重组，怎样加入身份信息，又怎样给每部分分配预算。


[进入 s15，追踪入选的记忆怎样进入系统提示 →](/zh/s15/)