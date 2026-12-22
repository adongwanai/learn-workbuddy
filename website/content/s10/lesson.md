

## 昨天说过的话，今天还要再说一遍吗？

你在项目甲里写一篇对读笔记，告诉助手「以后对读笔记都要保留两份 README 的相对路径。」相对路径从项目目录算起，别人拿到项目也能顺着路径找到原文。助手答应了。第二天，你没有恢复昨天的对话，直接新开一个会话。它从哪里知道这个约定？

再换一个条件。你换到项目乙，还是你本人在用同一个助手。它还应该把甲的两条路径写进笔记吗？

[上一章](/zh/s09/)把一段会话中发生的事逐条保存在文件里，这份记录叫 **transcript**。在上一章的案例 E 中，你可以指着 `transcript:sess_0001:1` 说，会话 `sess_0001` 的第 1 条记录值得留下。摘要是「对读笔记保留两条相对路径」，理由是「方便复核引用」。

到这里，项目甲的记忆目录里多了几条事实？[选取函数](/zh/s09/#source/s09/A/1/0/327)返回的只是一份候选材料。它没有调用任何项目记忆写入函数。**如果到此为止，新增的项目事实是零条。**

第一次读到这里，可以把工作区理解成当前正在做的那个项目。模型每次回答前，外围程序会把问题、历史和一些说明交给它。模型这一次能读到的材料合起来叫上下文。负责组织材料、调用工具、保存记录的外围程序叫 Harness。我们要查的是，**它给下一次请求准备的工作区记忆里，究竟写了什么。**

<a id="handoff"></a>

## 亲手把一条候选交给项目甲

为了把两章连起来，先做一个小实验。假定你同意把这条约定留在项目甲。下面的 `candidate` 是刚才挑出的材料，`memory` 是为甲创建的 `WorkspaceMemory` 对象。这几行由我们补上，原来两章都没有自动替你做这一步。

```python
memory.append_daily_log(
    candidate.summary,
    kind="convention",
    importance=4,
    source="transcript",
    evidence=candidate.source_metadata(),
)
```

你交出去的是摘要、用途、重要度、来源和一组[能回查原话的字段](/zh/s09/#source/s09/A/1/0/143)，包括事件编号、来源类型、标题和原记录时间。提取理由还在候选对象上，这里没把它一起传入。新事实另有自己的编号和记录时间。以后要查用户原话，仍得回到会话记录。

[写入函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L972-L1032)在甲的 `.learn_workbuddy/memory/daily/` 下面给当天的文件追加一行。文件名用世界协调时 UTC 的日期，例如 `2026-01-01.jsonl`。JSONL 的每行都是一份单独的 JSON 对象。原来写好的那些行保持原样。

现在再开一个会话。假定只有这一条，没进行过任何整理。读长期笔记 `MEMORY.md`，里面还没有约定。读[给助手准备的上下文](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2274-L2296)，却能看到这条约定。怎么回事？

程序准备了两个位置。第一个放整理好的长期笔记。第二个从没有指定 `memory_key` 的事实中，默认取最近六条。刚才没给这条约定指定键，所以它可以走第二条路。再来六条更新的无键事实，它就会从这个位置挤出去，原文件里那一行还在。

如果想让它长期保留，可以按规则筛选事实，合并支持同一个结论的证据，生成长期笔记。原章把这个过程称作**蒸馏**，调用的是 `distill()`。我们稍后会亲自算一次。

<a id="part-map"></a>

## 换成会改变的约定，先把问题和答案分开

笔记里还有一段检查相对路径的 Python 脚本。假设甲原来规定用 Python 3.11 跑它，近来又有两条记录提到 3.12。明天应该用哪个版本？如果把这两种答案当成两条互不相关的约定，助手可能会同时读到它们。

这次给同一个问题取一个固定名字 `runtime.python-version`，意思是「这个项目用哪个 Python 版本」。这个名字就是 **memory_key**。答案可以从 `Use Python 3.11` 变成 `Use Python 3.12`，问题的名字不变。程序会把回答同一个问题的材料放到一起比较。原文把这样的一组材料称为冲突域。

![工作区记忆原图。上方从每日事实到筛选和版本历史，中间把当前版本交给助手，同分走左侧虚线交人审核。下方画出裁决的写入和恢复顺序。](/s10/workspace-memory.svg)

[英文原图](/s10/workspace-memory-en.svg) · [原章流程图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md#L10-L32) · [本章完整源码](/s10/code.py)

这张图分三趟读。

1. 先沿上方实线，从绿色的原始事实走到蓝色的筛选规则。只有一个新答案胜出时，去看右上角历史中的第 1 版和第 2 版。
2. 沿第 2 版下方的折线走到黄色的长期笔记，再向右走到紫色的提示词。提示词就是程序交给模型的一段说明。对同一个键，这段项目记忆只取当前生效的答案。
3. 若两个新答案并列第一，回到蓝框，沿左下虚线去找待审记录。人做出选择后，先看下方的事务日志。它把一次操作拆成几步，记下完成到哪里。

[原章的流程图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md#L14-L31)还有两条回到日志的线，分别指向不够稳定的事实和过时的新建议。它们的原始记录留在文件里，无须再写一遍。图上的「保留证据」虚线表示长期结论还能找到原来的那些行。

<a id="fact"></a>

## 一条记录里，哪些字段决定了它的去向？

[创建工作区对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L945-L962)时，程序先把项目路径展开、解析成绝对路径，再用 SHA-256 把这串路径算成固定长度的摘要，取摘要的前 16 个十六进制字符作为 `workspace_id`。这个短编号用于核对文件属于哪个项目。相对路径和指向同一处的软链接，解析后可以指向同一工作区。

接着看[事实的字段](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L208-L243)。哪个项目的事实，用 `workspace_id` 区分。日志里的哪一条，用 `fact_id` 区分，未指定时程序生成一个新编号。回答哪个问题，用可选的 `memory_key` 区分。别把这三个编号混起来。

| 事实的种类 `kind` | 例子 | 默认能参加长期筛选吗 |
|---|---|---|
| `decision` 决策 | 这个项目用 Python 3.11 | 能 |
| `convention` 约定 | 保留两条相对路径 | 能 |
| `pitfall` 要避开的错误 | 不要把访问凭据写进记忆 | 能 |
| `outcome` 一次工作的结果 | 今天检查通过 | 不能 |

[原章还举了 SQLite 的例子](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md#L80-L106)。项目决定数据库采用 WAL 日志模式，填 `decision`，重要度 5，键是 `storage.sqlite.journal-mode`，来源 `agent`，证据指向 `storage.py`。这里的「事实」是程序收到的一条记录。写下一个文件名不等于程序已经去文件里核实过它。

[写前检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L993-L1019)会把连续空白压成一个空格，去掉首尾空白，拒绝空内容或超过 2,000 个字符的内容。重要度取 1 到 5，种类只能用表中四种。普通追加函数默认记一次结果，重要度 3，来源为 `agent`。传入的时间没带时区时按 UTC 解释。

[键的检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L592-L604)先去掉首尾空白并统一大小写，再按[格式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L83-L97)检查。长度上限 120，以英文字母开头，后续可有小写英文字母和数字，分段用单个点、下划线或短横线。直接调用函数传 `Runtime.Python-Version` 会得到小写的键，传空白或连续两个点会被拒绝。模型拿到的工具说明直接要求小写格式。

写入时，程序把事实编码成一行 UTF-8 字节。打开文件采用 `O_APPEND`，让写入落到末尾。它一次调用 `os.write`，检查实际写入的字节数，再用 `fsync` 请求文件系统同步，最后关文件。这样每次追加一行，并不保证几个人同时裁决时互不影响。

<a id="gate"></a>

## 刚满三十天，算够久了吗？

回到那条「保留两条相对路径」。把记录时间固定在 2026 年 1 月 1 日中午 12 点，以下时间都用 UTC。类型是约定，重要度 4。先猜，1 月 31 日中午 12 点整做第一次蒸馏，它能进去吗？

[原文章节](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md#L108-L118)写的是「年龄达到 30 天」。读[实际判断](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1977-L1998)，它先用观察时刻减去 30 天，再比较记录时间是否**严格早于**这个截止点。

| 同一条约定的筛选时刻 | 够旧的记录数 `scanned` | 新建的长期条目数 `created` |
|---|---|---|
| 1 月 31 日 12 点整 | 0 | 0 |
| 再过 1 秒 | 1 | 1 |

这是固定版代码的本机结果。我们在实验里指定记录时间和观察时间，无须真的等一个月。`scanned` 只数够旧的事实，程序实际上读了全部事实。这 30 天是筛选条件，不会触发删除原始对话或每日事实。这条约定第一次进入长期笔记时，还在最近六条里，实测同一句话出现在两处。

[默认规则](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L247-L268)还有几个条件。先选够旧、种类稳定、尚未被历史修订用过的事实。接着把种类相同且文字规范化后相同的材料分组。规范化会合并多余空白，忽略大小写。同一组内相同的事实编号只算一次。

[首次成为长期条目](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2013-L2027)时，组里最高的有效重要度至少为 4（通常就是原分，用户确认加分稍后单讲），或者这一组至少有两个不同的事实编号，满足其一即可。程序数的是编号，没有验证两条材料是否来自互相独立的人。默认门槛可以调整，最短年龄不能为负，最低重要度在 1 到 5 之间，普通重复门槛至少为 1，替代旧答案的重复门槛至少为 2。

没指定问题键的记录按[种类和规范化内容](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2039-L2085)得到内部编号。首次展示优先取原始重要度最高的措辞，同分先取更早的，再按编号排。以后遇到支持同一句话的新证据，合并编号，更新首次、末次时间与次数。改了说法后若规范化结果也不一样，就可能得到另一条长期笔记。程序不会自行猜测两句话互相冲突。

<a id="replace"></a>

## 两条新证据，能让 3.12 取代 3.11 吗？

<a class="step-link" href="#walk-A" data-jump="A01">按日逐条追加 a1、a2 · 看第 1 步 ↗</a>

接下来单独开一份只记录 Python 版本的练习项目。案例 A 到 F 每次都重新准备相同的起点。所有版本记录都属于 `decision`，共用 `runtime.python-version`。日期在 2026 年，时间均为中午 12 点。每次蒸馏的观察时刻固定为 3 月 1 日中午。

| 事实编号 | 日期 | 内容 | 重要度 |
|---|---|---|---|
| `old` | 1 月 1 日 | Use Python 3.11 | 5 |
| `a1` | 1 月 10 日 | Use Python 3.12 | 4 |
| `a2` | 1 月 11 日 | Use Python 3.12 | 4 |

**先只写第一行，蒸馏一次。** 这时还没有旧答案。单条 5 分决策就能成为第 1 版。它的状态叫 `active`，表示当前生效，`last_seen` 是最后一次获得支持的时间，即 1 月 1 日。

**案例 A 再追加后两行，做第二次蒸馏。** 新答案最高只有 4 分。旧答案明明有 5 分，为什么可能换成 3.12？

程序[先找同一问题下的现行答案](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2087-L2126)。如果有新证据继续支持 3.11，先把它合进第 1 版并推进 `last_seen`，不再把这一组拿去跟别的答案比赛。这里没有这样的新证据。接下来才看提出改变的那些组。

1. [检查新答案](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2156-L2170)。3.12 能过普通门槛，另有两个不同事实编号，最新的一条也比 1 月 1 日晚。三项都通过。
2. [比较合格的新答案](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2172-L2182)。这里只有 3.12 一组。3.11 的 5 分并没参加这一步的排名。
3. [写入新修订](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2202-L2243)。第 2 版的 `supersedes` 指向第 1 版。第 1 版保留，标为 `superseded`，意思是「已被替代」，它的 `superseded_by` 指向第 2 版。每一版都能找回自己的证据编号。若同组措辞略有差别，新版优先选原始分高的，再取时间更晚的，仍相同就按编号取较大者。

**案例 B 只拿走 a2。** 3.12 仍有一条够旧、比原版新、重要度为 4 的材料。它能过普通门槛，却过不了替代所需的两条。即使把这一条提高到 5 分，按这段判断也不会替换。因为指定了键，3.12 连近期区都进不去。下一次组装的工作区记忆只写 3.11。

用[报告字段](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2261-L2272)复核。下面只数第二次蒸馏。

| 案例 | 够旧 | 采纳的事实 | 新建条目 | 原版被替代 | 跳过的事实 |
|---|---|---|---|---|---|
| A | 3 | 2 | 1 | 1 | 1 |
| B | 2 | 0 | 0 | 0 | 2 |

A 跳过的那条是 `old`，它的编号已经被用过。B 还跳过了 `a1`。同样，过时证据计入 `stale` 的也是事实条数。若用两条已过年龄门槛的旧建议试图改回去，先比较它们最新的时间和当前版的 `last_seen`。只要不晚于后者，即使相等也不能改。

<a id="tie"></a>

## 两个新答案并列第一，谁能拍板？

<a class="step-link" href="#walk-C" data-jump="C03">比最高分、证据数、最新时刻，三项全同 · 看第 3 步 ↗</a>

案例 C 在 A 的第二次蒸馏前多加一组。1 月 10 日和 11 日各有一条 `Use Python 3.13`，编号 `b1`、`b2`，重要度也都是 4。你会选 3.12，还是选版本号更大的 3.13？

[程序比较三项](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L848-L855)，依次是组内最高原始重要度、不同证据编号数、最新时间。先比第一项，平了再看下一项。两边都是 4 分、2 条、1 月 11 日中午。程序不会用版本号、文件顺序或字典顺序来打破平局。

沿原图左边的虚线向下读。[同分分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2181-L2200)保留当前版 3.11，把需要人判断的材料放到 `conflicts.json`。这种遇到歧义就停止自动修改的处理叫 `fail closed`。实测够旧 5 条，跳过 5 条，采纳 0 条，冲突 1 组，新排入待审队列 1 件。这里的 1 说的是整个版本问题。

打开[这份待审材料](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1523-L1591)，可以回答四个问题。

- **能选谁？** 两个并列第一的新答案，外加已在使用的 3.11。现行答案在原文里叫 `incumbent`，挑战它的新答案叫 `challenger`。如果首次建立长期答案就遇到并列，便没有现行答案可保留。
- **各凭什么？** 每个候选有自己的编号、内容、类型、最高分、首次和末次时间、证据次数与编号。整份材料还记下该键下所有已见事实的编号 `observed_fact_ids`。本例是五个，未达到年龄门槛的新记录也会进入这个集合。
- **这次看到的是哪一版？** `active_entry_key` 指向当前生效的条目。待审材料也有自己的 `revision`，从 1 起数。案件第 1 版可以决定生成长期笔记的第 2 版，两套版号各管各的。
- **下次怎么认出同一件事？** 程序把问题键、当前条目编号、有序的候选资料和所有已见编号算成一串摘要，称为[证据指纹](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L905-L923)。再结合工作区和问题键生成案件编号。反复蒸馏同样一批事实，会找到原案，不会再排一次队。

再次蒸馏时，若证据变了而且仍然并列，旧案会标成 `superseded`，新案的版号加一。若该键仍参与这轮分组，却[不再有并列](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2245-L2259)，原来的待审案也会退出队列。[默认列表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1185-L1205)只返回 `open`，也就是还没处理的案件。显式传入 `status=None` 才能一起查看已裁决的 `resolved` 和被替代的旧案。

<a id="review"></a>

## 点击确认前，又来了一条记录

<a class="step-link" href="#walk-C" data-jump="C04">审核者选 3.12，准备提交第 1 版案件 · 看第 4 步 ↗</a>

现在沿图中间的实线走到人工审核。假设你查过项目要求，决定在案例 C 中选 3.12。先用 `/conflicts` 看待审案的编号、版号、问题键、候选编号、内容和证据条数。当前使用的答案旁会标出 `current`。

[终端入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2539-L2580)接受的格式是下面这一行。尖括号表示需要填入的内容，理由可以有空格。

```text
/resolve <案件编号> <案件版号> <候选编号> <事件编号> <理由>
```

这次选的是 3.12 对应的候选编号，提交刚看到的案件版号 1，事件编号用 `review:python:1`，理由写「项目约定使用 3.12」。终端把审核者记为 `local-cli-user`。本机实验直接调用同一个 `resolve_conflict`，审核者填的是虚构的 `reader`。[原章的数据库示例](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md#L144-L160)则从候选里选 Postgres，理由是部署需要它的扩展。

[程序先检查输入](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1621-L1652)。版号必须是正整数，不能用布尔值冒充。编号最多 200 个字符，用英文字母或数字开头，还能用点、下划线、冒号、斜杠、短横线。审核者和理由压缩空白后都得有内容，各不超过 1,000 个字符。随后先恢复未完的裁决，再查事件编号有没有用过。

如果这次是重试，案件编号、版号、选择、审核者和理由与同一事件编号下的记录都相同，就直接返回原事件，不再写第二份审计。改选别人却沿用旧事件编号，会收到 `ConflictResolutionError`。程序没有把提交时间列入这组比较。

新事件再[核对案件](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1654-L1680)。案件必须存在、仍然开放、版号相符，候选确实在清单里。最后[重读当前条目和证据](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1682-L1711)。此刻的现行条目编号不能变，同一个键下的事实编号集合也得和快照一致。这里核对的是编号集合，不能靠这一步证明每一行原文都没被改过。

**案例 D 只改变你审核时发生的一件事。** 你看到五条证据后，有人又在 3 月 1 日补了一条支持 3.12 的事实。它太新，甚至和你选择的答案一致。旧页面还能提交吗？

本机得到 `StaleConflictResolutionError`。五个编号变成六个，旧快照失效。这次没有写入事务日志，也没有新增审计，原案还开着，当前版仍为 3.11。应先重新蒸馏、查看新的待审材料，再决定是否选择。

回到 C，所有检查都通过。若选 3.11，只需记下保持原样的决定。若选 3.12，程序[准备一份新的修订和裁决事件](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1713-L1770)。事件里既有谁在什么时候凭什么作决定，也有选中的证据编号、原版和结果版的编号。它还没把这些变化全写到磁盘。

<a id="files"></a>

## 一次选择，为什么牵动好几个文件？

先把原图里的文件排成一张表。它们都在项目自己的 `.learn_workbuddy/memory/` 下面。这是上游教学代码使用的目录。

| 要问什么 | 找哪个文件 | 怎样写 |
|---|---|---|
| 最初记了哪些事实 | `daily/YYYY-MM-DD.jsonl` | 每天一个文件，逐行追加 |
| 哪一版生效，旧版凭什么形成 | `curated.json` | 带证据编号的完整修订历史，整份替换 |
| 当时有哪些选项，案件怎样结束 | `conflicts.json` | 待审和历史案件的快照，整份替换 |
| 谁选了什么，为什么 | `conflict-adjudications.jsonl` | 每个裁决事件追加一行 |
| 决定写到一半怎么办 | `conflict-resolution-transactions.jsonl` | 先记计划，随后逐步追加进度 |
| 人和助手读哪一版 | `MEMORY.md` | 从生效条目重新生成，整份替换 |

其中 `curated` 指经过筛选的内容。要判断哪版生效，应以 `curated.json` 为准。可读笔记是从它生成的。蒸馏不会顺便删除旧日志，删了就很难回查或重新计算。保留多久、怎样备份，需要另作安排。

直接打开目标文件清空重写，中途退出就可能只剩半份。[原子替换函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1087-L1110)在同一目录创建临时文件，完整写好后，先用 `flush` 把程序缓冲的内容交出去，再用 `fsync` 同步文件，最后用 `os.replace` 替换原文件。这样读者看到的是一整份旧文件或一整份新文件。如果在替换前失败，旧文件还在。函数结束时会尝试清理临时文件。

支持打开目录句柄的平台还会[同步所在目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L108-L123)，让这次改名也能更可靠地保留下来。代码给 Windows 留了跳过目录同步的路径，仍会同步临时文件并替换。若改名已经成功，之后才出错，不能据此推断旧文件还在。

问题在于，**每个文件都完整，几个文件却可能互相矛盾。** 假设 3.12 已写进长期笔记，待审文件却还显示「请作选择」，审计文件里也没有你的决定。下次打开，程序该重做，还是接着做？

<a id="transaction"></a>

## 先写计划，再逐项记下做到了哪一步

<a class="step-link" href="#walk-C" data-jump="C05">验证选择并把完整计划追加到事务日志 · 看第 5 步 ↗</a>

继续案例 C。沿图里人工审核框向下看。中间那块蓝框叫事务日志。这里的事务是「让这一次选择在几处都落实」的一组操作。程序在动手前[先记下完整计划](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1771-L1790)，包括修订历史和案件列表各自的修改前、修改后快照，以及准备追加的那条审计。

图上的三个出口分别通向上方的修订历史、左边的案件和下方的审计。看[实际执行顺序](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1497-L1515)，它们并非同时写入。后四个阶段都在相应操作完成后才记进度。

| 事务日志追加哪一行 | 这行写好时，磁盘上发生了什么 |
|---|---|
| `prepared` 准备完毕 | 完整计划已写好，3.11 仍然生效，案件开放 |
| `curated_applied` 已应用 | 3.12 成为第 2 版，已更新可读笔记，案件还开着 |
| `conflict_closed` 已结案 | 案件改为已裁决，保存选择和理由 |
| `audit_appended` 已记审计 | 审计文件出现一行，选中证据为 `a1`、`a2` |
| `committed` 已提交 | 这一组操作已经结束，重新打开时不用再做 |

每一行都带[事务编号和计划摘要](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1288-L1327)。事务编号由工作区和裁决事件编号生成。摘要 `intent_sha256` 由完整计划计算，后面各行要与第一行一致。重新读时，程序还会检查格式版本、工作区、时间、阶段顺序，拒绝缺少准备记录、重复准备、越过阶段或计划与摘要不符的记录。摘要便于查出不一致，单凭它无法证明是谁写的。

本机提交 C 后，用同一事件编号和相同选择再试，仍是两版历史、一条审计、五行事务日志。重复同一操作，结果没有再变，这叫**幂等**。随后再蒸馏，程序还会[找回这次裁决](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2128-L2155)。未选中的 3.13 若拿来的仍是原来那组证据，就跳过，不能只凭旧材料推翻刚才的选择。

<a id="recover"></a>

## 3.12 已经写进去了，日志却只有第一行

<a class="step-link" href="#walk-E" data-jump="E06">写好修订历史和可读笔记 · 看第 6 步 ↗</a>

案例 E 只改一个条件。仍然选择 3.12，在程序[写好新修订和可读笔记之后](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1456-L1457)，刚要追加 `curated_applied` 之前，让测试主动抛出异常。这是可重复的中断实验，没有关闭电脑。

先猜一猜。仅凭事务日志最后一行是 `prepared`，能断定项目还在用 3.11 吗？

实测此时 `curated.json` 已是第 2 版 3.12，待审案件有一件，审计为零。丢开旧对象，用同一目录创建新的 `WorkspaceMemory`。[初始化](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L945-L962)会先检查[未提交的事务](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1517-L1521)。对还没完成的那一部分，它会继续向前补齐。原章称为前滚。

[每遇到一份要改的状态](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1430-L1474)，程序把磁盘内容与计划里的两份快照逐项比。它先把条目排好序再比较，单纯的文件缩进变化不会产生第三种状态。

| 实际读到什么 | 接下来怎么做 |
|---|---|
| 仍是改动前的内容 | 应用计划中的目标 |
| 已等于目标 | 不再新建一版，若可读笔记缺失或过时就补好 |
| 两边都不等 | 报 `MemoryCorruptionError`，停下来，保留意料之外的状态 |

在 E 中，修订历史已经到位，程序补上阶段记录，再关案、追加审计、提交。[检查审计时](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1476-L1495)，同一事件已经存在且内容一致就不再追加。若内容不同则报错。实测恢复后和 C 一样，只有一个第 2 版、一条审计。再打开一次也没有新增。

还有一种更窄的中断。假如刚换好 `curated.json`，还来不及替换 `MEMORY.md`，怎么补？恢复裁决时会核对这张可读笔记。普通蒸馏即使没经过裁决，[下次读取笔记](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1948-L1960)也会按修订历史重新生成过时或缺失的内容。若是早期目录，根本没有 `curated.json`，读取函数会直接沿用已有的 `MEMORY.md`。这一条兼容路径没有可供比对的项目编号。

<a id="tail"></a>

## 都是一行一条，遇到断尾时处理相同吗？

s09 留过一道题。最后一条记录没有换行，还能继续往同一个文件里写吗？这里至少有三种答法。下面只讨论能按 UTF-8 解码、最后缺少换行的文件。

| 文件 | 最后一段恰好是合法记录 | 最后一段只是半个 JSON | 下次追加前 |
|---|---|---|---|
| s09 会话轨迹 | 可以读 | 只读时忽略残段 | 两种都拒绝在原文件上续写 |
| s10 每日事实 | 可以读 | 读取时忽略解析失败的残段 | 直接追加，没有先检查残段 |
| s10 裁决审计和事务日志 | 最后一行缺换行就跳过 | 同样跳过 | 先截掉未以换行结束的部分，再追加 |

对照 [s09 的追加检查](/zh/s09/#source/s09/A/1/0/183)、[本章的每日读取](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1051-L1077)、[审计追加](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1234-L1256)与[事务日志追加](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1311-L1327)。最后两类会调用[截去残尾的函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L126-L146)。已完整提交的裁决行会保留。

本机特意拿两份临时的每日文件试过。一份去掉合法记录最后的换行，另一份在完整记录后加半个 JSON。两份都能先读到原来那一条，再往同一天写一条，下一次读都报 `MemoryCorruptionError`。两段文字粘成了有换行却无法解析的坏行。**能读回原来的事实，不代表在坏尾巴上续写也没事。**

换行也要认准。[分行函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L101-L105)把 CRLF 和单独的 CR 统一成 LF，再只按 LF 切开。测试在来源或证据字段里放入 `U+2028`、`U+2029` 和 `U+0085`，它们都留在 JSON 字符串里，没有被当成新记录的开头。

<a id="context"></a>

## 新会话拿到的版本，到底写在哪里？

<a class="step-link" href="#walk-A" data-jump="A04">读取当前工作区的长期笔记 · 看第 4 步 ↗</a>

现在沿原图右侧折线，再核一遍。上方的历史里可同时有 3.11 和 3.12。程序[按种类生成可读笔记](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1888-L1922)，只列生效的决策、约定、易错点，按内容和条目编号排序，附上次数和证据数。旧版、同分未决的新建议都不会沿这条线进入说明。

然后[拼接近期事实](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2274-L2296)。先排除所有带显式键的原始事实，再从余下的记录里取最后几条。程序[按记录时间字符串和事实编号排序](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1083-L1085)。默认取六条，`recent_limit` 为 0 或负数就不取。这里的「最近」指排序位置，没有规定几天后自动过期。

图里说的「有界注入」要看具体限制了什么。它限制了近期区的条数，没给整份长期笔记设置同样的六条上限，也没有给整段说明设置总字符上限。在这份实现中，即使只要几条，程序也会先读所有日志。若两部分都空，就返回 `(no workspace memory yet)`。

| 案例 | 新会话从工作区记忆读到什么 | 判断依据 |
|---|---|---|
| A | 3.12 | 唯一合格的新答案已经替换旧版 |
| B | 3.11 | 只有一个新证据编号 |
| C | 3.12 | 同分后由人选择，审核结束 |
| D | 3.11 | 提交时证据编号已变，原案仍开放 |
| E | 3.12 | 恢复完成，缺少的阶段已经补齐 |
| F | 暂无工作区记忆 | 完全照 A 写完甲，只改为打开空项目乙 |

F 没有删除甲的任何记录。把甲的一份事实日志原封不动复制进乙的临时目录，读取时还会得到 `MemoryScopeError`，因为文件中的工作区编号不符。这项核对能发现拿错了文件。它不负责限制操作系统上的文件访问权限。

注意表里只谈**工作区记忆段**。如果用户刚在聊天里说过「试试 3.13」，模型仍可能从这轮消息里看到它。不能用「模型提到了 3.13」倒推 3.13 已经入选长期笔记。

<a id="agent"></a>

## 助手刚写一条，什么时候能读回来？

[助手循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2375-L2427)先把用户的问题放入消息列表，每次请求模型都[重新组装系统说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2320-L2330)。其中有当前目录、工作区记忆和写入建议。适合记的是稳定决策、约定、容易再犯的错误或已完成的结果。招呼、猜测、敏感信息、整段工具输出都不该照搬进来。这是给模型的说明，写入函数只检查前面列过的字段，不能自行判断内容是否真实。

[给模型的工具](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2333-L2373)有两个。`write_memory` 接受内容、种类、重要度和可选的问题键。另一个 `bash` 可以执行系统命令。没有供模型直接裁决的 `resolve_conflict`，候选材料不能给自己授予选择权。

试一遍预设回答。助手先收到一个工具请求，要记下无键约定「提交前运行 ruff」，重要度 3。虽然这次模型替身把停止原因写作 `end_turn`，程序找到了 `tool_use` 块，仍会继续。

1. 第一次模型请求前，说明里没有这句约定。模型每次回答的上限设为 8,000 个 token，即模型计量文字的单位。
2. 程序按顺序处理工具请求。记忆工具只追加一条来源为 `model_tool` 的事实，返回新编号。多个结果按各自的调用编号配对，合并成一条用户消息。
3. 第二次组装说明，近期区已经出现那句话。替身只回答「收到」，即便停止原因写作 `tool_use`，只要没有工具请求块，循环也会把这次的文本块拼起来返回。实测共有两次模型替身调用、四条对话消息。

这里依据实际内容块决定是否继续，没有单独限制循环轮数。未知工具会得到一段错误文字。若记忆内容本身未通过校验，这段循环没有把 `ValueError` 转成工具结果。

[命令工具](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2429-L2447)只拦截几个固定片段，允许的命令会交给系统解释器，在当前目录等待最多 120 秒。超时返回错误，正常返回时合并标准输出与错误输出，去掉首尾空白后最多取 50,000 个字符，空内容有单独提示。本章没有完整接入 s04 的权限策略。本机实验只用预设的记忆工具请求，没有执行系统命令。

<a id="confirmation"></a>

## 日志写着「用户已确认」，就给它加一分吗？

设想一条重要度为 3 的约定。它只出现一次。默认需要 4 分才能单凭重要度首次进入长期笔记。如果确实由你明确确认过，能不能多算一分？

沿着[原章的第二张流程图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md#L303-L319)读。终端里输入 `/confirm convention 3 提交前运行 ruff`，[确认函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1034-L1046)先把事实写入每日文件，来源标为 `user_confirmed`，证据里标明本地终端用户。它再把这条完整记录放进当前记忆对象的 `_session_confirmed` 字典。

图里还有一条线从命令工具通往日志。即使某个程序把同样的来源字样写进文件，它也没有走过刚才写入内存的那一步。蒸馏时程序拿事实编号回到字典里找，还要比较**整条记录**。沿「是」那条线，首次入选时默认加 1，加分由策略决定，最终最多算 5 分。沿「否」那条线，就用原分。磁盘里的原始分数不改。

| 同一条 3 分约定从哪来 | 日志里的来源 | 默认能加分吗 |
|---|---|---|
| 当前对象刚处理过 `/confirm` | `user_confirmed` | 能，`/today` 会标 `confirmed=session` |
| 模型调用 `write_memory` | `model_tool` | 不能 |
| 文件里只写了确认字样 | `user_confirmed` | 不能 |
| 新建一个对象重读原来的确认 | `user_confirmed` | 不能，内存字典从空开始 |

改动内容，甚至只改来源、证据、时间、问题键或格式版本，都会使比较失败。重新打开后失去的是这次确认带来的加分，已经写好的长期笔记不会因此自动撤回。`/reset` 清的是对话消息，仍然使用原来的记忆对象。

加分只帮助[第一次过重要度门槛](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2016-L2027)。它不缩短 30 天等待时间，也不帮助替换已有答案、给同分候选排序或做人工裁决。普通 `/confirm` 本身没有问题键参数。上游还[专门给测试注入一个带键写入入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s10_confirmed_weight_adversarial.py#L106-L148)，把普通重复门槛调为 3。两条 3 分新证据即使有一条获得确认，也无法靠加分通过替代时的普通门槛。

[原章的确认演示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2467-L2499)在单独的临时项目里写三条无键的 3 分决策，只把观察时刻移到 40 天后。主张普通 JSON 文件的记录来自模型推断，主张 SQLite WAL 的经过确认，主张 Redis 的只有确认字样。实测采纳一条、新建一条、跳过两条。只有 SQLite WAL 进入长期笔记。重建对象后，真的和只写了标签的都查不到确认凭据。

还记得开头的两条路吗？另一次本机对照只把三条决策简写为 JSON、SQLite、Redis。三者都还在近期区，SQLite 又在长期区出现了一次。**没有得到加分，与模型能否在近期区看到它，是两件事。** 若其他程序已有写文件的权限，仍可能改动重要度等字段。这套确认办法只解决加分归属。

<a id="evidence"></a>

## 怎样核对，看到了什么才算验证过？

原章有三个容易混在一起的入口。以下结论来自固定版 `8f74e678` 的独立教学代码。

- [共享导览](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/mini_workbuddy/chapter_demo.py#L112-L129)在载入模型库之前就能接走 `--demo`。本机看到章节说明和材料提示，随后退出。它没有验证事务恢复。`--eval` 则是另一条模型评估路径。
- [普通终端](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2502-L2538)先创建工作区和助手。助手会[检查模型名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2308-L2318)。输入 `/memory` 看长期笔记，`/today` 看今天的事实，`/logs` 看文件和条数，`/distill` 才真正筛选。报告里的 `updated` 表示合并证据的条目数，`queued` 只数新建案件，另有待审编号。空行跳过，输入 `q`、`quit`、`exit` 或遇到输入结束、中断就退出。
- [终端里的确认演示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2581-L2605)先匹配 `/confirm-demo`，再处理普通 `/confirm`。前者的演示函数不请求模型，试验项目会随临时目录清理。它若报错，终端还能接着处理下一句。进入这个终端之前仍然要完成上面的初始化。只想验证确认策略，可以直接看离线测试里的函数调用。

本机在隔离的临时目录核对了 67 项上游用例。模型库与配置加载用离线替身，未联网、未执行命令工具。5 项涉及另起 Python 进程的终端测试，改用同一进程内的独立入口运行，共调用 7 次。因此没有验证真实子进程启动和真实模型答复。

| 上游测试 | 用例数 | 建议重点看 |
|---|---|---|
| [项目记忆](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_workspace_memory.py#L96-L1058) | 33 | 项目隔离、替换失败、冲突刷新、保持现状、旧版迁移、错误状态与重试 |
| [确认演示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s10_confirm_demo.py#L57-L188) | 8 | 输出、连续两次演示、异常清理、普通确认与退出 |
| [确认分值](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s10_confirmed_weight.py#L58-L144)和[对照测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s10_confirmed_weight_adversarial.py#L46-L148) | 16 | 有人改动记录或重新打开对象后，还能不能得到加分 |
| [日志字段](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_jsonl_unicode_line_separators.py#L122-L152)与[分行边界](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_jsonl_unicode_line_separators_adversarial.py#L38-L74) | 10 | 本章相关的特殊字符、混合换行、转义文字和未写完的最后一行 |

恢复测试[逐个制造八种中断](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_workspace_memory.py#L456-L530)。五种在每次写完阶段记录之后，三种在写好修订、案件、审计的内容却还未标记进度时。另有[修订文件已换、可读笔记还没换](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_workspace_memory.py#L531-L565)的实验。案例 A 到 F 则是沿用原图版本号另设的本机输入。文件变化、返回值和异常来自实测，逐句拆解的比较过程依据源码，未模拟真实断电或多进程抢写。

深入读代码时，还可以用原图底部的要求检查三类文件。

1. [长期条目](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1792-L1887)读取时要核对工作区和格式版本。每日事实和修订历史接受 v1、v2。旧的无键条目按第 1 版生效条目读取，不推测它归属哪个问题。下一次实际保存修订历史时写成 v2，不会为此改写旧日志。编号不能重复，次数要和不同证据数一致。每个有键的修订链只有一个生效版本，前后链接要互相指回，版号相邻，不能跨键。
2. [冲突快照](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L671-L751)要核对候选编号与顺序、证据集合、指纹和结案字段。每个问题至多一个待审案。案件、审计和事务使用各自的格式版本 1。多个生效版本、缺失的前后链接、重复的审计事件编号都不能靠「挑最后一条」解决。
3. [事务日志](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L1329-L1428)中，同一次事务的阶段必须是完整顺序从头开始的一段。假如只写了准备和结案两行，中间缺了一步，即使最后看起来有结果也必须停下检查。

<a id="challenge"></a>

## 独立挑战　多一条支持旧版的证据，结果会翻转吗？

先别看答案。重新做 A。第 1 版仍然是 1 月 1 日的 3.11，准备换成 3.12 的两条证据仍是 1 月 10 日、11 日。现在只加一条支持 **3.11** 的记录，时间恰好也是 1 月 11 日中午，编号不同，重要度 4。所有材料都已够旧。

请写出第二次蒸馏先合并哪条证据、谁的 `last_seen` 变化、报告里的 `updated`、`stale` 和 `superseded` 各是多少。最后写下助手能读到的版本。指出一个能防止程序把「相等」当成「更晚」的断言。

**换个条件。** 在刚才的结果上，再追加一条 1 月 12 日中午支持 3.12 的新证据，重新蒸馏。上次被判过时的两条还算数吗？这次 `eligible` 是 1 还是 3？

<details>
<summary>写下两个版本号，再核对本机结果</summary>

[先合并支持现行答案的证据](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2109-L2126)，所以 3.11 的 `last_seen` 推到了 1 月 11 日中午。3.12 那两条中最新的时间和它相等。[判断用的是小于或等于](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/code.py#L2163-L2169)，两条都算过时。`updated=1`、`stale=2`、`superseded=0`，助手仍读到 3.11。要求 `stale == 2` 就能抓住把相等放过去的错误。

新来一条后，3.12 这一组最新的时间变为 1 月 12 日。前两条从未被修订历史采纳，编号仍然可以参与分组。程序用组内最新时间判断整组是否过关。实测 `eligible=3`、`superseded=1`，新答案是 3.12。

</details>

[原章四道练习](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md#L368-L373)还可以用来检查设计上的空白。

1. 如果希望重启后仍能认出用户确认，可考虑让独立服务为确认记录签名。说明操作系统怎样限制命令工具读取签名材料或冒充授权者。
2. 如果有两个人同时审核，给每个工作区设计有期限的独占权限。让两边同时提交，检查两个操作能否同时写下准备记录，过期的那一方能否继续写。
3. 若有几年的日志，怎样从最新日期倒着读，只取足够多的无键事实，同时保留原来的排序和同时间的编号顺序？
4. 为什么确认暂存在对象里？假设把同一份确认记录换成另一个同权限程序也能写的文件，它还能证明是谁确认的吗？

<a id="next"></a>

## 只属于项目的约定，和换个项目也想沿用的偏好

![三层记忆原图。上层是云端画像、历史召回和同步，中层是个人偏好与身份，下层是每个项目自己的事实和长期笔记。](/s10/three-layer-memory.svg)

[英文三层图](/s10/three-layer-memory-en.svg)

这次从下向上看。橙色的第 3 层就是本章。每日日志保留证据，程序按规则整理出 `MEMORY.md`。图上「按项目隔离」的箭头提醒你，甲用哪个 Python 版本、笔记该保留哪两条路径，都不应悄悄搬到乙。

绿色的第 2 层用来存跨项目偏好和身份资料。比如「请用中文回答」，这句话在乙也可能有用。图里列出了 `~/.workbuddy/MEMORY.md`、身份资料 persona、identity、user、首次引导 bootstrap，还写有 Edit 工具直接写入、每会话 4,000 字符。这些是原图的设计说明。下一章的[教学存储](/zh/s11/#source/s11/A/1/0/363)另用按用户编号区分的目录，保存个人资料和偏好，再生成可读笔记。别把图里的路径或限额套到本章。

蓝色第 1 层画的是云端生成的用户画像、服务端按相关性排序的历史召回，以及通过远程调用 RPC 分通道同步。图中用 `~/.workbuddy/memory/*.md` 标注画像，用向下箭头说明会话启动时自动加入只读的 `<memory>` 段或通过 RPC 取回信息。这一层留给 s12。图中两条箭头都不意味着把整份项目日志自动上传。

本机把甲的路径约定留在甲，另用下一章的本地教学类给一位虚构用户单独存下「请用中文回答」，偏好键取 `response.language`。保持用户编号和用户存储目录不变，从甲和乙分别读取，用户说明里两次都有这句偏好，都没有甲的路径约定。

[下一章，用户记忆怎样跨项目生效](/zh/s11/)会继续问，用户又说了一次同样的偏好，是旧请求重试，还是一次新的确认？如果用户想改掉或撤回它，该由谁更新？

[本章完整源码](/s10/code.py) · [上游中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md) · [上游英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.en.md) · [独立教学项目说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)