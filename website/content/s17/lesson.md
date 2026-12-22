

## 文档在本地，问题清单在另一头

[上一章](/zh/s16/)里，docs-check 可以检查项目的 docs 目录。你把一处过时的安装说明改好了，准备提交前又想到一件事。

> 这份说明还有哪些问题没关？去 GitHub 上的 demo/docs 仓库看一眼。

技能教助手怎么检查文档。如果仓库的问题清单并不在本地，多写几句检查步骤，助手也读不到它。现在得接入一种新工具。

你在设置里信任了 GitHub。服务一栏显示「已连接，2 个工具」。可助手只看见 1 个，真正发出的请求还是 0 次。**三个数字能同时成立吗？**

我们拿一个虚构仓库做实验。阅读时随时留意四件事。服务连上了吗？当前技能获准做什么？参数说明拿到了吗？模拟调用发生了几次？

这一章使用开源教学代码的模拟服务。不会访问 GitHub、提交修改或发送消息。能核对的是程序在何处放行、何处拦住请求。

<a id="part-diagram"></a>

## 先沿原图认出三种角色

![MCP 连接器生态，十二条蓝色虚线汇入协议中心，下方是发现、调用与信任选择](/s17/mcp-connectors.svg)

沿着 GitHub 下方的蓝色虚线看向中央的圆。这些虚线没有箭头，表示接入关系。外围是提供能力的服务，圆心画的是大家说话时共同遵守的约定。代表助手提问的一端是客户端。把服务能力按约定交给客户端使用的那一端，在这里叫连接器。

这套约定叫 MCP，全称 Model Context Protocol。想象一下，每接一个服务，都得给助手单独写一次「列出你能做什么」「请替我做这一件事」。换到第 40 个服务，还得改程序、再发布。把这两种问法统一起来，写连接器的人和写助手的人就能分别工作。

图里有十二条蓝色虚线。颜色用来辨认各组位置，不能据此判断信任状态。

- 上排五个绿框依次是腾讯文档、飞书、GitHub、Notion、Slack。
- 左右两个紫框是 Jira 和 Linear。
- 下排五个黄框依次是数据库、文件系统、API 服务、浏览器和更多连接器。

圆心下方的浅蓝条列出两种工具请求。原章还列了两种资源请求。下面四种都由客户端问服务端。

| 请求 | 你想知道什么 | 教学代码做到哪一步 |
|---|---|---|
| tools/list | 有哪些工具，各要什么参数 | 读取预制清单 |
| tools/call | 请运行指定工具，给我结果 | 生成模拟回执 |
| resources/list | 有哪些现成的资料 | 留作练习 |
| resources/read | 请给我这份资料的内容 | 留作练习 |

再顺着黑箭头往下看。红框表示拒绝，绿框表示信任，底栏说工具会汇入统一工具池。先别把这条箭头读成执行时间线。真正运行时，信任检查在发现工具**之前**。绿框还省去了一道判断，决定一个技能到底能用哪些工具。

[英文原图](/s17/mcp-connectors-en.svg)画的是同一组关系。[原章的流程图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/README.md#L12-L26)把这道判断单独画了出来。配置、握手、导入工具说明之后，服务的信任和技能的许可要同时成立。通过才分发调用，拒绝就返回错误。流程图中还有虚线连往运行状态，表示恢复时需要找回工具说明。教学脚本只在内存中维护状态，没实现跨进程恢复。

<a id="grant"></a>

## 先写清这一次究竟要干什么

<a class="step-link" href="#walk-A" data-jump="A01">登记三个模拟服务和当前技能的许可 · 看第 1 步 ↗</a>

这次只想查看未关闭的问题。把问题清单的工具名拆开读。

```text
mcp__github__list_issues
 │      │         └─ 服务内部的名字
 │      └─ 由哪个连接器提供
 └─ 这是外接工具
```

两个连接器都可以有一个叫 search 的工具。先加连接器的名字，再准确匹配，就能避免把两个 search 当成同一件事。

A 里的技能经过审核，获得下面这份许可。推演沿用上章 docs-check 的任务，程序里由我们显式传入许可。s17 没有自动读取上章的技能文件，也没有把本地 docs 目录变成远程仓库的授权范围。

```python
name = "mcp__github__list_issues"
grant = MCPPermissionGrant(tools={name}, network=True)
manager = ConnectorManager(MCP_CONFIG, grant)
```

[许可对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L183-L208)只回答两个问题。准许访问网络吗？名单中有这个完整工具名吗？必须两个都答「是」。这一章的 network 是教学布尔值，设为 True 也不会让模拟服务真的联网。

名单会转换成不可修改的集合。只给一个字符串或字节串会报错。每个元素要是带 `mcp__` 前缀的字符串。前缀检查并不能证明这个服务或工具真的存在。网络开关严格要求布尔值，字符串 "yes" 不行。

不传许可，[管理器默认一项也不给](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L296-L308)。即使已信任服务，默认技能仍用不了它。稍后你会看到，交互演示为了让人能试用，专门传了一份范围更大的许可。

<a id="trust"></a>

## 用户信任的是哪一个程序？

<a class="step-link" href="#walk-A" data-jump="A02">模拟用户信任 GitHub · 看第 2 步 ↗</a>

管理员配置里，mcpServers 下面每个名字对应一份启动说明。command 是启动程序，args 是参数，env 是运行时环境。原章以 npx 启动独立服务为例。教学脚本使用[写在代码里的三份配置](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L91-L109)，分别对应 GitHub、飞书、Notion，既不读取你的连接器设置，也不按这里的命令启动程序。

为什么配置好还要问用户？真正的连接器可能运行外部程序并接触本机资料。知道怎样启动一个程序，不代表用户同意它运行。先看 GitHub 这一项从配置到就绪要经过哪些变化。

| 状态 | 这一刻有什么 | 技能能否从目录看到工具 |
|---|---|---|
| configured | 有配置，原文借这个词描述准备阶段 | 还不能 |
| disconnected | 已建对象，尚未连接 | 不能 |
| trusted | 用户已确认，准备连接 | 不能 |
| connecting | 正在取得工具清单 | 不能 |
| connected | 工具清单已经回来 | 还要看许可 |

[构造连接器](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L226-L257)从 disconnected 开始。A 调用 [trust_connector](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L340-L348)，先把 trusted 标记设为真，再连接。脚本很快连着经过两个中间状态。B 唯一的改动是没有信任 GitHub。它就留在起点，模拟的工具发现函数一次也没进。

图里的 Deny 表示不激活。脚本没有单独的拒绝命令。即便直接调用未受信连接器的 connect，源码也会先返回 False。

原章另举了桌面应用的设计例子。[用户和项目的配置位置](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/README.md#L234-L265)分别写作 `~/.workbuddy/mcp.json` 与 `connectors/default/mcp.json`。设置界面可把未确认的服务显示为 Not Trusted。用户点击 Trust 后，将标记和时间写入 connector_trust.json，由辅助进程管理各个 Node.js 子进程，经标准输入输出交换 JSON-RPC 消息，再通过远程过程调用把状态送回界面。这里的示例只改变 Python 对象，没启动这些进程，也没有落盘保存信任。

<a id="discover"></a>

## 服务交给管理器两张说明卡

<a class="step-link" href="#walk-A" data-jump="A03">经 connecting 取得预制清单 · 看第 3 步 ↗</a>

A 连接成功后，[模拟 tools/list](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L259-L276)读到了 GitHub 提供的两项能力。一项可以创建合并请求，另一项可以查问题。这个「2」是服务交给管理器的数量。

每张卡都有服务内部的名字、简短说明和输入格式。输入格式也叫 schema，列出参数名、类型和必填项。程序给工具加上完整前缀，把 inputSchema 转成 input_schema，还保留提供服务的连接器和原名。稍后真正分发时，还得把前缀取下来。

[四项模拟工具](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L117-L176)可以在这里对着看。必填信息只表示说明卡上的要求，先别假设程序已经逐项验证了它们。

| 服务 | 服务内部的名字 | 必填信息 | 还可以给什么 |
|---|---|---|---|
| GitHub | create_pull_request | repo、title、head、base | body 正文 |
| GitHub | list_issues | repo 仓库 | state 可选 open、closed、all |
| 飞书 | send_message | chat_id、text | msg_type 可选 text、markdown |
| Notion | search_pages | query | 整数 limit |

原图的生态比这四张卡大得多。原章还举了腾讯文档读写、飞书文档、Notion 页面管理、钉钉消息和审批、企业微信消息、ardot 设计工具等例子。这些例子不会凭空出现在教学程序的清单里。

<a id="part-catalog"></a>

## 服务有两项，为什么技能只看见一项？

<a class="step-link" href="#walk-A" data-jump="A04">按连接状态、网络和完整工具名筛选 · 看第 4 步 ↗</a>

回到开头的三个数字。GitHub 的两张说明卡都到了。程序再拿出当前技能的名单，逐个比对。

| 案例 | GitHub 发现几项 | 可联网 | 名单里有查问题吗 | 技能目录几项 |
|---|---|---|---|---|
| A 按原计划 | 2 | 是 | 有 | 1 |
| B 未信任 | 0 | 是 | 有 | 0 |
| C 只关网络 | 2 | 否 | 有 | 0 |
| D 只去掉工具名 | 2 | 是 | 没有 | 0 |

[管理器生成目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L357-L372)时，先看是否连接，再看当前许可。原章的工具发现示意代码把过滤放在导入时。这里先保存服务的完整清单，再给技能筛出能用的部分。所以 D 里管理器仍拿到了两项。我们故意断言「D 信任了服务，因此技能能看见两项」，实测断言失败。

A 的[目录片段](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L420-L428)只有一行工具简介。

```text
<available_deferred_tools>
- mcp__github__list_issues: List issues on a GitHub repository.
</available_deferred_tools>
```

现在三个数字就都说得通了。服务有 2 项，技能目录有 1 项，远程工具还没有被调用过。目录中也还没有 repo、state 的参数说明。

若有 40 个服务，每个提供 10 个工具，一开始就把 400 张说明卡都塞进提示，既挤占 [s15 的上下文预算](/zh/s15/)，也使选择更困难。这里先给短目录，等需要时再交付一张完整说明。管理器在发现阶段已经拿到了所有卡片，延迟的是把说明交给模型。原文拿 ImageGen 和 LSP 作类比，本章没注册这两种工具。

还有一个容易看错的地方。空目录时，脚本一律提示没有连接器连上。C 和 D 明明已经连接。完整系统提示的固定示例里还提到了创建合并请求，即使技能只有查问题的许可。要判断能不能用，请核对实际目录、许可和调用结果，不能只找某一句提示或某个名字。

<a id="shape"></a>

## 只查一个工具，为什么还要一对方括号？

<a class="step-link" href="#walk-A" data-jump="A05">检查 tool_names 的外层类型 · 看第 5 步 ↗</a>

助手从短目录知道可以查问题，但还不知道怎样填写仓库名。先把想查的工具名交给 ToolSearch。

```json
{"tool_names": ["mcp__github__list_issues"]}
```

G 只删掉这对方括号，传入一个字符串。人读起来觉得差不多，[分发函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L502-L521)却会直接回一句「tool_names 必须是由工具名组成的数组」。管理器的查找函数一次也没进。否则逐项遍历字符串，每个字母都会被当成一个工具名。

省略 tool_names，脚本默认用空列表，和显式给空列表一样，得到 `[]`。传 null、数字或对象会返回格式错误。输入说明要求元素都是字符串，代码这里只检查外层是不是列表。上游还测了列表子类、字符串子类和可用于集合查找的非字符串元素。不能由此推断所有元素类型都经过了完整验证。

<a id="search"></a>

## 看见名字以后，还要再检查一次

<a class="step-link" href="#walk-A" data-jump="A06">先查许可，再匹配已连接的服务工具 · 看第 6 步 ↗</a>

A 中只有一个名字，所以管理器收到一次[查询参数说明的请求](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L374-L395)。它先核对许可，再去已经连接的服务里找同名工具，把完整说明放进缓存，最后返回给调用方。这个缓存记录已经查过哪些工具。

找到的说明里，repo 是必填的字符串，state 可以填 open。于是我们准备好下一次请求。**此时仍未查过任何问题。**

```json
{
  "toolName": "mcp__github__list_issues",
  "params": {"repo": "demo/docs", "state": "open"}
}
```

B、C、D 的目录都为空。为了验证原因，我们仍然把同一个完整名字送给它们。真实使用中不需要跟着错误继续执行。

- B 许可齐备，查不到已连接的服务。管理器返回 None，外层把它写成找不到工具。
- C 先收到 `permission_denied`，原因是未允许联网。
- D 也收到 `permission_denied`，理由换成技能没有声明该工具。

三者都没有把参数说明写进缓存。ToolSearch 可以一次查多个名字，按原列表顺序逐项返回。一个可读的拒绝对象也会列在其中，要看有没有 input_schema 才知道是否拿到了真正的说明。

<a id="change"></a>

## 在查询和执行之间，谁改了什么？

<a class="step-link" href="#walk-A" data-jump="A07">不改服务和授权，准备执行请求 · 看第 7 步 ↗</a>

先停在 A 刚取到参数说明的地方。你还没有点执行。这时，可能发生三件事。

- E 收到一份新的空许可，原来的网络访问和工具许可都撤销了。
- F 网络许可没动，GitHub 连接器却断开了。
- H 工作区又下发了一遍原先那份许可，内容一个字也没改。

先猜一猜，哪种情况下参数说明还留在缓存里？

[替换许可](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L310-L313)会清空已经装载的说明，无论新旧内容是否相等，所以 E 和 H 都要清。F 调用的是另一个对象的 [disconnect](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L254-L257)，它把状态改成未连接，清空自己的工具清单。管理器的说明缓存和服务的信任标记却都还在。

| 此刻 | GitHub 状态 | 当前技能仍允许查问题 | 已查说明仍在缓存 |
|---|---|---|---|
| A 原样 | 已连接 | 是 | 在 |
| E 撤销许可 | 已连接 | 否 | 不在 |
| F 断开服务 | 未连接 | 是 | 在 |
| H 重装原许可 | 已连接 | 是 | 不在 |

同样叫「清空」，得说清清的是谁手里的哪份东西。接下来把准备好的请求逐道交给 DeferExecuteTool，看看它先检查哪一项。

<a id="recheck"></a>

## 第一道检查，现在还有资格吗？

<a class="step-link" href="#walk-A" data-jump="A08">再查当前网络许可和名单 · 看第 8 步 ↗</a>

从刚才取得说明到现在准备执行，中间隔着一段时间。若只在查询时核过许可，E 就会拿着过期的结论继续。工程里把这类检查和使用之间的时间差称为 TOCTOU。

[执行入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L397-L406)重新读取当前许可。E 直接返回 permission_denied。因为网络和名单都收回了，按源码的判定顺序，先报告没有网络许可。即便缓存也已清空，这次还没走到检查缓存的地方。

C、D 原本就没获准，直接送入执行请求也分别因网络、名单被拒。A、B、F、G、H 才进入下一步。这里能证明的是执行时会复查这份许可，不能据此承诺并发运行时每个状态变化都受保护。

<a id="cache"></a>

## 第二道检查，这个名字的参数说明还在吗？

<a class="step-link" href="#walk-A" data-jump="A09">核对说明是否还在缓存 · 看第 9 步 ↗</a>

[程序检查缓存里有没有完整工具名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L408-L410)。B、G、H 三次都返回 schema not loaded，提示先用 ToolSearch。

- B 没信任服务，查询时找不到工具。先确认是否应该接入服务。
- G 请求格式有误。补回方括号再查，实测能成功装载并完成一次模拟调用。
- H 重新安装许可抹掉了缓存。即便许可内容相同，也需要重新查询。

只看最后那句报错，很容易叫这三位用户一起重试。只有弄清上一步发生了什么，才知道重试有没有用。

A 和 F 都保留了说明。如果你负责写下一行程序，还需要检查什么？

<a id="route"></a>

## 第三道检查，眼下还能找到谁来做？

<a class="step-link" href="#walk-A" data-jump="A10">匹配服务清单里的完整工具名 · 看第 10 步 ↗</a>

[分发时](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L412-L418)，管理器遍历各连接器手里的工具，拿完整名字逐项比较。A 找到匹配项，取出原名 list_issues，连同参数交给 GitHub 模拟服务。这里不会再把带前缀的长名字传给服务。

F 已经断开，服务手里的清单是空的。虽然缓存通过，管理器仍找不到可分发的工具，最终返回找不到工具。这里没有单独比较连接状态，靠的是正常断开流程确实把清单清掉了。这个细节决定了后面那道挑战的答案。

<a id="result"></a>

## 只有 A 拿到了模拟回执

<a class="step-link" href="#walk-A" data-jump="A11">核对首次模拟调用次数 · 看第 11 步 ↗</a>

[模拟服务](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L278-L290)返回的内容如下。它说明程序按正确的名字和参数走到了服务入口。

```json
{
  "status": "ok",
  "connector": "github",
  "tool": "list_issues",
  "params": {"repo": "demo/docs", "state": "open"},
  "result": "Simulated response from github.list_issues"
}
```

你能从这里得出「没有未关闭的问题」吗？不能。回执里根本没有实际的问题清单。再做一个独立的反例，已获许可且查过说明后，把 params 换成空对象。这个模拟服务仍然回 ok。说明卡要求填写 repo，教学分发器却没有照着那张卡逐项验证参数。给应用加上真实服务前，需要补足参数和资源范围的检查。

下表按每组的**首次请求**统计。故意提交的错误请求、后来的纠正和重连实验分开计算。表中查找次数是进入管理器 tool_search 的次数，调用次数是进入模拟服务 call_tool 的次数。没有真实的网络调用。

| 案例 | 相对 A 只改这一处 | 查找次数 | 首次执行结果 | 模拟调用次数 |
|---|---|---|---|---|
| A | 无 | 1 | 返回模拟回执 | 1 |
| B | 没信任 | 1 | 没有说明 | 0 |
| C | 不许联网 | 1 | 网络被拒 | 0 |
| D | 工具不在名单 | 1 | 工具被拒 | 0 |
| E | 查询后撤销许可 | 1 | 网络被拒 | 0 |
| F | 查询后断开服务 | 1 | 找不到工具 | 0 |
| G | 查询名单写成字符串 | 0 | 没有说明 | 0 |
| H | 查询后重新安装原许可 | 1 | 没有说明 | 0 |

这些数字来自上游教学代码的本机离线运行。推演把相同调用中的判断拆成几步，方便你对照。若某一步已返回，之后的格子只解释哪些检查没有发生。实用的审计记录至少应让人分清许可变更、查询是否进了管理器、缓存是否命中、服务是否被调用。示例中的计数由外层实验记录，教学类本身没有建完整的审计系统。

<a id="loop"></a>

## 模型这一端收到了什么？

回到原章的工具池示意图。左侧列着 bash、read、write、glob、grep 一类内置工具。右侧列出 GitHub、飞书和 Notion 工具。图中 create_pr、send_msg、search 是缩写。真正发送请求时要用程序登记的完整名字。

[本章实际对模型提供的接口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L483-L500)只有三项。内置 bash 可以直接分发，外接工具要经过 ToolSearch 和 DeferExecuteTool。前者取 tool_names 数组，后者取 toolName 和 params。把外接工具的完整名直接当作顶层调用名送进去，分发器会返回 Unknown tool。内置命令能运行真实进程，不受这个 MCP 名单控制。我们的离线案例没有运行命令工具。

一次普通对话怎样串起两次请求？看 [MCPAgent.run](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L530-L560)。

1. 加入用户消息。每次请求都重新取得系统提示，里面有工作目录、当前短目录和调用指引，另带对话、三个工具定义和输出上限。
2. 把助手回复存进历史。如果回复要求使用工具，就逐个处理调用块。查参数说明这次，完整结果跟着调用编号回到下一条消息里。终端只预览输入的前 120 个字符和结果的前 200 个字符。
3. 下一轮模型可以据此提出执行请求。若有错误，也可以修正后再提。等回复不再要求使用工具，就显示正文并结束本轮。

上游测试用模型替身给出了错误请求，再发正确请求，核对了回传与继续运行。这里没有接通真实模型，不能从中推断模型会自行纠正所有错误。

<a id="practice"></a>

## 不接入真实服务，也能核对这几步

在上游仓库的隔离副本里，可以先看课程位置，再运行针对本章的离线测试。第一条只打印学习说明。第二条使用测试替身，需有 Python 和 pytest。

```bash
python s17_mcp_connectors/code.py --demo
python -m pytest -q -k s17 tests/test_skill_permissions.py tests/test_s17_toolsearch_tool_names_type.py tests/test_s17_toolsearch_adversarial.py
```

本机在临时目录核对了这三份文件。技能许可 4 项、名单类型 21 项、错误输入与恢复 9 项，共 34 项通过。同一文件中另 9 项只针对 s16，这次未跑。上述 A 至 H 则是另外设计的实验。使用教学服务替身和合成输入，停用本地配置加载，阻止网络和外部进程。

想自己沿着 A 走一遍，可以在[上游权限测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_skill_permissions.py#L218-L274)已有的 s17 测试夹具中用下面这段。这里直接调用管理器，所以检验请求格式的 G 还要从外层分发器进入。

```python
def test_docs_check(s17):
    name = "mcp__github__list_issues"
    grant = s17.MCPPermissionGrant(tools={name}, network=True)
    m = s17.ConnectorManager(s17.MCP_CONFIG, grant)
    assert m.trust_connector("github")
    assert len(m.connectors["github"].tools) == 2
    assert len(m.get_deferred_tools_list()) == 1
    assert "input_schema" in m.tool_search(name)
    params = {"repo": "demo/docs", "state": "open"}
    result = m.defer_execute_tool(name, params)
    assert "Simulated response from github.list_issues" in result
```

原章还给出了两条入口。运行 `python -m pytest -q tests/test_skill_permissions.py` 会连同 s16 的检查一起跑。直接运行 `python s17_mcp_connectors/code.py` 则会在进入命令行之前导入客户端并检查模型配置。即使打算只输入斜杠命令，也得注意[这个启动差别](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L48-L84)。本机用替身验证了下面的命令，无需你填写密钥。

| 命令 | 在教学交互环境里观察到了什么 |
|---|---|
| /list | 三个服务起初都未连接 |
| /ctx | 起初是空目录提示 |
| /trust github | 信任并连接 GitHub，发现两项 |
| /ctx | 显示创建合并请求和查问题两项 |
| /trustall | 又接入飞书与 Notion，各一项 |
| /ctx | 现在共四个名字和简介 |
| q 或 exit | 离开交互 |

为什么此处 GitHub 显示两项，A 里却只显示一项？[交互入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/code.py#L567-L620)明确传入了覆盖四个模拟工具的 DEMO_MCP_PERMISSIONS。A 只给一项。若输入 /trust 时漏掉名字，会看到用法提示。不存在的连接器和未识别的命令也各有提示。

上游还建议让模型为深色主题创建 GitHub 合并请求，或在信任飞书后让它发一句问候。这两条属于普通模型请求，和斜杠命令不同。我们没有发出这些请求。理解本章用离线材料就够了。

<a id="challenge"></a>

## 断开再连，还得重新查说明吗？

从 F 出发。你已经查过一次说明。现在连接断开，第一次执行失败。接着让**同一个连接器对象**恢复连接，不重新设置许可。再交一次相同的执行请求。

先记下三个预测。信任标记还在吗？ToolSearch 在两次执行之间有没有再进一次管理器？第二次能收到回执吗？

如果需要提示，分别回看 disconnect 清掉的字段和 set_permission_grant 清掉的字段。

实测信任标记还在。重连重新取得工具清单，管理器沿用原来的参数说明缓存。两次执行合起来，查说明只进管理器一次，模拟服务也只收到一次调用。换成 H 那样重新设置许可，即使内容相同，也得先重新查询。

这仅说明教具在同一个进程、同一份模拟清单下怎样工作。实际应用断线后，接口定义和可用权限都可能改变。设计恢复流程时，应该决定怎样使旧说明失效，再根据当前服务和授权更新目录。

原章还留了三个实验，可以继续沿用模拟输入。

1. 给钉钉连接器添加 send_work_message，再做一个同名服务工具。检查完整前缀能否让两项分开，名单只允许其中一项时目录显示什么。
2. 为 resources/list 和 resources/read 各做一个模拟响应。列出文档和读取指定文档分开判断，别把工具调用回执当作文档内容。
3. 模拟服务停止响应。让健康检查把状态退回 disconnected，从可用工具池撤下相应工具。再用刚才的重连问题，检验缓存与许可怎么处理。

[完整教学源码](/s17/code.py) · [中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/README.md) · [英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s17_mcp_connectors/README.en.md) · [许可](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE) · [署名说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md)。架构示例取自开源教材，未验证商业产品内部实现。

查到问题清单只解决一个操作。接下来，谁来判断哪些问题需要改架构，哪些只需要补文档？要像软件架构师或趋势研究员那样组织工作，还得把领域知识、判断方法和工具选择一起交给助手。[下一章 s18](/zh/s18/)继续看专家包如何加载。