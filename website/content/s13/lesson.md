

## 那两条 README 路径为什么都要留？

小林找到了对读笔记。[上一章](/zh/s12/)的搜索结果给了他一条线索，出处是 `transcript:sess_0001:1`。他还想看当时的原话。终端只显示工具回信开头的 150 个字符，交给模型的那份却是完整的。现在换一个工具，让它把整份记录找出来。假如记录有几万字，模型还会拿到全文吗？

为了看清哪一步会把原话藏起来，我们给小林做一份只有四行的假记录。先看第三行。

> 记录
>
> 甲甲甲……（共 10,000 个甲）
>
> 为方便复核，保留两条相对路径
>
> 乙乙乙……（补足到全文 30,000 个字符）

括号和省略号只用来说明长度。行间各放一个换行符，最后一行末尾没有换行。现在请你在图里选 A，再选 B。工具都叫 `bash`，B 只在**第四行末尾**多写了一个「乙」。试着预测，哪一次模型可以直接回答小林？

我们在本机给同一段[代理循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2406-L2473)换上固定的工具输出，让模拟模型请求一次工具就停下来。全程没有执行 Shell 命令，也没有查询小林的真实记录。判断依据是第二次交给模型的消息里有没有那句原话。接下来每一步都可以沿着文件、消息和引用分别核对。

<a id="threshold"></a>

## 先看工具名，再数长度

<a class="step-link" href="#walk-A" data-jump="A01">接收四行工具结果 · 看第 1 步 ↗</a>

在 A 里，三个换行各占一个字节，其他汉字各占三个字节。合起来是 89,994 字节。这个数比 50 × 1,024 大得多。假如一律按 50 KiB 判断，这次一定会看到新文件。打开临时目录，却找不到它。小林要找的那句原话还在工具回信里。

回到[决定是否写文件的两行判断](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1599-L1607)。当工具恰好叫 `bash`，程序就数 Python 字符。超过 30,000 个才写文件。等于 30,000 的 A 走右边的蓝框，全文直接进入本轮上下文，也就是模型接下来能读到的材料。这一步不会自动写入长期记忆。

B 有 30,001 个字符，走左边的绿框。程序把完整输出单独存起来，把能找回它的说明和一小段原文放进回信。这种做法叫**工具输出外部化**。原话没有丢，只是这一轮模型看不到它了。

再选 C。恢复 A 的四行原文，只把工具名改成 `search`。这次程序按 UTF-8 编码后的字节数比较，89,994 大于 51,200，原文也会单独存放。给这条分支换上纯英文小写字母，51,200 字节仍然直传，51,201 字节才越过门槛，此时还没检查摘要。通过 MCP 等协议接入的工具即使返回结构化文本，也要留意这里数的单位。

原章架构示例把两道门槛写作环境变量 `BASH_MAX_OUTPUT_LENGTH` 和 `CODEBUDDY_TOOL_RESULT_THRESHOLD_KB`。这份[离线教学代码用的是常量](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L81-L89)，第二个叫 `TOOL_RESULT_THRESHOLD_KB`。单改同名环境变量不会改变这里的判断。直接调用 [externalize](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2264-L2298) 也不会替你再测一次长度。决定要不要外置的是它的调用方。

<a id="save"></a>

## 文件还没写，程序先检查什么？

<a class="step-link" href="#walk-B" data-jump="B03">统计行数和字符数，摘取首行 · 看第 3 步 ↗</a>

沿着 B 往前走。程序想给将来找这份记录的人留一句提示。它数换行，找到第一条非空行，折叠多余空白，再拼上工具名和长度。[自动生成的摘要](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1639-L1662)是这样的。

> bash output: 4 line(s), 30001 characters; starts with: 记录

小林从中能看出这是四行记录，仍然不知道两条路径为什么要留。只有一个文件名，连值不值得打开都很难判断。可把整段日志抄进摘要，又会把问题带回来。因此程序要求最终摘要有内容，且最多 240 个字符。

试试另一个输入，把四行换成一整行 30,001 个 `a`。它过了长度门槛，目录却还是空的。自动摘要先把首行缩到 240 个字符，再加前面的工具名和统计数字，**拼完超限**。程序在写文件前就报了 `ValueError`。稍后给它传一条短摘要「一行 ASCII」，再观察预览。

B 的摘要通过了。程序在会话目录下的 `tool-results/` 里[独占创建新文件](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1609-L1637)，从 `tool_result_001.txt` 开始编号。重启后即使计数器回到零，已经存在的名字也会跳过。否则小林昨天记下的文件名，今天可能已指向别人的输出。写入 UTF-8 全文后，程序刷新缓冲区，调用 `fsync` 等待文件落盘。这里约定写完不再覆盖，仍需防备有人从外面改动文件。

原章举的桌面目录是 `~/.workbuddy/projects/<workspace-hash>/<session-id>/tool-results/`，先分工作区，再分会话。这次用独立临时目录模拟会话 `note`。生成的[来源编号](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1664-L1699)是 `artifact:note:tool_result_001.txt:fca6afe0f303`。从左到右可以读出来源类型、会话、文件名和内容校验值的开头。最后 12 位便于认出这份文件，核验全文还得用完整的 SHA-256。

<a id="preview"></a>

## 第三行落在了哪两个片段之间？

<a class="step-link" href="#walk-B" data-jump="B05">按字节分别取头尾 · 看第 5 步 ↗</a>

把 B 的文件和回信并排看。回信最上面是来源编号、摘要、工具名、完整的 SHA-256 和路径。这些信息连同预览叫作**上下文指针**。文件仍有四行，共 89,997 字节。回信还给原文留了多少位置？

[程序从两端切片](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1700-L1738)。开头留 6,144 字节，常能看到命令、环境和第一批结果。结尾留 24,576 字节，常能看到错误汇总、退出状态、统计和结论。中间往往是重复日志。小林偏偏要找中间那一句。

第一行的「记录」和换行用了 7 字节。开头还装得下 2,045 个完整的甲，多出来的两个字节拼不成下一个甲，解码时舍去。末尾正好能放 8,192 个乙。于是预览一共保留 3 + 2,045 + 8,192 个字符，中间省了 **19,761 个字符**，包括第三行。模型看见省略数量和完整路径，可以再发起读取。

原章用简化的 JavaScript 字符串切片说明首尾策略。照着字符数取 6,144 个汉字，会超出这里给开头的字节预算。另一个容易漏掉的细节是尾段起点不能早于头段终点。给那串 `a` 传短摘要后，开头取 6,144 个，末尾只取剩下的 23,857 个，重叠部分不会重复出现。省略了零个字符，加上标题和路径，本次回信反而有 30,535 个字符。目录长度变了，这个数也会变。

C 又不同。它只带开头 2,048 **个字符**和一句按需读取的提示。也就是「记录」、换行和 2,045 个甲，一个乙都没有。此例恰好和 B 的开头一样长。换成单字节文本，就能看出这两把尺子的差别。

<a id="readback"></a>

## 只想看第三行，为什么还要核对第四行？

<a class="step-link" href="#walk-B" data-jump="B08">先核对路径和全文校验值 · 看第 8 步 ↗</a>

在 B 里，拿着程序保存的引用，调用 `read_artifact(ref, offset=2, limit=1)`。跳过两行，取一行。程序返回的行号从 1 开始。

> [reading tool_result_001.txt, lines 3-3 of 4]
>
> 为方便复核，保留两条相对路径

现在我们在本机找到了答案。模型要读到这行，程序还得把读取结果交还给它。上面的独立核查没有替模型多跑一轮。[原版循环的 Read 分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2434-L2455)演示了怎样读最近一次外置的文件、怎样回填。真实任务有多份证据时，还需要明确选中哪一份。

换到 D。保存引用后，把磁盘第四行的第一个乙改成丙，字节数不变。第三行依然一字不差。这次同样的读取却报 `ArtifactIntegrityError`。因为[带引用的读取](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1784-L1807)先检查路径属于本次会话，再按完整文件核对校验值，最后才挑行。它承诺第三行来自当初保存的那份记录。整份记录变了，这个承诺就无法兑现。

同一份改过的文件，旧接口 [read_from_disk](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1740-L1783) 还能读出那句原话。它也要求解析后的文件直接位于会话的工具目录里，却没有原来的校验值可比。能读到字和能证实出处是两件事。

两个接口默认从头取至多 2,000 行。负的偏移量和零行上限都会报错。B 中改取第四行，明明只读一行，仍会得到 19,982 个字符。程序内部也要先读全文。限制返回行数能缩短许多回信，不能保证内存用量或模型输入一定够小。

<a id="map-file"></a>

## 从图上跟一遍原文的去向

[中文原图](/s13/output-externalization.svg) · [英文原图](/s13/output-externalization-en.svg)

先看图中部靠下的两个阈值框。A 留在右边，B 才把原文写到右上角的绿色磁盘区。图中举的是 `tool-results/abc123.txt`。开头三行依次在读 `/src/app.py`、导入 `os, sys`、定义 `main()`，省略号后还有内容。图里的「30KB+」表示这里放得下完整输出。B 用的是编号文件，实际门槛按字符算。

左上角的蓝框是模型眼前的材料。它能马上读来源、摘要、路径和首尾预览。图上约 30 KB 是两段正文的大致预算，标题也占位置。要看第三行，就要从磁盘取回片段。原图的黄色虚线朝右，标着 Read 请求，蓝色虚线朝左，标着写盘。若跟着正文流向看，写盘是原文到右边，读回是所选片段回左边，别把箭头当成数据方向。可以把上下文想成容量有限、访问快、代价高的内存，把便宜些、访问慢些的磁盘想成交换区。指针像页表条目，Read 像处理缺页中断，缺哪页才取哪页。这里是程序显式调用工具，磁盘也有容量和保存期限。

原章另举了后台命令 `run_in_background=true` 持续追加、用 `TaskOutput` 查看最新输出的例子。那种文件还在变化。刚才的 D 恰好说明，要保留可核验的证据，就得给某一刻的内容单独留一份快照。

<a id="memory"></a>

## 如果下周还要复核，该记住什么？

<a class="step-link" href="#walk-B" data-jump="B07">把文件引用转成记忆引用 · 看第 7 步 ↗</a>

沿着原图中间一排，从绿框读到蓝框，再读到黄框。第一格的文件叫 **Artifact**，它保管全文。第二格 [ArtifactReference](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L315-L379) 记录路径、大小、来源、生成时间、摘要和校验值，程序可以据此生成不同用途的材料。送给模型的指针带首尾预览。交给记忆系统的那一份会再缩短。

调用 `for_memory()`，得到 `ArtifactMemoryReference`。展开后只有 `summary`、`artifact_path`、`content_sha256`、`source_tool` 和 `source`。它保留检索需要的提示和出处，不再带预览或完整正文。把预览照抄进项目笔记或用户偏好，会让每次召回都多带一大段日志，还可能带回敏感片段。摘要本身也可能引用真实首行，入库前仍须检查。

生成这份引用不代表已经把它写进记忆库。A 到 D 都没有发布长期记忆。下面另外做三次离线实验，用同样的 B 原文和模拟的记忆库回答一个更难的问题。会话结束了，工作区笔记和个人笔记却都可能引用这份文件。**什么时候能删掉它？**

<a id="claim"></a>

## 原文件能不能删，谁说了算？

<a class="step-link" href="#walk-E" data-jump="E01">从记忆引用生成无路径的声明 · 看第 1 步 ↗</a>

小林的两本笔记要用同一份证据。由管理笔记的程序统计引用数，再把记忆引用变成[保留声明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L381-L437)。声明只带来源编号、完整校验值、正整数引用数和可选的截止时间。引用数由可信的记忆系统提供。模型说「我用完了」不会改变它。带截止时间的一份声明也叫租约。

仔细看，声明里连路径都没有。记忆里虽然留了 `artifact_path`，清理程序却不能照着这个字符串去删文件。它得[拆开来源编号](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L178-L216)，用自己管理的会话目录找回文件，再核对所属会话、文件名和完整校验值。否则一条写错的笔记就可能让无关文件遭殃。

看原图最下面三格。先登记谁打算引用文件，重启后再查还有哪些引用需要保护，最后才轮到清理。E、F、G 直接拿 B 的四行原文分别创建文件，模拟的检查时刻是 2027 年 1 月 1 日零点，统一用 UTC。文件刚好满一天，笔记引用数为 2，声明在前一天 23 点到期。三次都没有再把内容送给模型。先把时间拨回十二小时前，看看当时究竟写进了什么。

<a id="publish"></a>

## 记忆库迟迟没有回信，可以再写一次吗？

<a class="step-link" href="#walk-E" data-jump="E02">核验文件并登记 notes-1 · 看第 2 步 ↗</a>

假如先让笔记指向文件，稍后才登记该保护它，程序恰好在两步之间退出。重开后，清理程序看不到保护记录，就有机会把小林已经在用的文件删掉。

所以 [publish_reference](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1401-L1431) 先给这次发布取一个稳定编号 `notes-1`。这个编号标识一次写笔记的意图，和标识文件的来源编号各有用途。程序在锁内核对原件，把这笔事务登记为 `PREPARED`，等日志落盘后才调用真正写笔记的函数。三次实验都在进入这个函数时查了一遍，日志里已经有 `notes-1`。

正常情况下，写入函数成功返回就得表示记忆引用已经持久保存。这时才确认 `COMMITTED`，按原租约保护。后来小林删除引用，也要等记忆库确实删完再[释放租约](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1433-L1473)，记作 `RELEASED`。删除过程中报错，已确认的保护就还在。

E 的写入函数超时了。可能根本没写，也可能已经存好，只有回信没到。程序不替它下结论。换到 F，记忆库在发起任何写入之前就明确拒绝，保证没有在途写入，抛出 `ArtifactPublicationRejected`。这才可以立刻把事务记为 `ABORTED`。如果把所有异常都翻译成「拒绝」，就会把 E 错当成 F。

重试时仍带 `notes-1` 会怎样？三次实测都拒绝调用第二遍写入函数。已经确认过的不能重复写，没确认的也得先问记忆库。换个新编号重发，会绕过这层防重复保护。

<a id="recover"></a>

## 重开日志，为什么过期的 E 还在？

<a class="step-link" href="#walk-E" data-jump="E04">从事件恢复当前声明 · 看第 4 步 ↗</a>

每条租约事件都在会话的 `retention-leases.jsonl` 里占一行。[写日志](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L946-L1005)时带上格式版本、序号、会话、事务编号、时间、阶段、意图校验值和前一条记录的校验值。写完要同步到磁盘。重开时，[逐行校验再按事务归并](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L783-L945)。乱序、记录损坏或不合法的阶段变化都不能当成「没有活跃引用」。

这里的行以换行字节 LF（即 `\n`）结束。内容里即使出现 Unicode 行分隔符，也不能凭空多出一条事件。另做一个小实验，只去掉最后一条记录末尾的 LF，里面的 JSON 依然完整。重开时这条记录仍被视作没写完。下次追加之前，程序会先[丢弃未完成的尾巴](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L261-L276)。这和吞掉一条已经写完却校验失败的记录有本质区别。

现在看[重启后的声明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1474-L1538)。F 已经终止，列表为空。E 和 G 各自还有一笔待确认的 `notes-1`，引用数仍是 2，截止时间却成了空值。因为悬而未决的发布暂时要**一直保留**。同一文件的多笔保护按完整校验值等信息合并。已确认的租约才照常看期限，不能让它顺带取消另一笔尚未查清的保护。

<a id="fence"></a>

## 查不到笔记，还差哪一步？

<a class="step-link" href="#walk-E" data-jump="E05">请记忆库核实发布结果 · 看第 5 步 ↗</a>

在 E，管理笔记的一方仍然回答「不知道」。结果记为 `pending_unknown`。在 G，它查到这个编号从未发布。假如旧请求正堵在路上，等文件删完才抵达，那条迟来的笔记仍然会指向空处。

G 多做的事叫**封存**。把记忆库想成掌握这笔写入的登记处。它在核对期间挡住同编号的新变化，提供当前版本号。只有版本仍然相同，才写下一条永久拒绝此编号的记录，把版本推进到 1。这个「比较版本再写入」的操作叫 CAS。封存成功后，程序才给租约日志追加 `ABORTED`。实验里随后到达的旧请求确实被模拟登记处拒绝了。

如果恰好在两次落盘之间退出，日志里还有 `PREPARED`，文件依然受保护。重启后记忆库能证明已经封存，就能直接补完终止记录。反过来先终止再封存，就又有了先删文件、后到笔记的危险间隙。

沿着[对账函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1210-L1344)还可以查到其他回答。

- 已发布时，来源编号和完整校验值都吻合才确认，沿用原租约。身份对不上就记 `pending_conflict`，继续保护。
- 结果未知时保留 E 的状态。查到未发布但尚未封存，就按 G 的顺序处理。封存前版本变了，记 `pending_stale`，留到下次重新查。已经封存的无需再封一次。
- [批量对账](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1345-L1362)只看开始时的待办快照。后来才登记的留到下一轮。两边同时处理同一笔，最多追加一条终态事件。后来者得到 `already_committed`、`already_aborted` 或 `already_released`。F 的待办列表为空，单查 F 和再次查 G 都得到 `already_aborted`。

[对账报告](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L701-L738)可交给审计程序，留下事务编号、状态、原因和版本等信息，不抄笔记内容、物理路径或凭据。这里用的是测试替身。实际的 `ArtifactReferenceOwner` 必须在真正控制写入的位置提供这种排他保证。追加文件、SQLite 事务、远端数据库行版本和对象存储的 ETag 各有做法。只在客户端连续查两次版本，拦不住第三次变化。

<a id="cleanup"></a>

## 清理计划上写着「可删」，执行时还能改吗？

<a class="step-link" href="#walk-E" data-jump="E06">查当前保护和文件快照 · 看第 6 步 ↗</a>

把三份结果放回同一时刻。按[默认策略](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L439-L460)，无保护文件等待 86,400 秒，平时只预演。实验明确把 `dry_run` 设为 `False`，只在临时目录执行。提前一秒查 F 和 G，都是 `retained_recent`。到了零点，E 仍有待确认的保护，结果是 `retained_referenced`。F 和 G 才成为 `planned_delete`。在 E 试着断言「已经过期，应当能删」，实测断言失败。

第一步[做计划](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1853-L2029)。只读扫描，分块计算完整校验值，记下文件大小、修改时间、设备号和文件编号。每个文件都要有去向。超过本轮删除上限的留到以后，记 `retained_limit`。不认识的文件、目录或符号链接保留或拒绝处理，记 `retained_unknown` 或 `denied`。声明和内容冲突记 `retained_corrupt`。有人在用、文件却已不在，记 `missing_referenced`，这次要追查的是悬空引用。

第二步[执行计划](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2032-L2177)。只看拟删的文件，再查一次当前声明，重验归属、文件类型、快照和校验值。已经不在就报告 `already_missing`，检查间发生变化可报 `race_detected`，有疑问都停下。只有实际删除成功才记 `deleted`。实验结束时，E 仍可读，F 和 G 的原文件都已删除。

再试一次。这回让程序先列好待删清单，再给其中一份文件补上一笔待发布的引用。执行结果变成 `retained_referenced`。原来计划只是说明当时的情况，不能替代动手时的核查。

[使用日志的清理入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2190-L2262)与登记引用共用一把排他锁。谁先登记，清理方就能看到谁。清理先拿到锁，会一直持有到复查和删除完成，后来登记的人找不到原件也就不能发布。已有持久日志的会话会拒绝绕过日志、只传一组手写声明的旧入口。恢复、清理计划和报告都不靠外部传入的物理路径指定删除目标。跨主机工作时，单机的协作锁管不了别的机器，还得靠存储端版本约束、条件删除或事务。

<a id="demo"></a>

## 换成两万条 TODO，还能找到藏在中间的两条吗？

回到小林最初的问题。这次上游演示把四行记录换成 [20,000 行模拟搜索结果](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2305-L2339)。在固定版本的上游仓库根目录，具备教学依赖后，可以运行 `python s13_output_externalization/code.py`。默认入口用脚本模拟模型和工具，不需要 API Key。加 `--demo` 看到的是本章学习导览。

先看 `[externalize]`。本次原文有 1,057,798 字节，约 1,033 KiB。回信约 30.7 KiB，日志显示节省 97.0%。原章举过 1.3 MB 变成 2 KB、节省 99.8% 的示意数字。这里用的是首尾预览，日志大小按字节除以 1,024，节省比例则按[字符数之比](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2288-L2298)计算。

再看 `[page-fault]`。从偏移 15,998 处取五行，屏幕上对应第 15,999 到 16,003 行。其中两条来自 `src/critical.py`，源码第 42 行提醒发布前修复安全问题，第 88 行要求校验用户输入。搜索结果的行号和被搜索文件的行号别混在一起。[模拟模型](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2340-L2405)已经写好了调用和回答。演示证明这五行可以取回，并不能证明模型自己猜到了该读哪五行。

[交互入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L2480-L2537)用 `--interactive`。依次试 `read 0 2`、`small`、`large`、`read 15998 5`、`summary`、`q`。还没有文件时会提示先运行大例子。小例子只显示两条结果。大例子会生成文件，终端只展示部分指针。读取五行后，查汇总能核对外置次数和指针长度。两次运行的临时路径长度可能不同。

默认演示最终把上下文粗估为 8,044 个 token，也就是模型处理文本时计数的单位。那份原始搜索结果单独就约 264,449 个。这里用[字符数粗估](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/code.py#L1551-L1576)，没有调用实际分词器。拿 128K token 约合 500 KB 英文文本作直觉参考，别把它当成适用于中文和所有模型的换算公式。

<a id="practice"></a>

## 给小林再出三道题

**第一题。** 第三行已经核对过，后来只改了第四行。旧接口仍能读出原话，可以拿它当作原证据吗？

先拿 B 和 D 对照。改动后的内容可能仍有用，但旧引用承诺的是整份文件。要作为新材料引用，就重新确认来源和版本。要引用当初那份，就找回能通过原校验的副本。

**第二题。** E 和 G 都超时，年龄又相同。若记忆库只给了一次空查询，选哪条清理路径？

先按 E 保留。要走 G，必须证明未发布并封住迟到写入。自愿实践时，可以在隔离的测试库里让旧写入停在提交前，用行版本或对象版本实现保留接口。完成封存后再放行旧写入，检查它是否被拒绝。再在封存之后、终止之前重开日志，检查能否安全收尾。

**第三题。** 如果不知道关键句在第三行，或它落在第 40,000 行，怎样减少来回试读？

可以在保存时同时记录命中关键词的行号，或给每个分块做索引。给两批等大的输入各留 30 KB，一批放随机字符，一批放每行都重要的 JSON。预测哪种预览更有用，再比较能否找回关键行、漏了哪些、读回多少字节。当前程序按大小判断，还没有测量信息密度。使用关键词也要留一条回到原文的路，避免规则没命中就失去证据。

<a id="next"></a>

## 每次都只放预览，五十轮后呢？

一句 `grep -r TODO` 可能返回几百 KB，甚至 50 MB。测试日志可能有 20 MB，直接显示大文件可能有 100 MB。把它们全部塞进下一次请求，第一轮就可能超出模型窗口，任务随之中断。先在入口挡住大结果，马上就能省下大部分空间。长度判断和文件写入也不需要像用小模型挑记忆那样设计提示、调用模型、再解析 JSON。真正费心的是小林日后还要复核，证据就得一直找得到。

原章把管理上下文的办法分成三层。可以从同一次任务里看它们怎样接力。

- 进入模型之前，先把大结果另存，按需加载工具说明，把长任务转到后台，让子代理用自己的上下文。后两者像异步读写和进程隔离。
- 已经放进去的消息逐渐积累，就要压缩，类似回收有限的内存。原章框图列出发消息前的 10% 和自动压缩的 70% 至 92% 作为架构示意，也把会话回放上限举作 1,000 条。这些数字没有在本章执行。
- 跨会话保留的内容像文件系统，分到工作区的追加日志、用户的 `MEMORY.md` 偏好和云端画像与检索中。以后按需召回。

原章框图和部分说明沿用了旧课号。按当前目录，工具按需加载看 s03，记忆选择看 s08，三类记忆看 s10 到 s12。这里的入口控制是 s13，紧接着的压缩是 s14。即使每次大回信只留约 30 KB，五十次也会累积，何况还有提问、回答和读回的原文。

最后做一次跨章核查。给 s14 指定可信目录和 B 的来源编号，它能找到原文件，先返回 2,000 个字符，仍看不到第三行。C 也能找到，D 报内容损坏，F 和 G 则报告文件缺失。再把 B 的编号放在另造的一条长回信末尾，前面放 20,000 个甲。给调用和结果配上同一个编号 `u1`，用 s14 的工具结果截断函数处理。估算只省了 11 个 token，出处却从这条消息里消失了。单独拿保存好的来源编号去查，文件依然存在。

小林现在能解释为什么要把出处单独保存了。换成更新部署文档的对话，已经确认数据存储，还没做回滚测试。长对话被压缩后，这两件事还能分清吗？如果生成摘要失败，原记录还在吗？[下一章，沿着四层压缩逐步核对](/zh/s14/)。

[本章完整源码](/s13/code.py) · [上游中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/README.md) · [上游英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s13_output_externalization/README.en.md) · [独立教学项目说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)