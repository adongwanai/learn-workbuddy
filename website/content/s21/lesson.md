

## 先查哪一份记录？

[上一章](/zh/s20/)，小林交付了三件成果。`report.html` 解释了四个季度的问题单变化，`chart.svg` 画出了走势，`data.json` 存着 12、18、24、16 四个数。交付后，在终端输入 `/history` 就能查到这次交付。

第二天，同事问「能把图和昨天那段说明再发我一次吗？」小林重开程序，交付历史空了。

先别急着重新生成。上一章的展示器把历史挂在自己身上。新建一个展示器，列表自然从空开始。原文件是否还在、昨天交付过哪些文件、当时怎么解释的，需要分别去查。**如果只把对话存下来，三件事能查清几件？**

这次我们给程序一个固定问题。

> 重启后还能找到四季图和说明吗？

A 到 F 都用这句话开头。我们在临时目录里运行上游代码，用预设回信代替模型，把执行命令的地方换成计数器。回信中的建议也是预先写好的。可以直接跟着推演查账，不需要账号、密钥或那三份文件。

<a id="session"></a>

## 先把一句话存进两个地方

<a class="step-link" href="#walk-A" data-jump="A02">把整数毫秒加在 sess_ 后面 · 看第 2 步 ↗</a>

打开 A。程序接通 SQLite，创建七张业务表。SQLite 是跟着应用一起运行的数据库。小林在本机就能按条件查记录，不必另起 PostgreSQL 或 MongoDB 服务。

[终端刚启动](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L461-L471)，程序已经在 `sessions` 表里插入一行。标题是 `New Session`，状态是 `active`，模式是 `code`。还没有问题，也没有模型调用。想在一堆相同的标题里找到这一行，靠的是会话编号。

[创建函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L209-L218)把当前时间换成整数毫秒，前面加上 `sess_`。在固定时钟的样例里，编号是 `sess_1900000000000`。这是这张表的主键，同一张表里不能有两个相同的值。

现在问出第一句话。[程序先写数据库，再追加到内存](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L501-L505)。数据库里，`messages` 多了一行，`session_id` 指向刚才的会话，`role` 是 `user`，`content` 是原问题。内存里，`history` 多了一条消息，马上要交给模型。

这两个动作看起来重复。先猜猜，到了下一步，它们还会一样吗？

<a id="answer"></a>

## 一条回信，先记用量，再存文字

<a class="step-link" href="#walk-A" data-jump="A05">只拼接文字块，完整内容另留内存 · 看第 5 步 ↗</a>

A 直接收到「先按会话编号查记录。」[循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L384-L405)先读取回信带回的 `usage`，新增一行用量并累加本轮估算。随后只取文字块，用换行拼起来，存一行助手消息。内存接收的却是整份内容块列表。

这次只有文字。终端打印答案和本轮估算，随后用首问更新会话标题。输入 `q` 后，[程序关闭连接](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L521-L524)。另开连接，仍用刚才的编号查，得到一问一答、一次模型调用，没有工具计数。

留意每次写入后的 `commit()`。程序把当前事务里的改动提交给数据库，后面的连接就能查到了。写用量和写消息各提交一次。假如进程恰好在两次提交之间停下，用量表可能已经有记录，消息表还缺这一条。不能靠行数相等来配对。

<a id="missing"></a>

## 多走一次工具，哪一行没进库？

<a class="step-link" href="#walk-B" data-jump="B05">只拼接文字块，完整内容另留内存 · 看第 5 步 ↗</a>

切到 B。问题和最后的文字都保持不变。第一次回信只要求调用 `bash`，没有任何文字。先停在「存助手文本」这一步。

数据库里有两行。第一行是小林的问题，第二行的角色是助手，文字却是空串。把一份空的文字列表用换行拼起来，得到的就是空串。尽管 [保存函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L247-L254)留了 `tool_calls` 参数，这里调用它时只传了编号、角色和文字，工具请求没有写进那一列。

内存里的第二条还带着完整请求。程序先记一次工具名，再把请求交给计数替身。替身回了「计数回执」。[程序把结果和请求编号一起放进内存](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L407-L425)，角色又变成了 `user`。小林并没有开口，这条消息是程序替工具交的回信。

现在第二次请求带着三条消息。等最终文字回来，数一数两边。

1. 内存有问题、工具请求、工具回信、最终答案，共四条。
2. 数据库有问题、助手空串、最终答案，共三行。工具回信没有调用 `save_message`。
3. 用量表有两行。工具统计只有一行，`bash` 一次。

试着只用这三行文字回答「工具给出了什么证据？」你能看到有人问了一句，助手也答了，却读不到「计数回执」。更别说上一章三件成果的存放位置。

[第九章](/zh/s09/)的 JSONL 日志把每个事件单独写成一行。要追溯完整经过，需要保留那样的事件记录。要列出最近的会话、按月算用量，SQLite 里的状态和统计更好查。原章把两者分工讲在一起，本章脚本没有顺手写一份第九章的日志，也没有接入上章的交付历史。

<a id="tool"></a>

## 查到一次工具调用，能证明交付成功吗？

<a class="step-link" href="#walk-B" data-jump="B06">按会话和工具名增加计数 · 看第 6 步 ↗</a>

把 B 的工具请求换成上章用来提交 `report.html` 的 `present_files`，得到 D。先看工具统计。它真的多了一次 `present_files`。

再往后一步，结果是 `Unknown tool: present_files`。本章[只注册了 bash](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L352-L360)。计数发生在选择处理函数之前，未知名称也能入账。D 没有进入命令替身，内存里多了一份错误回信，下一次模型调用照常发生。最后那句固定答复看不出这次失败。

[统计函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L312-L336)用会话编号和工具名查旧行。没找到就新建一行，次数为一，`token_usage` 为零。找到了就更新次数和时间。另做一次连续同名调用，查到一行、两次。这张表没有为这对字段设唯一约束，两个写者同时先查后改时，不能直接套用这个结果。

真正的 [命令函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L365-L377)只做了几项字符串检查，会在当前目录执行命令。它合并标准输出和错误输出，去掉两端空白，最多保留 50,000 个字符，空结果、超时 60 秒和其他异常各有回信。终端只展示前 200 个字符。字符串检查不能隔离命令，本章所有对照都没有启动 Shell。

<a id="title"></a>

## 标题为什么要等到最后才出现？

<a class="step-link" href="#walk-A" data-jump="A06">按首问更新标题和时间 · 看第 6 步 ↗</a>

回看 B 的第一条问题。按下回车时，消息就写进了库。标题要等 [整轮返回并打印结果](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L505-L519) 才变。程序看的是 `titled` 这个开关。无论中间多了几次工具往返，第一轮走完才把它置为真。

首问先去掉两端空白，标题取前 50 个字符，超过时再加 `...`。后面的提问不会自动改名。[手动改标题](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L496-L499)只更新数据库，不碰开关。我们把 `/title 自订` 放在首问前，最后查到首问。放在首问后，查到「自订」。

[活跃列表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L228-L234)按 `updated_at` 从新到旧排列。改标题和归档会更新会话时间，单独存消息不会。你刚刚聊过的那一行未必排在最前面。

<a id="archive"></a>

## 消失在列表里的会话去了哪里？

<a class="step-link" href="#walk-A" data-jump="A07">实验只重开数据库，按状态查会话 · 看第 7 步 ↗</a>

C 只改 B 的收尾动作，把 `q` 换成 `/archive`。[终端认出这条本地命令](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L479-L495)，把当前会话状态改成 `archived`，更新时间，提交后退出。它没有把命令发给模型，也没有再多记一次用量。

重开数据库，默认列表是空的。指定 `list_sessions("archived")` 得到一行。按旧编号调用 [get_messages](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L256-L261)，按消息编号从小到大读出角色和内容，仍是那三行。归档改变的是可见范围。要擦除隐私数据，单靠归档做不到。

再做一项容易混淆的对照。用 B 留下的库重启整个终端程序，得到了**两个活跃会话**。旧会话还在，新会话的 `history` 却是空列表。新会话没有自己的用量和工具记录，全库统计仍能看到昨天的两次模型调用。

所以，小林可以查回那句说明，前提是它当时确实写进了消息表。要继续原对话，还得明确选择旧会话、恢复需要的上下文。至于原图和交付凭证，需要另外保存文件与交付记录。

<a id="usage"></a>

## 同一个问题，为什么有两笔用量？

<a class="step-link" href="#walk-A" data-jump="A04">记输入 1000 和输出 100 · 看第 4 步 ↗</a>

[每次模型返回](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L265-L281)，程序写入会话编号、模型、输入和输出 token 数、创建和读取缓存的 token 数、估算金额和时间。token 是模型计数用的文本单位。缺少的计数字段按零处理。每次请求允许生成的上限是 8,000，实际用量要看回信。

A 到 F 每次都用合成的 1,000 个输入和 100 个输出。[教学公式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L283-L292)把两种数量各除以一百万，分别乘相应单价，再加起来。下列数字只用于核对代码，不代表真实账单。

- A 选 `claude-sonnet-4-20250514`。输入按 3、输出按 15 算，得到 0.003 加 0.0015，共 0.0045。找不到模型名时，代码也用这组默认值。
- B、C、D 都等了两次模型回信。两次共 2,000 个输入、200 个输出，合计 0.0090。未知工具没有替 D 省掉最后一次请求。
- E 每次另有 30 个创建缓存、40 个读取缓存的 token。库里合计 60 和 80，公式却只取输入和输出，结果仍为 0.0090。
- F 把 B 的模型名改成 `claude-opus-4-20250514`，单价换成 15 和 75。两次共 0.0450，恰好是 B 的五倍。

[汇总函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L294-L308)按模型分组。`COUNT(*)` 数回信行，`SUM` 加总输入、输出和估算。传会话编号只查这一场，不传就查全库。终端的「本轮成本」只累加当前问题，两者范围不同。

原章还给出按月展示的办法。写入时日期是 ISO 格式，可用 `created_at LIKE ?` 绑定月份前缀，例如 `2026-07%`，对三列分别求和，空月份用零显示。在 B 的临时库里按写入月份查询，也得到 2,000、200 和 0.0090。这条查询是补做的实验，终端没有月报命令。

<a id="figure"></a>

## 顺着原图查一遍，箭头到底指向谁？

<a class="step-link" href="#walk-B" data-jump="B11">按消息编号依次取角色和正文 · 看第 11 步 ↗</a>

[中文原图](/s21/sqlite-schema.svg) · [英文原图](/s21/sqlite-schema-en.svg)

先看上排。PK 表示主键，用来认出这一行。FK 表示外键，用来指向另一张表中已经存在的记录。图上三个 `1:N` 连着相邻的框。把 B 的数字放上去，一次会话有三行消息、两行用量、一行工具统计。要从一行消息找到对应的某一次用量，能沿箭头直接走过去吗？

看[建表语句](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L103-L129)和[两张统计表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L176-L203)。三张表的 `session_id` 都指向 `sessions.id`。它们是同一个会话下的三组记录。直接按会话编号连接三行消息和两行用量，会得到六种组合。先分别统计再汇合，才能避免把每笔用量算三遍。

- `sessions` 记编号、标题、工作目录 `cwd`、模型、状态、创建时间，还记模式、可空的专家编号和更新时间。原文提到 `ask`、`plan` 模式和 `deleted` 状态，本章新会话固定用 `code`，归档只写 `archived`。
- `messages` 有自增编号、会话编号、角色、正文和创建时间。图上的 `tokens` 在实表里找不到。实表另留 `tool_calls`，本轮没有填。
- 图上的 `usage`、文字表里的 `usage_track` 对应 `usage_tracking`。除了自增编号、会话编号、输入、输出、模型和估算，别漏掉两个缓存字段和创建时间。
- `tool_usage` 有自增编号、会话编号和工具名。图里画了输入参数、输出结果和耗时 `input_args`、`output_result`、`duration_ms`，实表换成次数、用量占位和更新时间。这里找不到可用来重放工具的参数。

原章的另一张流程图从运行事件出发，经数据库访问层写入会话与用量表，再由查询层提供给面板或接口。虚线把运行状态和持久记录连起来，说明恢复时需要反向读取。这里由 `WorkBuddyDB` 集中处理表和查询，终端扮演面板。图上的恢复方向要靠调用方实际去读，新建会话不会自动完成这一步。

<a id="snapshot"></a>

## 一边写标题，一边读列表，会读到一半吗？

<a class="step-link" href="#walk-A" data-jump="A01">打开连接并设置三项参数 · 看第 1 步 ↗</a>

原图右上角的 WAL 指预写日志。[连接初始化](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L87-L97)让查询结果能按列名读取，再设置三项参数。我们在临时库里读回了 `wal`、`1`、`1`。

1. `journal_mode=WAL` 让写入先追加到 `workbuddy.db-wal`。`workbuddy.db-shm` 是协助查找日志页的共享内存索引。主文件叫 `workbuddy.db`。读取会结合主文件和当前快照可见的已提交日志页。
2. `synchronous=NORMAL` 调整同步写盘的时机，减少等待。不能由此承诺突然断电也保住最近每一次提交。
3. `foreign_keys=ON` 让这条连接检查外键。试着给不存在的会话写一条消息，实际得到 `FOREIGN KEY` 错误。外键约束本身不会替你补建会话，也没有在这里配置级联删除。

用两条连接试一次。读者开启事务，第一次读到 `New Session`。写者把标题改成「四季报告」并提交。读者在原事务里再查一次，仍是 `New Session`。结束事务后再查，才看到「四季报告」。这解释了为什么会话列表可以保持稳定，同时允许助手写消息。

多个读者可以和一个写者并行，写者之间仍要排队。`check_same_thread=False` 放开了 Python 对连接使用线程的检查，并没有给先查后改的逻辑加锁。原章用 Sidecar 辅助进程启动同步的 `better-sqlite3` 作对照。它提到相对 `node-sqlite3` 快四到五倍和界面流畅，这里没有测过这两个结论。

<a id="identity"></a>

## 旧库还在，能保证下次一定可用吗？

<a class="step-link" href="#walk-G" data-jump="G03">保持同一毫秒，再建一次 · 看第 3 步 ↗</a>

做 G。固定时钟，同一毫秒创建两个会话。第二次算出的编号和第一次完全相同，SQLite 报 `UNIQUE` 冲突。实验撤销第二次写入，查到第一行还在。真实入口没有自动重试。标题可以重名，主键不能靠时间碰巧错开来保证唯一。

再看图底部。图写 `~/.workbuddy/database.db`，原文示例写 `~/.workbuddy/workbuddy.db`。[教学程序](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L74-L76)调用路径助手，默认用 `~/.learn_workbuddy/workbuddy.db`，也允许 `WORKBUDDY_HOME` 指定其他目录。实验只使用临时目录。用户级存放可以让数据跨应用版本留下来，也让新版本面对旧表结构。

图底还写着「自动迁移」。我们先造一张只有 `id` 的旧会话表，再让程序初始化。结果这张表仍只有 `id`。[建表函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L100-L205)用 `IF NOT EXISTS` 补缺表，不会给已存在的表补列。要让升级可靠，还需记录结构版本，例如用 `migration_meta`，给旧数据准备迁移和恢复办法。

为什么不把三份成果、整段事件和所有对话都塞进同一行？大正文会加重迁移负担，只留一堆文件夹又很难列出会话、搜索和统计。小林可以让文件保留内容，在数据库里补一份按会话可查的交付索引，另留事件记录。这是对本章的扩展建议。

<a id="schedule"></a>

## 如果每周都要交一次报告呢？

<a class="step-link" href="#walk-H" data-jump="H02">实验按表结构插入周报定义 · 看第 2 步 ↗</a>

看下排的 H。我们用 SQL 往[三张自动化表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L131-L174)填入合成样例，没有启动定时任务。

先在 `automations` 写一行，编号 `weekly`，名叫「周报」，指令是「汇总问题单」。计划类型 `recurring` 配重复规则 `FREQ=WEEKLY`。只执行一次时可用 `once` 配 `scheduled_at`。图里还画了状态，建表默认 `ACTIVE`。实表还为生效起止、工作目录列表、专家、模型、连接器列表和创建更新时间留了列。目录和连接器列表按原文约定用 JSON 数组文本存放。

然后在 `automation_runs` 加两行，分别记 2026 年 1 月 8 日和 15 日，状态都是 `done`。每次都有自己的自增编号，另记任务编号和开始时间。图上的结束时间 `finished_at` 和结果 `result` 在表里叫 `completed_at` 和 `output`。样例让这两列空着，所以只能确认写过两条记录，拿不出那两份报告。

最后看 `automation_runtime_state`，原文简写为 `auto_runtime`，前一张则简写为 `auto_runs`。这里写上次 1 月 15 日，下次 1 月 22 日，上次状态 `done`。图上的 `last_run_at`、`next_run_at` 对应 `last_run`、`next_run`。实表用 `last_status`，没有图里的最近错误和连续失败次数，也没有单独的 `id`。

为什么重复插入第二行状态会报错？下排箭头虽然从定义连到历史、再连到状态，实际两张子表都直接引用任务编号。状态表把 `automation_id` 同时当主键和外键。对同一个任务，一次次运行可以追加，当前状态至多一行。样例的最终行数是 1、2、1。

原文用 `automation_update` 的删除模式解释软删除。把任务状态更新为 `deleted`，同时更新时间，列表和详情查询都排除这个值，仍可追溯过去的运行。暂停用 `PAUSED`，语义也不同。这里的终端只实现了会话归档。下一章才会操作任务状态。

<a id="lab"></a>

## 不跑真实命令，也能检查自己的判断

在推演里依次切换 B、C、D，先挡住最后一步。**哪一组默认会话列表为空，哪一组能查到工具次数却连命令替身也没进入？** 先各写出一条判断依据，再查下面的结果。

C 改了列表筛选用的状态，按旧编号仍能读三行。D 先增加计数，再发现工具名未知。B 也只有三行消息，但工具替身确实被调用了一次。三种情况都不能从工具次数推出交付成功。

如果同事说「把昨天的用量总数也发给我」，你还得问清是某个会话、某个模型还是整天。终端的[三种打印方式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L432-L458)各有范围。`/stats` 汇总全库，`/sessions` 默认列活跃会话，编号、标题和时间分别最多显示 20、30、19 个字符，`/tools` 只看当前会话并按次数降序。原文示例省掉了斜杠，实际输入裸词会走普通提问。

上游入口是 `python s21_sqlite_database/code.py`。[共享入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/code.py#L24-L40)还提供 `--demo` 离线导览。普通交互入口需要模型配置，能发请求也能执行命令。它会尝试配置终端输入，忽略空行，在 `q`、`exit`、`quit`、输入结束或中断时退出。导览本身证明不了消息真的入了库。

本章在临时副本上跑过上游的八个标题与归档测试，还单独运行了 A 到 H。测试把模型和命令执行换成替身，数据库使用真实的 Python `sqlite3`。想复查一份自己的练习副本，可以用 SQLite 客户端打开那份副本，直接查询 `SELECT * FROM usage_tracking`，对照每条回信和汇总数。不要打开日常工作的数据库做练习。

<a id="practice"></a>

## 自愿实践，给小林做一份可查的交付记录

一次只改一件事。先选一项，写下你准备保留哪些旧记录，以及怎样确认没把另一个会话的数据混进来。

1. 给会话补 `tags` 列，存 JSON 数组。让「四季」能命中带这个独立标签的会话，不能误中「四季报告」。同时试全新库和缺列的旧库。
2. 写 `export_session(sid)`，按顺序把指定会话的全部消息行导出为 JSON。用 B 检查空串是否还在，再标清哪部分工具经过无法还原。要找回三件成果，另设计文件索引，不能把空串猜成文件名。
3. 写 `daily_usage_report()`，列出最近七天每天的输入、输出和估算。先约定日期边界和空日怎样显示，再核对 B 的两笔是否各算了一次。换 E 检查额外的缓存计数有没有被误加到估算中。

<a id="next"></a>

## 到了 1 月 22 日，谁来启动周报？

现在库里有一行 `next_run`。把程序关掉，日期还在。等日历翻到那一天，单凭这行记录不会生成报告。

[下一章](/zh/s22/)接着查三件事。谁读出重复规则，谁判断任务到期，谁在执行后写回下一次时间？读到建表时也对照一下两章的外键声明。同名的表由哪一版先建，可能影响后来实际生效的约束。

[完整教学源码](/s21/code.py) · [中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/README.md) · [英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s21_sqlite_database/README.en.md) · [许可](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE) · [署名说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md)。以上架构示例来自开源教程，未验证商业产品的内部实现。