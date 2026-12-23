

## 同一句话又来了一次，要不要再记一遍？

在项目甲，你和助手一起整理两份 README 的对读笔记。你交代了两件事。

> 在这个项目里，笔记要保留两份 README 的相对路径。
>
> 以后不管做哪个项目，都请用中文回答。

到了项目乙，你只想沿用第二条。上午九点，助手已经把「请用中文回答」记下来了。十一点，负责保存偏好的程序又收到了这六个字。**它该把上次确认的时间改成十一点吗？**

可能是你又确认了一次。也可能是上一次保存成功了，回信却没有送到，于是程序把同一个请求重发了一遍。只看那六个字，怎么分辨呢？

[上一章](/zh/s10/)把项目里的约定保存在各自的工作区，也就是各自的项目目录。把中文要求也抄进每个工作区，改一次语言就得改很多份，还可能影响同事。这一章保留了「存下事实，再整理成可读文字」的做法，[把保存依据从项目改为用户](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L35-L50)。先查这份记录归谁，再来判断十一点的请求。

可以直接从本章开始。负责记录、执行工具、准备模型输入的外围程序叫 **Harness**。它为模型准备的一组说明和材料叫上下文。我们能检验的是材料里有没有这条要求，不能据此断言模型一定照做。

本课用虚构用户和两个临时项目目录做实验。A 到 G 是独立的案例，时间都取 2026 年 9 月 14 日的协调世界时（UTC）。网页按规则推演，文中的实测结果来自本机运行的[固定版教学程序](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory)。没有访问真实账号、个人资料或模型服务。

<a id="owner"></a>

## 先换项目，再换用户

在甲目录里，用 [s10 的写入方法](/zh/s10/#source/s10/A/1/0/945)给项目添一条事实「对读笔记保留两条相对路径」。乙目录留空。另准备一个放用户资料的目录 `root`，两个项目共用它。给虚构账号 `alice` 建好身份，称呼填「小林」，单独保存一次中文偏好。

随后分别进入甲、乙。每次都重新创建用户记忆对象，读出项目说明和用户说明。下面这几行展示读取动作。`project` 依次取甲、乙的路径，`root` 一直不变。

```python
workspace = WorkspaceMemory(project)
person = UserMemory(root, user_id="alice")
project_text = workspace.get_context_for_agent()
user_text = person.get_context_for_agent()
```

| 所在项目 | 项目说明含路径约定吗 | 用户说明含中文要求吗 | 用户说明含路径约定吗 |
| --- | --- | --- | --- |
| 甲 | 有 | 有 | 没有 |
| 乙 | 没有 | 有 | 没有 |

两次的 `user_text` 逐字相同。创建对象时传入的参数决定了从哪里读记录。[项目记忆](/zh/s10/#source/s10/A/1/0/2274)从项目目录里的文件取材。[用户记忆](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L363-L396)只要存储根目录和用户编号，不接收项目路径，也不会读甲的日志。普通助手另把[当前工作目录写进系统说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L991-L1000)，所以完整的模型输入仍可能不同。

### 同一个根目录下，其他人看见什么？

把 `alice` 换成没填过偏好的 `bob`，`read_memory()` 返回空字符串。原章还给两人分别设了 `editor.indent`（编辑器缩进方式），一个用制表符 `tabs`，一个用空格 `spaces`。两人的键名相同，也能各存各的值。

[程序怎样找目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L307-L313)？它先去掉用户编号两端的空白，再用 `casefold()` 消除大小写差异，空编号会被拒绝。然后取 UTF-8 字节的 SHA-256 摘要前 16 个十六进制字符。摘要在这里是由输入算出的短标记。`alice` 和 ` ALICE ` 都得到 `2bd806c97f0e00af`，账号里的斜杠、空格或邮箱不会原样拼进目录名。

这个标记圈定了本程序读写的范围，叫**用户作用域**。程序先按 `users/<scope-id>/` 找文件，再核对 JSON 里面写的 `user_scope`。[把 Alice 的偏好文件误放进 Bob 的目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L752-L777)会触发 `UserScopeError`。但如果调用者一开始就选了 Bob 的编号，读到的又确实是 Bob 的文件，这次核对也会通过。谁有权使用这个编号，仍要由调用者核实。

<a id="record"></a>

## 九点保存了什么？

小林告诉助手「叫我小林」，又指定「请用中文回答」。前一句是资料（Profile），回答「怎么称呼这个人」。后一句是偏好（Preference），回答「在不同项目里默认怎样做」。默认给简短说明、编辑器用什么缩进，也都是偏好的例子。我们先追踪语言偏好，稍后再改资料。

写偏好要给它一个稳定的**键** `key`。可以把它读成问题，「默认用哪种语言回答？」写成 `response.language`。答案叫**值** `value`。以后改成英文，问题不变，替换答案即可。要是只在一份笔记后面不断添句子，「用中文」和「用英文」就可能一起留给下一次会话。

下面是 A、B、C 的共同起点。调用者明确要求保存，`person` 指向小林已建好身份的用户目录。

```python
first = person.set_preference(
    "response.language", "请用中文回答",
    source="transcript",
    source_event_id="transcript:note:1",
    updated_at="2026-09-14T09:00:00Z",
)
```

这里用 `note` 表示一段虚构会话。每次发言都可以像 [s09 的会话日志](/zh/s09/#source/s09/A/1/0/170)那样取得一个稳定的事件编号。末尾的 `1` 指第 1 条事件。我们给了一个符合该格式的编号，没有导入真实谈话。

| `preferences.json` 里的一条记录 | 九点的内容 | 以后靠它判断什么 |
| --- | --- | --- |
| `key` | `response.language` | 要更新哪条偏好 |
| `value` | 请用中文回答 | 目前的要求 |
| `source` | `transcript` | 依据来自哪一类材料 |
| `source_event_id` | `transcript:note:1` | 依据具体是哪一次发言 |
| `updated_at` | `2026-09-14T09:00:00Z` | 这条依据的时刻，`Z` 表示 UTC |
| `expires_at` | `null` | 未指定截止时间 |
| `revision` | `1` | 这条偏好现在是第几版 |

[首次保存](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L609-L627)返回 `CREATED`。这条记录连同用户标记、格式版本一起写进 `preferences.json`。随后程序生成方便阅读的 `MEMORY.md`。它只列出现在有效的偏好，像这样。

```text
# Explicit User Preferences

- `response.language`: 请用中文回答
```

记住这个差别。程序重开后以 JSON 为准，这份记录叫**权威记录**（canonical state）。从它算出来、可以重新生成的文字叫**投影**。在上面短短几行里，你能看见偏好值，却找不到来源编号、确认时间和版本号。

<a id="retry"></a>

## A　原请求十一点又来了一遍

<a class="step-link" href="#walk-A" data-jump="A01">整理编号和证据时间 · 看第 1 步 ↗</a>

把九点那次调用再交一遍，只将传入的 `updated_at` 换成 `11:00` 对应的完整时间。编号仍是 `transcript:note:1`。这里故意传入较晚时间，看看程序会不会误当成第二次确认。

1. [先检查输入](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L544-L561)。程序整理键、值、来源、时间和编号。没有设截止时间，这些输入合法。
2. [再查旧记录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L562-L571)。程序在这名用户的偏好文件里找到 `response.language` 第 1 版。没有这个键的删除标记。
3. [比较四项](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L576-L600)。值相同，来源相同，到期时间都是空的，事件编号也相同。这次带着非空编号，程序把它认作同一份依据，直接返回 `UNCHANGED`。

本机数到的文件写入次数是 **0**。两个文件逐字节不变，再打开仍是第 1 版，时间仍为九点。相同的请求再做一次，结果保持不变，这就是这里说的**幂等**。

<a id="confirm"></a>

## B　只把来源编号换成第 3 条发言

<a class="step-link" href="#walk-B" data-jump="B01">整理编号和证据时间 · 看第 1 步 ↗</a>

假设第 2 条是助手答复。十一点，小林自己又说了一遍「请用中文回答」，这是第 3 条发言。跟 A 比，传入的时间仍是十一点，仅把 `source_event_id` 换成 `transcript:note:3`。

先猜一猜，下面哪几样会变？偏好版本号、`MEMORY.md` 的文字、写文件的次数。

这次[第 583 行开始的比较](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L583-L600)第一次得出不同结论。虽然正文一样，来源编号不同，没能提前返回。接下来[第 602 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L602-L608)才问「新证据比九点晚吗？」十一点更晚，可以更新。程序把版本号加到 2，时间推进到十一点，留下第 3 条发言的编号。

[写文件的顺序](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L792-L804)能解释一个容易看漏的现象。程序先按键排序并写 `preferences.json`，再挑出仍有效的偏好，重写 `MEMORY.md`。后一份文件也写了，只是内容与原先逐字相同。返回值为 `UPDATED`，旧值和新值都是「请用中文回答」。

本机故意断言「值没变，B 一定没有写文件」，检查失败了。记录到的两次写入依次指向上面两个文件。**写了几次、文件内容变没变、用户读到了什么，是三个问题。**

<a id="stale"></a>

## C　编号换了，时间却和原来一样

<a class="step-link" href="#walk-C" data-jump="C01">整理编号和证据时间 · 看第 1 步 ↗</a>

再从九点的第 1 版开始。和 B 比，保留编号 3，只把新证据的时间也设为九点。编号大，就一定能排到后面吗？

仍然是四项里有一项不同。但这次[第 604 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L602-L607)发现新时间**小于或等于**旧时间，抛出 `StalePreferenceUpdateError`。这次更新在写文件之前就失败了。另行重读，原来的中文要求还在。

| 案例 | 编号和时间 | 第一个决定结果的判断 | 返回或异常 | 文件写入次数 | 存下来的版本与时间 |
| --- | --- | --- | --- | --- | --- |
| A | 1 号，11:00 | 四项相同，有同一个事件编号 | `UNCHANGED` | 0 | 第 1 版，09:00 |
| B | 3 号，11:00 | 编号不同，时间更晚 | `UPDATED` | 2 | 第 2 版，11:00 |
| C | 3 号，09:00 | 编号不同，时间相等 | 拒绝旧证据 | 0 | 第 1 版，09:00 |

### 没有事件编号，还能知道用户再次确认过吗？

这里有个容易被[原章目标列表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/README.md#L35-L43)的简写遮住的条件。假设两次都没带编号，值、来源和期限也相同。[第 576 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L573-L583)会分两种情况。

- 调用者**明确传入**十一点，而旧记录是九点，程序把它算作一次新确认，更新到第 2 版。传入九点或更早，同样的四项就足以判为重试。
- 调用者没传时间，程序自己看钟得到了十一点。仅凭程序运行得晚，无法认定用户又确认过，所以仍返回 `UNCHANGED`。

区别什么时候显出来？有条十点发出的「改用英文」延迟到达。本机分别试过让记录停在九点和推进到十一点。若十一点的确认已被记录，十点的改动被拒绝。若仍只记着九点，十点的改动就能替换旧值。原章中 `Chinese → Chinese → English` 的简例，在第二次只是重试、第三次的变更时间更晚时，依次得到创建第 1 版、维持第 1 版、更新到第 2 版。最终同一个键只剩英文。

同理，延长有效期、换了来源或补上新编号，都可能在值不变时产生新版本，仍须通过时间检查。程序只拿**当前这一版**做比较，没有保存该键所有版本的清单，也没有在多个写入进程之间加锁。

<a id="expiry"></a>

## D 和 E　正午一到，哪份记录会消失？

<a class="step-link" href="#walk-D" data-jump="D01">指定查询时间 11:59:59 · 看第 1 步 ↗</a>

小林换了个要求。「这条中文偏好只用到今天中午。」现在另开两份相同的副本，九点写入时就给它加上 `expires_at="2026-09-14T12:00:00Z"`。这仍是第 1 版。分别指定两个查询时刻 `as_of`，其他条件都不变。

```python
from datetime import datetime, timezone

when = datetime(2026, 9, 14, 12, 0, 0, tzinfo=timezone.utc)
print(person.get_context_for_agent(as_of=when))
```

把 `datetime` 那一行的时间改成 `11, 59, 59` 就是 D，保持正午就是 E。两次都已建好身份。到期时刻本身算不算最后一个有效时刻？

| 查询 | D　11:59:59 | E　12:00:00 |
| --- | --- | --- |
| [所有未删除记录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L475-L479) `list_preferences()` | 1 条 | 1 条 |
| [比较查询时间和期限](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L175-L186) | 严格早于，`ACTIVE` | 正好相等，`EXPIRED` |
| [此刻有效的偏好](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L513-L523) `list_active_preferences` | 1 条 | 0 条 |
| 用户说明 | 含中文要求 | 留下助手和资料部分，省去偏好段 |

第一次分歧就在严格小于号 `<`。E 仍能从 JSON 查出原值和来源，便于事后核对。D、E 都[显式传入查询时间](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L671-L681)，都没有把查询结果写回当前的 `MEMORY.md`。如果不传 `as_of`，`read_memory()` 才会用当前时刻计算，发现文件内容不同就替换它。这里没有定时器在正午主动改文件。

### 这个时间参数能让我们看见过去的全部记录吗？

不能。程序手上只有当前的记录。`status` 对有期限的记录只检查截止时间，不检查查询时刻是否已经到达 `updated_at`。本机在九点写入一条没有截止时间的偏好，指定八点查询也能看到它。后来删除这条记录，再指定九点查询却查不到。这个参数只筛选现有偏好，也不会还原旧版资料。

[时间解析函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L276-L304)要求时间戳含时区，将偏移量换算到 UTC。原章用 `response.detail` 表示新手阶段希望听到详细说明，来源是 `transcript`，编号是 `session-7:event-42`。从 8 月 1 日早上九点到次日早上九点，若用 `+08:00` 表示，存下来就是两天各自的 `01:00:00Z`。没有时区的时间会被拒绝。

还有一个顺序问题。写入时，[期限必须晚于证据时间](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L549-L561)，检查发生在判重之前。把 D 的原编号、原值、原期限再交一次，却把 `updated_at` 也填成正午，本机会先报 `UserMemoryValidationError`，根本走不到 A 的提前返回。

<a id="forget"></a>

## F　十点要求忘掉，旧消息又到了

<a class="step-link" href="#walk-F" data-jump="F01">10:00 按原键请求遗忘 · 看第 1 步 ↗</a>

从九点那条不限期的偏好重新开始。小林说「别再保存我的默认回复语言了」。这回要拿掉偏好的内容。假如只把整条记录擦掉，等九点的旧消息被重发，程序拿什么判断它太早了？

```python
removed = person.delete_preference(
    "response.language", deleted_at="2026-09-14T10:00:00Z",
)
```

[删除按键精确匹配](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L629-L668)，不去猜哪段文字最像「回复语言」。程序把这条记录从偏好列表移走，在 `preferences.json` 的 `deleted` 数组里留下一个删除标记。代码称它为**墓碑**，只存四项。

```json
{
  "key": "response.language",
  "deleted_at": "2026-09-14T10:00:00Z",
  "revision": 1,
  "source": "explicit"
}
```

删除结果为 `DELETED`，沿用第 1 版。这个标记没有原值，也没有原事件编号。当前的偏好文件、可读笔记和重新生成的用户说明里，都找不到「请用中文回答」。要查删过哪些键，得用[单独的只读列表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L481-L485) `list_deleted_preferences()`。原会话里说过的话仍由 s09 的日志保管。

现在按原来的内容和时间重放九点的第 1 号事件。即使重开用户目录，[第 566 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L562-L571)也会拿九点和删除时刻十点比较。九点太早，程序报 `StalePreferenceUpdateError`，没有再写任何文件。代码里虽然有 `deleted.pop`，取出的只是内存里的标记。这次没有保存新状态，磁盘上的标记仍在。

### 再删一次又会怎样？

- 已经有标记，返回 `UNCHANGED` 和上次版本号，第一次的删除时刻不动。从未存过这个键，则返回 `UNCHANGED` 和版本号 0。
- 还没删除时，调用者显式给的删除时间必须比当前确认时间晚。同一时刻也会被拒绝。调用者没给时间时，[程序在当前时间和原确认时间中取较晚的一个](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L648-L658)，这条分支允许相等。
- 新增其他偏好时，[保存函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L792-L804)会把剩余标记一起按键排序写回。旧文件没有 `deleted` 也能读。重复的偏好键、重复的删除标记、同一个键又有记录又有标记，都会被[读取函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L487-L511)拒绝。

<a id="recreate"></a>

## G　同一个旧编号，为什么又能写进来？

<a class="step-link" href="#walk-G" data-jump="G01">10:00 按原键请求遗忘 · 看第 1 步 ↗</a>

把 F 重做一遍，仍然在十点删除。只改一个输入，重放者这次错把收到旧请求的十一点当成证据时间。值和编号还跟九点一模一样。你会预期旧编号挡得住这次重放吗？

[程序先比删除时间](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L562-L571)。十一点比十点晚，通过。接下来已经没有现存偏好给它比较四项了。[第 610 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L609-L627)沿用删除标记的版本号再加一。因此结果是 **`CREATED`，第 2 版**。重开后，中文要求又出现了。这个键的删除标记被移除，其他键的标记不受影响。最后一个标记消失时，文件里不再写 `deleted`。

| 回到 F 的起点，只改重放时间 | 能重建吗 | 重放以后留下什么 |
| --- | --- | --- |
| 九点，保留原时间 | 不能 | 第 1 版的删除标记 |
| 十点，和删除同一时刻 | 不能 | 同一个标记 |
| 十一点，晚于删除 | 能 | 第 2 版的偏好，值是原来的六个字 |

如果十一点真是用户再次要求保存，这条规则能让新意愿生效。G 特意保留旧编号，演示的是另一种可能。**程序单靠这份删除标记无法识别被改过时间的旧请求。** 重放历史时要带上原来的证据时间。丢掉它，[程序默认取当前时间](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L549-L551)，同样可能重新建起已删的偏好。

旧接口 [`append_memory`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L683-L695)接收自由文本，整理空白后对忽略大小写的内容求摘要，取前 12 个十六进制字符拼成 `legacy.<摘要>`，来源写 `legacy-explicit`。重复保存相同内容一般只保留一条。若这条旧式偏好被删了，再把原文交给这个接口，它没有原时间可传，也有 G 的问题。两句意思相反的话还可能算出不同的键。对于「默认说哪种语言」，`response.language` 更能明确指出要替换哪条。

<a id="part-diagram"></a>

## 沿原图找出能走到用户说明的两条路

![用户记忆原图。上方由明确请求进入工具和用户目录，中央两路分别保存资料和偏好，下面是可重建的笔记与用户说明，左侧项目记忆被红叉隔开。](/s11/user-memory.svg)

[打开英文原图](/s11/user-memory-en.svg)

先沿上方深灰箭头，从白框的明确请求出发。用户可以要求保存、限时、更新或删除。浅蓝框写了资料更新工具 `update_user_profile` 和可带期限的偏好保存操作。删除工具的名字没画出来，[代码里另有 `forget_user_preference`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L1044-L1056)。蓝箭头指向深蓝色用户目录。这里要先按编号选目录，再核对 JSON 内的用户标记。

顺着两根向下的深灰箭头，目录里的文件分成两路。图的左边还有一块灰色虚框，先不要沿红色虚线把它接进来。

| 位置 | 存下什么 | 沿向下的箭头会看到什么 |
| --- | --- | --- |
| 中间的绿色框 | `profile.json`，稳定资料。只改指定字段，拒绝未知字段 | 绿线指向可重建的 `persona/user.md`，描述用户 |
| 右边的橙色框 | `preferences.json`，按键管理的记录。能看版本、期限、来源编号，拒绝过早的变更 | 橙线指向可重建的 `MEMORY.md`，只显示有效偏好 |
| 左边带红叉的灰框 | s10 项目决策与约定，归各自工作区管理 | 红叉切断了通往用户文件的虚线。甲的两条路径到此为止 |

橙框上方那行小字说明外围程序可以附上 s09 的事件编号。下方两根斜箭头把资料和偏好合到深色的用户说明框。图底还写着，过期偏好可以留在 JSON 中备查，s15 可以一起使用项目说明和用户说明，两份记录仍分别管理。图的副标题说「保留历史」，要结合 B、E、F 来读。过期值可以留下，同键被替换的旧版本不会逐版归档，删除标记也不保存旧值。

对照[原章代码关系图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/README.md#L45-L64)，可以补上两条提前停止的路线。收到偏好键、值和可选期限后，A 在四项相同且没有新证据时就返回，不会走到橙框下方的写入动作。到了 E，记录已经在橙框里，却在查询时因过期被筛掉。合并好用户说明，最后才交给助手组装模型输入。

<a id="profile"></a>

## 「叫我小林」改成「叫我阿林」，要重写所有资料吗？

和偏好一样，资料只在明确填写或请求保存时更新。不能凭说话语气推断永久资料。沿绿色路线看下面的改动。原来 `name` 和 `call_them` 都是「小林」，`timezone` 是 `UTC+8`。

```python
result = person.update_profile({
    "call_them": "阿林",
    "timezone": None,
})
```

`name` 没出现在请求里，保留「小林」。`call_them` 更新为「阿林」。`None` 在这里表示明确删去时区。原章中文例子把名字填成「老王」，称呼填成「王哥」，英文例子两项都填 Alex。这两个字段可以相同，也可以分开改。

[`update_profile`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L434-L471)把这次改过的字段名按字母顺序放进 `changed`。同值重试、删除本来就没有的字段，名字会进 `unchanged`。只有资料真的变化才替换 JSON。即使所有字段都没变化，仍会检查可读的资料笔记是否需要修复。

### 可以填哪些内容？

原图列了 `name`、`call_them`、`timezone`、`notes`。[完整清单](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L87-L95)还包括代词 `pronouns` 和城市 `city`。未知字段会被拒绝。每个资料值都得是字符串，去掉首尾空白并把连续空白合成一个空格后，长度为 1 到 1,000 个字符。字典、列表、数字和布尔值都会被拒绝。即使前一个名字合法，只要后一个城市不合法，整次更新都不会写入。

[读旧资料](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L425-L432)也用[同一套校验](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L336-L345)。文件里的 `{"name": null}` 不能当作删除请求，会报 `UserMemoryValidationError`，不生成虚假的 `Name: None`，不覆盖原资料和笔记。若旧程序早就把错误类型转成字符串，仅凭这些规则无法识别，仍需查原始依据。

偏好的校验另有范围。这里的 4,000 指单个偏好值允许的字符数，和前章三层示意图中的「每会话 4,000 字符」含义不同。

| 输入 | [整理与限制](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L316-L360) |
| --- | --- |
| 偏好键 | 去两端空白，忽略大小写后，只允许小写英文字母和数字组成的词段，段间可用一个点、下划线或短横线 |
| 偏好值、来源 | 通用清理函数先转成文字、合并空白，不能为空。值最多 4,000 字符，来源最多 100 字符。默认来源为 `explicit` |
| 来源编号 | 可以不传。传入时须为 1 到 200 个字符，首字符须为英文字母或数字，后面还可用 `. _ : / -` 这五种符号。格式通过不证明事件确实存在 |
| 期限 | 可以不传。传入时要有时区，且晚于证据时间 |

<a id="repair"></a>

## 写完 JSON，更新笔记时出错了怎么办？

小林从上海搬到北京，请助手更新城市。如果程序已把 `Beijing` 写进 `profile.json`，更新 `persona/user.md` 却失败了，下一次模型会读到 `Shanghai` 吗？

先拆开一次文件替换。[`_atomic_write_text`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L838-L861)在目标所在目录建临时文件，记下路径，把整理好的文字写进去。`flush` 把程序缓冲的内容交给系统，`fsync` 请求同步到存储设备，最后 `os.replace` 把完成的文件换到目标位置。读者看到的是替换前或替换后的一整份目标文件，这叫**原子替换**。

如果写入、刷新、同步或替换时报错，程序在 `finally` 里尝试清理临时文件，让调用方知道失败。[原测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_user_memory.py#L56-L92)分别让这四步报错，分别检查原文件还在、首次写入时目标仍不存在、临时文件已清理、解除故障后可以重试。保护目标和清掉临时副本是两件事。这里没有验证强制终止、断电或清理本身失败时仍能清干净。

这层保证只涉及一次文件替换。JSON 和笔记分别写入，第二次失败不会撤销第一次。对上面的城市问题，先问是谁在读。

| 下一步 | 实际处理 |
| --- | --- |
| `read_profile()` | 只读 JSON，得到北京，旧笔记不动 |
| [`load_identity()`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L714-L727) 或再次提交同一资料 | 从 JSON 重算应有的文字，和现有笔记比较。缺失、过时或应清空时修复，已经一致则不重写 |
| 身份已建立，再取用户说明 | 先加载身份并修复资料，成功时读到北京。修复仍失败就上报异常，不拿旧城市冒充成功结果 |

[资料投影](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L806-L823)按固定顺序输出名字、称呼、代词、城市、时区和备注，只列仍然有值的字段。字段删掉以后，重建的笔记也不再显示它。即使显式传了 `as_of`，资料仍取当前值，也可能修复 `persona/user.md`。

偏好这边有个差别。本机故意把 `MEMORY.md` 写成「旧文本」，再做一次 A。`UNCHANGED` 直接返回，旧文本原样留在笔记里。随后不带查询时刻调用 `read_memory()`，笔记才重新出现中文要求。资料的同值重试则直接修好了旧资料笔记。

### 重开时会自动把旧文件升级吗？

[读 JSON](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L752-L777)时，文件不存在就按空资料或空偏好处理。已有文件要能解析成对象、用户标记相符且格式版本受支持。当前写入版本为 2，仍能读版本 1。偏好和删除标记分别存为数组。读取[偏好条目](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L188-L227)和[删除标记](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L239-L254)时还检查键、时间和正整数版本等信息。

旧偏好缺少 `expires_at` 和 `source_event_id` 时按 `None` 处理。单独读取不会为升级而改写 JSON。[下一次真的写入该文件](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L779-L804)时才存为第 2 版格式。文件的 `schema_version` 表示程序怎样理解整份文件，偏好的 `revision` 表示这一条改了几版，两者各自变化。

<a id="identity"></a>

## 已经写了偏好，模型就能看见吗？

这次换一个全新的用户目录，只存下中文偏好。`read_memory()` 能读到这句话。接着调用 [`get_context_for_agent()`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L729-L748)，本机却只得到 `(user identity not yet established)`，意思是身份还没建好。

原来图里黑框之前还有一个条件。用户资料不能为空，同时得有两份描述助手自己的文件。程序按下表顺序组装给模型看的说明。

| 说明段 | 从哪里读 | 在小林的例子里能看到什么 |
| --- | --- | --- |
| `Assistant values` | `persona/core.md` | 助手做事的原则和边界 |
| `Assistant identity` | `persona/identity.md` | 助手的名字、类型和表情符号 |
| `User profile` | 从 `profile.json` 生成的 `persona/user.md` | 名字、称呼、时区等当前资料 |
| `Explicit user preferences (cross-project)` | 从 `preferences.json` 筛出的有效偏好 | `response.language` 和中文要求。没剩有效偏好时整段省去 |

前两份文件独立保存，后两份可读笔记可以重建。它们都在该用户自己的目录下。默认根目录是 [`~/.learn_workbuddy/user-memory/`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L84-L86)，其中 `~` 指本机用户的主目录。教学程序允许[另指定教学根目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/mini_workbuddy/paths.py#L7-L15)。本课所有文件都在隔离的临时目录。

### 第一次打开时，谁来建立身份？

[交互入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L1135-L1155)看到身份未建好，或者 `persona/bootstrap.md` 还在，就进入首次引导。这个文件放一次性的提问说明。只在它缺失时创建，中断后再进来，原有说明仍在。

1. [引导模板](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L98-L108)让助手询问名字、称呼，必要时问城市或时区，再请用户给出一条跨项目的交流偏好，给助手选名字和表情。默认的[助手原则](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L111-L128)强调诚实、动手解决问题、默认简明，不猜接口，先了解文件，破坏性操作前询问，语气直接、温和、尊重用户。
2. [首次引导助手](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L874-L913)把原则和说明交给模型，只提供 `save_identity`。工具要求用户名、称呼、助手名、表情、偏好键和值，城市和时区可选。它要求用户明确提供信息，不能凭语气猜。
3. [收到工具请求](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L943-L967)，程序把 `user_name` 换成资料字段 `name`，将助手名、桌面助手类型和表情整理成文字。[先保存两份助手文件、再更新资料](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L699-L712)，另调用 `set_preference` 保存偏好。[删除引导文件前](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L400-L421)还会检查身份。完成标记为真且引导文件已移除，才算结束。

本机把虚构数据直接交到第 3 步，验证了小蜂的身份、中文偏好和引导结束状态。这条调用没有给来源编号，来源使用默认的 `explicit`。这些结果来自直接调用保存方法，未运行模型对话。

<a id="tools"></a>

## 下次说「忘掉它」，谁有权决定删什么？

如果笔记里引用了一位同事的话「以后用英文」，该改小林的偏好吗？如果小林只说「这次多解释两句」，又该把「详细」设为永久默认吗？直接保存每一句话，会把别人的话或临时要求当成长期意愿。等他想撤回时，你甚至说不清当初为什么保存。

[普通助手的系统说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L991-L1000)要求模型只在用户明确提出时写入，临时偏好带期限，项目约定留给工作区。模型提出工具请求，由程序分派。对照[工具声明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L1002-L1057)和[实际调用](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L1087-L1111)，看看各自能决定什么。

| 工具 | 声明给模型的输入 | 程序怎样处理 |
| --- | --- | --- |
| `update_user_profile` | 资料清单中的字符串字段 | 转交局部更新方法。直接用 Python 可以传 `None` 删除字段，声明中没列这个选项 |
| `save_user_preference` | 必填 `key`、`value`，可选 `expires_at` | 固定来源为 `model_tool`，空期限当未指定，只转交可选的期限，不转交模型附带的确认时间或事件编号 |
| `forget_user_preference` | 只有必填的 `key` | 按确切的键删除，来源为 `model_tool`，删除时间由程序决定 |
| `bash` | 一条命令 | [有单独的执行路径](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L1113-L1132)，不经过上述三种记忆写入方法 |

[原文谈来源时](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/README.md#L166-L170)简写了值和期限，实际还必须指定键。A 到 G 直接调用存储方法，由调用者附上证据。普通助手的保存分支没有自动查 s09 日志。本机额外塞进一个虚构来源编号，重读记录仍然是 `None`。这里观察到的是分派器没有转交它。

还有一处容易误解。本机按键遗忘后，文件中已经没有偏好原值，[删除方法的返回值](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L659-L668)却含有 `previous_value`。分派器会把这个结果转成 JSON 回信。遗忘改变了以后从这份用户记忆里取得的说明，无法抹掉已经发生的谈话，也不能保证这轮回信里没有旧文字。

### 模型说要删，程序会再问用户一次吗？

本章没有实现这道确认。文件内容、命令输出都可能混有诱导文字，仅靠提示和工具描述挡不住误调用。实际接入时，可以用执行前询问机制（ASK）向用户展示具体的键，确认后再执行，记录授权和结果。原章借用了「可以要求助手遗忘」这个想法，没有验证任何在用产品的行为。

[引导对话](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L915-L941)和[普通对话](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L1059-L1085)都把用户输入和助手响应放进消息列表。遇到 `tool_use`，前者只处理 `save_identity`，后者依次分派每个工具块。程序用调用编号配对回执，放进 `user` 消息，再问模型。收到其他停止原因后，拼接最后答复的文字。两者给出的单次输出上限分别为 4,000 和 8,000 个词元，这个数没有限制工具往返的次数。

普通分派器遇到未知工具会回一条错误。命令路径只做少数危险字样检查，在当前工作目录启动命令，超时为 120 秒，合并输出和错误文字后最多返回 50,000 个字符，空结果另有占位提示。这段检查不具备完整的权限隔离能力。本章的实验没有启动命令或模型。

<a id="practice"></a>

## 怎样离线复核结论？

先看[学习导览入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L53-L65)。在固定版仓库根目录运行第一条，只会打印章节关系、学习材料与新增能力，然后退出。它没有执行写入、重试或遗忘。第二条才让原测试创建样本来验证这些行为。运行测试需要仓库里的公共模块、测试替身和 Python 测试依赖。

```sh
python3 s11_user_memory/code.py --demo
python3 -m pytest -q tests/test_user_memory.py tests/test_s11_preference_forget.py tests/test_s11_preference_forget_adversarial.py
```

本机在空白教学目录中只放入固定版所需材料，使用上游模型客户端替身，禁用外部配置加载、联网和子进程。用 Python 3.14.4 运行了上面三份测试文件，共 67 项通过。

- [资料和偏好 54 项](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_user_memory.py#L56-L540)检查资料合法性、四个阶段的写入失败、投影修复、重开、用户隔离、版本、期限、编号和兼容读取。
- [遗忘 10 项](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s11_preference_forget.py#L70-L187)检查工具声明、删除、重试、旧证据、再创建、其他写入与用户范围。
- [边界 3 项](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s11_preference_forget_adversarial.py#L70-L157)把相同时刻写成不同时区，测试刚好多一微秒、多次删除重建和保留另一个键的标记。

[上游运行说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/README.md#L291-L318)还列出全仓检查 `scripts/verify.py` 和真实模型交互，这两条路线没有运行。不带 `--demo` 直接启动脚本会进入需要模型配置的交互程序。`MODEL_ID` 选择模型，`WORKBUDDY_USER_ID` 指定用户，默认 `local-user`，`WORKBUDDY_HOME` 用来改教学根目录。

[交互命令](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L1155-L1187)里，`/profile` 看资料，`/memory` 看当前偏好，`/identity` 看组装的用户说明，`q`、`quit`、`exit`、输入结束或键盘中断退出。`/reset-id` 会移除当前用户这七个文件，再创建引导说明，等待重启。它不清理同目录下的其他用户。想只撤回一条偏好时，整套重置会多删很多内容。

<a id="challenge"></a>

## 独立挑战　把来源编号拿掉，十点的改动还能成功吗？

换成编辑器缩进偏好 `editor.indent`。两份独立副本都在九点存了 `tabs`。所有请求都没有事件编号，没有期限，来源相同。

1. 第一份副本在十一点又收到 `tabs`。调用者显式填写了十一点。第二份副本也在十一点收到 `tabs`，但没有填写时间，只让程序自己看钟。
2. 随后两边都收到延迟送达的 `spaces`，证据时间为十点。

先写下两边最终的值和版本号。假如只检查版本号，能发现处理错了吗？请找出程序最早在哪里决定是否要读时钟，又在哪里判断是不是新证据，再选一项能区分两边的检查。

<details>
<summary>核对十一点发生的事，再看十点那次请求</summary>

[第 550 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L549-L551)在第一份副本直接使用传入的时间，在第二份才取程序时钟。两边取得相同的十一点。[第 579 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/code.py#L576-L582)仍会检查调用者是否明确给了时间。第一份把十一点当作新确认，已经是 `tabs` 第 2 版，拒绝十点的冲突。第二份在十一点只重试了一次，记录仍停在九点。十点的改动能成功，得到 `spaces` 第 2 版。只查最终版本号，两边都是 2。可以比较最终的值或 `updated_at`，也可以先检查十一点那次有没有写 JSON。

</details>

### 把原章的三道设计题接下去

1. 现在只存一个事件编号。如果改成最多保存三条证据，第四条来了淘汰谁？让一条已保留的证据重试，再让被淘汰的旧证据重试，分别检查版本和时间。写清有限的记录能保证到哪一步。
2. 一条临时偏好正午失效，十一点五十分询问是否续期。把用户同意、拒绝和没有回复分开，检查哪种情况能改动期限。比较自动续期和等待确认究竟由谁决定。
3. [s15 的优先级](/zh/s15/#source/s15/A/1/0/162)依次为本轮要求、项目覆盖、用户默认。设计由可信程序把本章偏好转成 `user_default` 候选的办法。若模型在内容里声称自己是 `current_turn` 或 `workspace_override`，怎样验证实际优先级没有改变？必需的安全规则独立于这三档。

<a id="next"></a>

## 换台设备，要找当初那段讨论怎么办？

小林换到项目乙，仍希望助手用中文回答。如果身份已建立，偏好仍然有效，程序读同一份用户目录就能沿用它。甲的路径约定则由甲的工作区保管。两者可以一起进入某轮模型输入，先后顺序、能放多少、遇到冲突用哪条，都可以交给后面的组装步骤决定。

现在小林换了一台设备，问「上次为什么要在对读笔记里保留两份 README 的相对路径？」本机的语言偏好回答不了这个问题。即使远端账号下另有个人资料和当时的讨论，也没必要把所有旧对话一起交给模型。

s12 会从当前问题出发，查看[怎样召回相关记录](/zh/s12/#source/s12/A/1/0/839)，以及[每个结果怎样带上出处、排名和得分](/zh/s12/#source/s12/A/1/0/330)。本章没有自动上传项目日志。刚才从本机遗忘一条偏好，也没有调用[远端的撤回方法](/zh/s12/#source/s12/A/1/0/772)。下一章再去查，哪条记录仍然存着，哪一条还会被这次查询选中。

[本章完整源码](/s11/code.py) · [上游中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/README.md) · [上游英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s11_user_memory/README.en.md) · [独立教学项目说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)

[进入 s12，查明检索词能命中哪条记忆 →](/zh/s12/)