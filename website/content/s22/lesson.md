

## 把钟拨到 8 点 59 分

[上一章](/zh/s21/)的数据库里，周报上次运行在 1 月 15 日，下次定在 1 月 22 日。现在离九点还差一分钟。关掉程序再打开，日期还在。可要是整天都没人启动程序，谁会注意到九点已经过了？

先把周报缩成一句话。沿用前几章的数据，四个季度因重试而重复创建的问题单分别有 12、18、24、16 张。你想每周四早上收到一句摘要，哪怕人不在电脑前。

本章把时间固定在 2026 年。我们用独立的临时数据库，从 1 月 15 日周四九点重新建一份任务。它和上一章的例子约在同一天，**新库里还没有运行记录**。案例 A 在 22 日九点检查，B 提前一分钟。你猜两份数据库最早会在哪一步出现不同？

<a id="picture"></a>

## 看图时，先找谁把时间写下来

![自动化调度器的定义、检查、执行、历史和三张 SQLite 表](/s22/automation-scheduler.svg)

先读顶排。蓝框里填任务名、提示词和时间，图上还有模型和专家。沿蓝箭头到绿框，调度器要知道下次时间。沿绿线到黄框，时间到了才触发。黄线把任务交给紫框里的助手，向下的黑箭头把结果送进运行历史。

中排给了两种约法。绿色的循环任务每天、每周或每月重复。黄色的单次任务直接约在 `2026-07-08T10:00`，跑完结束。原图用 `scheduledAt`，脚本里字段叫 `scheduled_at`。

底排紫箭头串起三张表。沿着同一个任务编号往右找，先看它要做什么，再看每一次做得怎样，最后确认下次轮到它是什么时候。

| 要问的问题 | 表名 | 周报刚建好时 |
|---|---|---|
| 还要继续做吗？ | `automations` | 状态为 `ACTIVE`，按周重复 |
| 跑过几次，输出了什么？ | `automation_runs` | 零条 |
| 上次何时、结果如何、下次何时？ | `automation_runtime_state` | 前两项为空，下次是 22 日九点 |

[原章的流程图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/README.md#L12-L22)还有两条虚线。每执行完一项任务，调度器会写回状态。下次启动再读它，就知道从哪个时间继续。这个来回解释了为什么不能只把日期放在内存里。表之间的箭头也不代表每次都按从左到右的次序写。任务一建好，最右边已有一行，中间还是空的。

对照[英文原图](/s22/automation-scheduler-en.svg)时，注意图上的 `next_run_at`、`result` 分别对应脚本的 `next_run`、`output`。图里的错误计数和恢复属于设计设想。脚本只保存最近状态，没有累计失败次数或自动重试。

<a id="define"></a>

## 一份任务要答清两个问题

<a class="step-link" href="#walk-A" data-jump="A01">为周报写入定义和编号 · 看第 1 步 ↗</a>

**做什么？** 每天检查项目、总结昨天进展并生成日报，到了周末也不用重新输入。**何时做？** 如果只想在三天后的部署窗口提醒人核对回滚方案，约一次就够了。原章以执行回滚脚本举例。这里仅推演时间，不执行任何系统命令。

原章把桌面助手的管理入口叫作 `automation_update`，可以列出、查看、创建、更新和软删除。创建「每日项目检查」时，`name` 和 `prompt` 说明目的，`scheduleType` 选择重复或单次，`rrule` 写规则，`status` 决定是否启用。例子还列了工作目录 `cwds`、专家 `expertId` 和模型 `modelId`。

跟进[教学脚本的创建方法](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L188-L217)。它用 `auto_` 加八位随机十六进制字符当编号，记录创建和更新时间。插入定义时状态已经是 `ACTIVE`。参数可以带工作目录和模型，表里还预留专家和连接器的编号。执行时脚本只用到了其中的模型选择。

<a id="rule"></a>

## 从 15 日算出 22 日

<a class="step-link" href="#walk-A" data-jump="A02">按每周一次向后推七天 · 看第 2 步 ↗</a>

单次任务把指定时间直接抄给 `next_run`。循环任务要算一道题。周报的重复规则写成 `FREQ=WEEKLY;INTERVAL=1`，意思是每周一次。从 1 月 15 日九点往后推一周，就是 22 日九点。

RRULE 是 iCalendar 标准 RFC 5545 中表达重复规则的写法。这里学的是[简化算法](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L137-L170)。从同一个周四九点出发，先用手指在日历上走一遍。

| 规则 | 这份脚本给出的下次时间 |
|---|---|
| `FREQ=HOURLY;INTERVAL=6` | 1 月 15 日 15 点 |
| `FREQ=DAILY;INTERVAL=1` | 1 月 16 日 9 点 |
| `FREQ=DAILY;INTERVAL=2` | 1 月 17 日 9 点 |
| `FREQ=WEEKLY;BYDAY=MO,WE,FR` | 1 月 16 日星期五 9 点 |
| `FREQ=MONTHLY;BYDAY=1MO` | 2 月 14 日 9 点 |
| `FREQ=YEARLY` | 2027 年 1 月 15 日 9 点 |

为什么「每月第一个周一」落在了星期六？脚本把月算成 30 天，把年算成 365 天。只有按周时才查 `BYDAY`，按月设置的 `1MO` 没起作用。

按周且指定星期时，脚本从明天开始逐日找，周一到周日对应 0 到 6。指定一、三、五，即使把间隔改成两周，还是先撞上明天的周五。这个分支没有使用间隔。如果提供的星期全部无效，循环找不到目标。应在进入循环前拒绝这类输入，不要拿它试跑。

还有一处看图容易漏掉的空格。[解析器](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L127-L134)先转大写，按分号分段，略过没有等号的段，再按第一个等号拆开。重复的键以后写的为准。它保留键前的空格。照原图的排版写成 `FREQ=DAILY; INTERVAL=2`，间隔前多一个空格，程序用默认间隔 1，结果是 16 日。

规则为空就没有下次时间。规则非空却缺频率时默认按天，未知频率退回加一天。间隔交给整数转换，非整数可能抛错，零或负数也没有被挡住。

<a id="state"></a>

## 写下日期，还差一个来查表的人

<a class="step-link" href="#walk-A" data-jump="A03">写入状态表并连同定义一起提交 · 看第 3 步 ↗</a>

[创建的后半段](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L203-L217)把任务编号、下次时间和空的最近结果写进状态表，连同定义一并提交。没认出的调度类型也会留下定义，只是下次时间为空。

[建表代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L80-L120)沿用上一章的 SQLite 文件，按列名取值，采用 WAL 日志和 NORMAL 同步设置。只创建与调度有关的三张表。上一章给状态和历史的任务编号声明了外键，本章新建时没有这两处声明。`CREATE TABLE IF NOT EXISTS` 会跳过已有同名表。要判断现有库有没有声明，应查它实际的建表信息。要判断连接会不会强制执行，还得另查连接的外键设置。

原章设想由常驻的辅助进程 Sidecar 每 60 秒检查一次。这种设计让人离开桌面后仍有程序看钟。一个已经退出的命令行进程没法这样做。教学脚本把每一次检查交给你按 `/run` 触发，等一分钟没有用。

<a id="control"></a>

## 先试试把周报藏起来

<a class="step-link" href="#walk-F" data-jump="F04">暂停并清空下次时间 · 看第 4 步 ↗</a>

把案例 A 换成 H，只在检查前做一次[软删除](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L267-L280)。任务状态改成小写 `deleted`，更新时间跟着变。下次日期还留在状态表里。列表里却找不到它，按编号看详情也查不到。

这是因为[列表和详情](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L219-L236)都排除了这个值。名字叫 `list_active` 的方法仍会列出已暂停的任务，还会联查最近结果，按更新时间倒排。软删除不用删表里的行，也不用删磁盘文件。知道编号仍能查旧历史。脚本的状态更新按编号直接写，甚至没有阻止把已删除的行重新设为启用。若要限制谁能恢复，得另设检查。

暂停的做法不同。用案例 G 看一份单次任务，[暂停](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L238-L249)把状态改为 `PAUSED`，同时把下次时间清空。想一想，假如重新启用它，程序还去哪儿找原约定？

<a id="due"></a>

## 8 点 59 分和 9 点整，差在哪一行？

<a class="step-link" href="#walk-A" data-jump="A04">检查启用状态、非空日期和时间先后 · 看第 4 步 ↗</a>

[检查方法](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L305-L334)先读一次当前时间，再把定义和状态按编号联起来。每一行都得满足三个条件。

1. 任务仍处于 `ACTIVE`。
2. `next_run` 有值。
3. 这个时间小于或等于本轮检查时间。

| 案例 | 任务状态 | 下次运行 | 检查时刻 | 被选中吗？ |
|---|---|---|---|---|
| B | ACTIVE | 22 日 09:00 | 08:59 | 还没到 |
| A | ACTIVE | 22 日 09:00 | 09:00 | 相等也算到期 |
| G | PAUSED | 空 | 09:00 | 暂停且没有日期 |
| H | deleted | 22 日 09:00 | 09:00 | 状态不符 |

这就是 A 和 B 第一次分开的地方。A 查到一行，B 直接返回 0。B 不会提前留下「运行中」记录。

原章的 Python 和 Sidecar 示例都把空日期也列为候选。实际脚本明写了 `IS NOT NULL`。即使左连接保留了没有对应状态的定义，后面的条件也会把它筛掉。图上绿框里的规则计算主要发生在创建、恢复和执行之后，查到期时直接比已存的时间文本。这里统一使用相同格式的本地时间，不能据此认定混合时区也能排对。

<a id="start"></a>

## 把时间停在收到回答之前

<a class="step-link" href="#walk-A" data-jump="A05">插入历史并提交 · 看第 5 步 ↗</a>

九点整，模型还没给出一个字。[执行方法先插入历史](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L336-L346)，保存任务编号、开始时间和 `running`，拿到这次运行自己的编号，然后提交。以后每周都是同一个任务编号，每次却各有一条历史。

如果此时程序中断，下次看到 `running`，你只能确认有一轮开始过。它是否已向外部发出请求、是否应该再做一次，还不能凭这一行决定。

<a id="invoke"></a>

## 人不在，助手拿到了哪些信息？

<a class="step-link" href="#walk-A" data-jump="A06">只带一条用户消息请求模型替身 · 看第 6 步 ↗</a>

试着比较两条提示词。

- 「接着刚才那张图做吧。你觉得呢？」
- 「按 12、18、24、16 写一句周报，不读取文件。」

原章示意用工作目录和模型新建独立会话，再启动助手循环。脚本的[实际请求](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L348-L363)只新建一份消息列表，里面有一条用户消息。上一章的对话、图表和文件都不会自动带过来。第二条能让它看到数字，但要写清业务含义，最好再补上季度顺序、单位和统计口径。

系统提示说明用户可能不在场，要自主完成、合理假设、别等人回答。任务指定模型优先，否则用默认模型，输出预算为 4000 个 token。这里只请求一次，没有切换工作目录、调用工具或建立操作系统沙盒。遇到缺少授权的操作，不能靠这段提示词补授权。

<a id="finish"></a>

## 同一条历史，写进答案或错误

<a class="step-link" href="#walk-A" data-jump="A07">拼接文本写回原行 · 看第 7 步 ↗</a>

案例 A 的模型替身返回两段文字。程序[挑出文本块并拼接](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L365-L379)，把「峰值在第三季，共 24 张。」写回刚才那条历史，同时写入完成时间和 `success`。其他类型的块会跳过，代码也没有检查文字是否答对了题。

案例 C 只改一个条件，让替身抛出「模拟超时」。[异常分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L381-L389)同样按运行编号更新历史，结果改成 `failed`，输出里留下异常文字。两条路径最多都保存 5000 个字符。终端成功时只预览前 200 个字符，出错时直接打印异常。

先别急着查最近结果。在这次固定时钟实验中，历史已经写好了，状态表的 `last_status` 仍是空值。谁把第二张表里的答案带到第三张表？

<a id="advance"></a>

## 出错后，下周还有周报吗？

<a class="step-link" href="#walk-A" data-jump="A08">从写回时刻再推一周 · 看第 8 步 ↗</a>

[调度器接过返回状态](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L326-L334)，再[写回最近运行时间、下次时间和最近结果](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L391-L417)。把时钟固定在 22 日九点，比较刚写完的四份状态。

| 案例 | 原约定 | 本次历史与最近结果 | 任务状态 | 下次时间 |
|---|---|---|---|---|
| A | 每周 | success | ACTIVE | 29 日九点 |
| C | 每周 | failed | ACTIVE | 29 日九点 |
| D | 单次 | success | PAUSED | 空 |
| E | 单次 | failed | PAUSED | 空 |

横看 C，失败记录留在库里，下周仍有安排。再看 E，同样超时，单次任务已经暂停。单次分支没有检查成功与否。屏幕上即使写着「单次任务已完成」，仍要看历史里的实际结果。

原章的简图从上一次执行时间推算。脚本在写回时重新读钟，以此刻为起点。假如停机错过了两个周四，直到周五十点才检查，同一行只会被取出一次。若十点整就写回，不带指定星期的每周规则会把下一次排在下周五十点。没有逐周补跑，也没有为失败另排一次重试。

<a id="count"></a>

## 「执行了 1 个任务」能证明什么？

<a class="step-link" href="#walk-A" data-jump="A09">处理数加一 · 看第 9 步 ↗</a>

看看 C。模拟超时已经写入历史，计数仍是 1。顺序很重要。调度器逐个处理本轮查到的任务，执行、写回，然后把计数加一。要算有多少次成功，应另查每条历史的状态。

英文简介提到了防止重复运行。对照教学脚本，这是个仍待解决的问题。两个检查者若在同一行改期前都把它读出来，各自都可能执行。这里没有先声明由谁独占这次任务。即使只有一个检查者，若写完历史后、改期前意外退出，重启后也可能再次读到旧日期。设计无人值守任务时，要先想清如何认领本次工作、怎样识别已发生的副作用，以及什么时候才允许重试。

<a id="restore"></a>

## 第一次运行前，从定义找回日期

<a class="step-link" href="#walk-F" data-jump="F05">恢复并复制原先的 22 日九点 · 看第 5 步 ↗</a>

回到 G 留下的问题。单次任务的原约定还在定义表的 `scheduled_at`。切换到 F，先暂停，再在首次执行前恢复。状态表的 `last_run` 为空，所以[恢复分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L250-L265)能把原约定抄回来。到了九点，任务正常执行一次。

<a id="resume"></a>

## 同样点恢复，为什么这次没有日期？

<a class="step-link" href="#walk-D" data-jump="D10">重新启用，再查一次 · 看第 10 步 ↗</a>

执行完再恢复。状态回到 `ACTIVE`，但 `last_run` 已经有值。更新日期的条件不成立，`next_run` 还是空。再检查，计数是 0。E 的失败也写了上次时间，所以恢复同样不会自动补跑。

重复任务恢复时走另一条路。它拿恢复时的当前时间重新套规则，原先错过的日期不会自动排回去。

<a id="practice"></a>

## 自己核对一轮

先在页面里对比 A 和 B、A 和 C，再看 D、E、F。以上八组使用固定时钟、独立临时库和模型替身，执行的是原脚本的管理与检查方法。我们在请求发出时读了一次库，又在更新最近状态前读了一次。页面逐步展示这些观察和对应代码，不启动后台定时器，也不发送真实请求。

运行上游的 `python s22_automation_scheduler/code.py --demo` 可以离线查看继承和新增项。它不会创建周报。普通入口去掉这个选项会准备客户端，需要模型配置，触发到期任务可能产生真实请求。教学库默认在 `~/.learn_workbuddy/workbuddy.db`，可用 `WORKBUDDY_HOME` 指向专用目录。本章无需配置服务。

读[交互入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L500-L542)时，可以按这个顺序在纸上记下预期。

1. `/create` 输入名称和任务描述，任意一项为空就取消。[单次选项](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L445-L456)按 `YYYY-MM-DD HH:MM` 输入，留空取现在，格式错误则返回。立即到期仍要等检查。
2. [重复选项](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L457-L474)有小时、天、周、月，间隔为 1，未知频率选项默认按天。年和指定星期只能从规则函数理解。这里为打印下次日期又算了一次，精确时间以库里为准。
3. `/list` 抄下编号和下次时间，`/view <id>` 看定义。用 `/pause <id>` 和 `/resume <id>` 对照前后日期。只看到「已恢复」还不够，命令没有核实改到了几行。
4. `/run` 检查所有到期任务。[历史查询](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L282-L288)按开始时间倒排取最近十条，`/history <id>` [显示每条输出的前 150 个字符](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/code.py#L489-L497)。
5. `/delete <id>` 后再查列表和详情，用编号查历史。输入 `q`、`exit` 或 `quit` 退出。输入结束或键盘中断也会进入关闭数据库的收尾步骤。

上游两组回归测试的文件名保留了旧故障。读断言能看到现在的要求。一组检查失败、成功、同一轮一成一败时，各任务的最近结果都跟自己的历史一致。另一组检查还没跑过的单次能恢复、跑过后不能重排，并把暂停、恢复和连续检查串起来。六项在临时目录里都通过了。

<a id="challenge"></a>

## 不看答案，先决定明早要不要补跑

一份单次周报超时了。有人点了恢复，列表里显示 `ACTIVE`。他认为明早再检查就能拿到周报。你会让他先查哪两列？如果周报还会发给客户，你还缺什么证据？

核对时先看 `last_run` 和 `next_run`。按 E 的路径，前者有值、后者为空，明早不会自动再跑。接着查历史和外部投递回执。超时没说清对方有没有收到，贸然再发可能造成重复。

原章的三道练习可以继续往下做。

- 扩展指定星期的规则。现有实现会找下一个周一、三、五。再写出隔周时应选哪天、非法星期怎样拒绝的预期。
- 给暂停和恢复列出三种情况，分别是未执行的单次、已执行的单次、重复任务。逐个预测恢复后的日期和下一次检查的计数。
- 表里已经有 `valid_from`、`valid_until`，到期查询还没使用。先约定刚好等于起止时间时算不算有效，再列出提前、正好、过期和没有期限的四类样例。

再想想，历史表保存了输出，输入提示却在定义表里。若将来允许修改定义，还应在运行时保留必要的输入版本，才能解释旧结果。

即使周报显示 `success`，单凭这一行能证明助手只读了获准的文件，记录从未被人改过吗？本章甚至没有为模型接上读文件的工具。[下一章](/zh/s23/)讨论一旦允许操作，如何用沙盒限制范围，再用 SHA256 哈希链核查日志有没有被改动。

[完整教学源码](/s22/code.py) · [中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/README.md) · [英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s22_automation_scheduler/README.en.md) · [许可](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE) · [署名说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md)。这里的架构对照来自开源教材，未验证商业产品内部实现。