

## 凌晨三点的周报

[上一章](/zh/s22/)的调度器发出文字请求，模型返回内容，程序把运行状态记为 `success`。第二天，同事问小林「这份周报读了哪份数据？只读了我允许的文件吗？」

只查那行状态，答不上来。上章那次请求压根没带读文件工具。假如现在给助手接上读取工具，小林希望在它动手前划清范围，动手后还能查清经过。

原章把问题推得更远。假设凌晨三点的任务改了十个文件，早上发现其中一个坏了。只留一句「任务完成」，你连哪一步碰过它都不知道。只加一份事后记录，又来不及阻止一次范围不明的清理。

我们先把问题缩小到一次读取。看完 A 和 B，你要能找出**第一次决定能不能继续的那一步**。再看 C 到 H，试着用日志还原发生了什么，标出仍然缺的证据。

<a id="question"></a>

## 第一个留下记录的是谁？

<a class="step-link" href="#walk-A" data-jump="A01">先记 user_input，问题原文另进内存 · 看第 1 步 ↗</a>

> 核对周报所用的四季数据。

在 A 中，终端[先记下这句话](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L471-L475)，动作名是 `user_input`，结果是 `received`。审计文件里最多保留问题的前 200 个字符。内存里的消息却带着去掉两端空白后的整句。第一行记录只能说明程序收到请求。

[模型接口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L364-L375)拿到系统提示、消息和工具说明，生成上限为 8,000 个 token。程序把返回的内容块留在内存。如果没有要求使用工具，循环就返回。切到 G 可以看到这一条短路。最后一行是 `agent_response`，结果为 `completed`，没有工具请求，也没有读取结果。

回到 A。预设回信里有一个 `bash` 工具请求，命令文本是 `cat data.json`。先把它读成「想查看这一份数据」。此刻还有一个问题没回答。**想读的这个位置，应用允许读吗？**

本章推演依据上游脚本在临时目录中的实测。模型只返回预先写好的内容，执行命令的位置由计数器接手。四季数字也是合成回执。没有执行工具命令、读取实际报表或连接服务。跟着推演就能做完整对照。

<a id="classify"></a>

## 看到绿色的 SAFE，先别翻到结果

<a class="step-link" href="#walk-A" data-jump="A03">按规则给命令文本分类 · 看第 3 步 ↗</a>

把 A 和 B 都停在「命令分类」。它们都显示 `SAFE`。为什么？

[分类函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L216-L249)先去掉命令两端空白，从上到下检查，第一次命中就返回。

1. 命中禁止模式，标为 `BLOCKED`。这一组涉及高危删除、提权、关机、重启、格式化和块设备复制等操作。
2. 同时出现个人区域名称和删除或移动相关字样，标为 `HIGH_RISK`。代码检查桌面、下载和文稿三个区域，即 `Desktop`、`Downloads`、`Documents`。
3. 命中一般删除、移走、改名、截短或覆盖等模式，标为 `DESTRUCTIVE`。
4. 第一项单词在只读命令名单内，标为 `SAFE`。这里包括列目录、读内容、取开头或末尾、查找、输出、查看位置、计数、排序、去重、比较和查询文件信息。
5. 其余文本标为 `UNKNOWN`。

[终端给标签上色](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L377-L386)。前三类是红色，`SAFE` 是绿色，未知或提醒用黄色。原文简化例子还会把部分改动归为 `CAUTION`。实际分类函数没有返回这个值，后面的检查函数会把它写在理由里。

A 和 B 的第一个词都是 `cat`。它们在这一步拿到的颜色相同，目标却不同。

<a id="gate"></a>

## 换个目标，第一次分歧发生在哪里？

<a class="step-link" href="#walk-A" data-jump="A04">再次分类并检查禁读路径 · 看第 4 步 ↗</a>

实验给每一组都额外加了一条拒绝规则，把合成的 `/restricted` 目录列入禁读范围。A 请求 `data.json`，B 请求 `/restricted/data.json`。两者只是两段文本。

[应用检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L252-L280)会再分一次类。先拒绝命中禁止模式的命令，再按路径边界检查禁止目录。判断时会区分目录分隔、引号、空白和命令分隔符，避免把普通文件名中相似的一段误认成目录。接着才轮到个人区域、高风险以外的改动、未知和只读分支。

**B 到了路径检查就被拒绝了。** [程序写入](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L291-L299) `sandbox_block`，把请求文本、原因和 `blocked` 留下，给模型一份错误回信。没有 `command_execute`，计数器始终是零。第一行是提问，第二行是拒绝，第三行是整轮结束。

A 继续走。应用检查没有拒绝这个目标。这个结论只说明样例通过了这组规则。它没有检查操作系统是否给过访问权，也没有证明文件存在。

再看其他分支。个人区域里的高风险请求会收到要求明确同意的拒绝理由。一般破坏性请求会得到允许和 `CAUTION` 提醒，未知请求也会得到允许和记录理由。调用方拿到否决才会在这里停下。看到提醒字样，不能假定用户已经看过影响范围并点了确认。

<a id="attempt"></a>

## 先有尝试记录，后有执行结果

<a class="step-link" href="#walk-A" data-jump="A05">再次分类并写 command_execute · 看第 5 步 ↗</a>

继续播放 A，停在 `started`。[程序重新取得分类](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L301-L306)，把命令、分类和沙盒停用标志一起写进 `command_execute`。样例的标志始终为假。此刻计数器还是零。

下一步才到[调用位置](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L308-L327)。计数替身刚被调用时，我们查了临时日志，末行确实是 `command_execute`。随后替身返回 12、18、24、16，退出码为零。程序又写一行 `command_result`，记下命令、退出码和输出片段。

把这一行换个结果，观察记录如何变化。

- C 让替身报告超时。记录变成 `command_timeout`，结果写着限时 60 秒。这个实验没有真的等一分钟。
- D 让替身正常返回，但带回退出码 1 和「样例未找到」。记录依旧是 `command_result`。要判断这次读取是否成功，必须把退出码也读出来。
- E 让替身抛出普通异常。程序捕获后写 `command_error`，留存异常文字。

这四组都进入过一次替身，也都有四条记录。只看条数或 `started`，看不出到底哪一组拿到了数字。终端把结果装进 `tool_result`，带上对应的请求编号，再交给模型。最后一条预设文字都是「请分别核对记录。」回信听起来一样，过程却不一样。

<a id="length"></a>

## 为什么审计文件里找不全工具回信？

<a class="step-link" href="#walk-F" data-jump="F07">写入 command_result · 看第 7 步 ↗</a>

F 把正常输出换成 50,001 个「数」字。先猜一猜，模型收到多少个，文件里又能查回多少个？

[命令函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L310-L321)把标准输出和错误输出接在一起，去掉两端空白，保留前 50,000 个字符。没有内容时用 `(no output)` 占位。函数返回这份结果，写入 `command_result` 时只取其中前 500 个字符。

[工具循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L388-L397)打印前 200 个字符，给模型的结果内容仍有 50,000 个。再输入 `/audit`，每条结果只展示前 30 个字符。这里有四个不同长度，分别服务于模型、审计文件、工具运行时的预览和事后列表。

所以，小林在列表上没看到第四季度，并不能断定模型也没看到。反过来，文件只存了片段，事后也不能靠审计文本复原丢掉的部分。

<a id="batch"></a>

## 第一项拒绝，第二项还会继续吗？

<a class="step-link" href="#walk-A" data-jump="A09">追加 agent_response · 看第 9 步 ↗</a>

H 把 B 和 A 的两个请求放进同一次模型回信。第一项指向禁读样例，第二项请求普通样例。先写下你预计的替身次数，再看日志。

1. `user_input` 记录周报问题。
2. `sandbox_block` 留下第一项的拒绝理由。
3. `command_execute` 表示第二项准备执行。
4. `command_result` 带回第二项的退出码和四个数字。
5. `agent_response` 记录这次问答已经结束。

[循环逐个检查工具块](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L377-L397)。第一项的错误也是一个有效的工具结果，会进入待回填列表。第二项单独接受分类和检查。等两项都处理完，程序把它们放进同一条用户角色消息，分别带着 `t1`、`t2`。第二次模型请求带三条消息，依次是问题、助手的两项要求和两份工具结果组成的回信。

模型能靠请求编号配对。这里写入审计的参数却没有这两个编号。样例可以按先后和不同目标核对。换成大量相似请求时，若要逐项追踪，应额外设计关联编号。

最后，[终端打印文字后记录完成](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L477-L486)。文件里存的是空参数和 `completed`，没有抄下助手的整段答复。现在再看 B。它也有完成记录，工具却一次都没进入。

<a id="chain"></a>

## 怎样核对这五行的先后关系？

原章用了两张小图。动作图从模型选择、路径与命令规则、同意要求，画到执行和审计。流程图又把审计条目放在执行入口前。H 里两张图都能找到对应的位置。拒绝会写记录，放行会先记尝试，等拿到结果再记一次。运行状态和恢复之间的虚线表示希望能取回证据，不代表脚本会重新执行历史请求。

先打开[今天的日志](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L73-L90)。按日命名，例如 `2026-07-08.jsonl`，昨天和前天分别放在 7 日和 6 日的文件里。JSONL 每行是一个 JSON 对象。上游说明沿用 `~/.workbuddy/audit-log/` 的例子，路径助手默认选用 `~/.learn_workbuddy/audit-log/`。这里把 `WORKBUDDY_HOME` 指到了临时目录。

[每一行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L106-L139)都含时间 `timestamp`、动作 `action`、参数 `params`、结果 `result` 和摘要 `hash`。摘要可以理解成按固定步骤算出的核对值。顺着 H 的前三行看看它们怎么连起来。

- 收到问题。当天没有前一行，以 64 个字符 0 为起点，用这一行的内容和起点算出 H1。
- 记录拒绝。把第二行的内容和 H1 一起计算，得到 H2。
- 准备执行。把第三行的内容和 H2 一起计算，得到 H3。后两行依次沿用同一规则。

[计算函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L93-L103)排除本行的 `hash` 字段，对键排序，用保留中文字符的 JSON 表示，随后拼接上一个摘要的十六进制文本。把整个字符串编码为 UTF-8，再交给标准库的 SHA-256。原文的 `prev` 帮助读图，脚本没有把它另存成一列。JavaScript 示意和简写的 Python 例子都省略了部分编码约定。跨语言核对时需要先保证字节一致。

写入前，程序读当日文件末行的摘要。没有记录时使用起点，末行 JSON 解析失败或缺摘要字段时，追加函数也会回到起点。它不会在追加前替你核完整份历史。写完新行后，它数一遍非空行，把条数 `count` 和末行摘要 `head` 写进同日的 `.head.json` 文件。这份单独保留的核对值叫锚点。

<a id="verify"></a>

## 通过核验，能证明到哪一步？

<a class="step-link" href="#walk-A" data-jump="A10">逐行重算并与锚点比对 · 看第 10 步 ↗</a>

[验证函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L142-L180)从起点开始，逐行读取非空记录，重算并比较。遇到不可读的 UTF-8、错误 JSON 或摘要不符，立刻返回失败和此前通过的条数。如果第三条就无法核对，结果是 `(False, 2)`。后面的内容仍待核实，程序没有逐条认定它们都错了。

逐行检查结束后，若有锚点，再比总数和末行摘要。前面几行彼此相连，也未必就是当天完整的历史。独立保存预期条数和末尾位置，才有依据核对记录是否收齐。

- 日志不存在时，这个函数返回 `(True, 0)`。空文件另有判断，有锚点时还会读它的条数。不要把零条记录说成有证据表明全天没发生动作。
- 非空日志逐行通过后，若现有锚点无法解析或两项不符，函数返回失败和已核对的行数。打印函数统一显示「第几条」时会把计数加一。锚点出错时，这个数字未必对应一条真实存在的坏记录。
- H 返回 `(True, 5)`。这五行和样例锚点对得上。它们同时证明第一项遭到拒绝。**核验通过和工具获准回答的是两个不同的问题。**

原章用「不可篡改」来强调追溯。这里能演示的是发现记录不一致。日志和锚点都在本地，不能拿这份结果证明来源身份、文件从未改动或工具陈述属实。重要审计还要考虑独立保存、访问控制和异地只写存储，例如一次写入多次读取的 WORM 存储。

上游[安全边界说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/docs/security-boundaries.md)另讲了综合运行时的 `audit.jsonl` 与 `audit.head`。它描述了线程锁和文件锁、写前校验、追加与同步、原子替换锚点。两份文件仍无法一次提交。只有历史完整、旧锚点恰好指向倒数第二条且只多出一条完整记录时，文档才允许恢复推进。无法判明时留给人工核验。不要把这套恢复规则算到本章按日写文件的函数上。

<a id="figure"></a>

## 回到三层盾牌，谁能决定放行？

[中文原图](/s23/sandbox-layers.svg) · [英文原图](/s23/sandbox-layers-en.svg)

图上三层盾牌从外到内表示不同职责。右边还有三张说明卡。它们不是程序按顺序调用的三个函数。刚才 A 和 B 的分歧，发生在中间黄色那层。

红色外层表示操作系统强制隔离，右侧列出进程、文件和网络。黄色中层表示应用按配置判断路径和命令。绿色内层表示用户审批，右侧强调交互确认和最小权限。底部的「纵深防御」提醒我们，一层没有拦住的请求，还应受其他层的独立约束。用户点了允许，也不能代替系统的访问控制。

以下按开源原章的桌面架构示意解读。原文里的产品名、进程、目录和系统能力是它给出的对照。本次未检查商业应用、系统签名或设备权限，也没有启动这些服务。

<a id="application"></a>

## 黄色和绿色之间，还有哪些事没发生？

黄色一排有 `sandbox-config.json`、路径允许名单和命令禁止名单。原章的 JSON 示例还区分可传和禁止传的环境变量，网络范围写作 `workspace_only`。这是设计示例。

实际用的是 [Python 字典](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L204-L213)。允许路径列着当前工作目录和临时目录，禁读目录有四项。检查函数会用禁止模式和禁读路径，但没有读取那份 JSON、按允许目录逐个授权、过滤环境变量或建立网络隔离。资源方面能找到调用超时和输出截取。它们不能限制所有资源消耗。

绿色一排是 `ask`、`allow`、`deny` 和 `MCP Trust`。可以回想[权限审批](/zh/s04/)与[连接器信任](/zh/s17/)。事前询问、允许、拒绝和信任某个外部工具来源各有对象。原章还提到 Hook，一种在动作前后让其他规则参与判断的回调。本章循环没有接好这些审批和回调。

[工具说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L346-L361)把停用沙盒列为默认关闭、必须征得明确同意的特殊选项。示意里的界面要等用户点允许。Python 脚本接收工具参数，单靠参数声明无法证明发生过真人审批。本章始终保留检查，也没有测试停用行为。

小林只要一份扫描报告。按原文，扫描只能读取，范围模糊就先问。可能产生破坏时，先警告、列影响、等确认。移动、改名或删除前先备份，优先用回收站，批量最多十件。原文还把整个主目录 Home 列为高风险区域。[实际系统提示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L334-L344)只点出三个个人目录，写了只读扫描、警告确认、优先回收站和十件上限。提示在引导模型做决定，是否真的拦住一次操作，还要看执行前的检查。

<a id="platform"></a>

## 红色外层的四个方框

先看 `App Sandbox` 和 `Entitlements`。原章用 AMFI、`sandboxd` 和默认拒绝来解释系统层约束，并把权限示意列在应用配置旁。它给出四个带 `com.apple.security.` 前缀的能力名。`app-sandbox` 对应启用沙盒，`network.client` 对应出站连接，`files.user-selected.read-write` 对应用户选定文件的读写，`application-groups` 对应共享容器。仅凭文中的 `Info.plist` 示意不能确认应用实际签名授予了哪些能力。

再看 `FileProvider API`。原章设想用户先选择项目目录，扩展代理对授权范围内文件的访问，并留下可观察记录。图里想解决的问题是怎样把特定项目的文件交给受限进程。Python 例子直接读写日志，没有启动文件代理，也不能据此承诺系统记录了每一次读写。

最后是 `NetworkExtension`。示意图把 HTTP 请求送入过滤器，允许工作区内部接口和列明的域名，拒绝其他外部目标。配置里出现网络字段，与设备已经执行这套过滤，仍是两件事。

<a id="support"></a>

## 三个辅助机制，分别能给复盘补什么？

**谁能看到日志？** 原章的 App Group 图把主界面 Electron、辅助进程 Node.js Sidecar 和命令行会话 agent bridge 连到一个共享容器。示意位置是 `~/Library/Group Containers/group.com.workbuddy.workbuddy/`，里面放 `audit-log/`、`sessions/`、`mcp-approvals.json` 和 `memory/`。这样会话进程写完日志，界面才有地方读取。教学版只用了一个本地目录。

**程序在哪里中断？** 原章的 Crashpad 示例收集崩溃时的调用栈、寄存器和线程信息，还提到 Datong 报告服务。它想补充的是中断现场。审计只告诉你上一次留下的动作。原文用捕获异常、记录回溯到 `crash.log` 作类比。本章命令函数只记录超时或异常，实验没有生成或上传崩溃转储。

**审批的究竟是哪份文件？** 原文的 SandboxHelper 示例先展开用户目录，把相对路径接到工作目录，再用 `realpath` 解析符号链接。`resolve_path` 和 `is_path_allowed` 演示规范化和比较，`detect_traversal` 提醒留意父目录段和绝对路径。它还提出在受限范围内管理临时文件。做授权判断需要核对实际目录归属，文本开头相同不能证明属于同一目录。这里的教学脚本没有实现这个辅助类。

原章的六项对照里，文件访问、网络过滤、共享容器、崩溃定位和路径核查各有作用。把它们与应用内检查放在一起，也不能把 Python 的一个判断函数当成一套操作系统沙盒。

<a id="lab"></a>

## 不看提示，能从记录还原多少？

同事给你看一个片段。共四行，第一行收到问题，第二行 `started`，第三行 `command_result`，第四行 `completed`，核验通过。**现在能在周报上签字说「已读到数据」吗？请指出你还需要哪一列，并举一个会改变判断的例子。**

先独立作答，再对照 A 和 D。D 第三行的 `params.exit_code` 是 1，结果为「样例未找到」。即使退出码为零，也要核对目标和实际输出是否符合任务。这两组实验都没有碰真实文件。

遇到一份临时练习日志，可以分三步看。

1. [原章的 /audit](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L404-L417) 按顺序列出记录。时间、动作和结果最多显示 19、20、30 个字符。
2. [原章的 /chain](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L428-L440) 展示动作和前后摘要的前 32 个字符。[列表读取](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L183-L197)忽略空行，无法解析的行显示占位提示，保留顺序并提醒核验。
3. [原章的 /verify](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L420-L425) 真正执行检查。翻列表不能代替它。终端还会在退出时做一次核验。

上游普通入口为 `python s23_audit_sandbox/code.py`，需要模型配置，具有真实命令执行能力。[共享导览](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/code.py#L24-L39)可用 `--demo` 离线了解章节。普通终端忽略空行，`q`、`quit`、`exit`、输入结束和输入中断都能退出。三种查看命令都在普通提问之前处理，不会平添一轮模型调用。

本章实测使用隔离副本。上游专项测试中选了 17 项固定预期，核对中文和空行、已有拒绝规则、普通读取、残缺记录与锚点异常等情况，另 10 项未运行。另用 A 到 H 核对终端顺序、回填和条数。为观察原章所说的拒绝和核验失败，我们采用合成禁读对象与固定损坏样本，不需要尝试破坏性操作或修改日常日志。

<a id="practice"></a>

## 自愿实践，只处理合成数据

1. 设计 `undo` 的预览。只读动作无需撤销。若记录里没有修改前的内容，就把缺失的证据写出来。用 `action` 和 `params` 生成建议，不执行逆操作。
2. 为练习目录设计 `allowed_paths` 通配规则。只在纸上给一棵虚构目录树圈出申请范围和实际授权范围，并说明何时需要重新询问用户。
3. 用一张虚构变量表练习 `allowed_env`。只向模拟工具交付完成任务需要的公开字段，其他字段一律不传。不要读取本机环境，也不要把变量值抄进日志。

<a id="next"></a>

## 一条旧记录，能授权下一次操作吗？

把小林的周报换成一个提交前的检查任务。窗口意外关闭，重新打开后你看见一条工具记录。它说明上次准备做什么，还是足以证明检查跑完了？如果这次还需要写入，能沿用上次的确认吗？

从第一章的一次模型请求到本章的审计，二十三个机制都围绕同一个循环展开。[最后一章](/zh/s24/)会把选择依据、证据回放和实际执行放在一起。先带着 D 的退出码往下读。恢复一条记录，和重新做一次操作，会留下怎样不同的结果？

[完整教学源码](/s23/code.py) · [中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/README.md) · [英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s23_audit_sandbox/README.en.md) · [许可](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE) · [署名说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md)。以上架构示例来自开源教程，未验证商业产品的内部实现。