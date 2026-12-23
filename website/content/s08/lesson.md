

## 同样是请助手查文件，把 CLI 改成 cli 会怎样？

[上一章](/zh/s07/)里，你重新打开 `sess_0001`，接手工作的程序已经换了一代，会话编号却没变。现在你想继续对照项目根目录和第一章目录里的两份 README。先找相关文件，再解释两份说明有什么区别。这两件事都要请同一个模型来做吗？

先做一次更小的实验。用同一段程序，请助手完成同一件事，只改名字里三个字母的大小写。

```text
call CLI explore 对照两份 README
call cli explore 对照两份 README
```

两次都列出了同样三个文件名，费用却不同。能从这三个文件名猜出刚才用了哪个模型吗？还有一点值得留意。**程序给你列了文件名，未必搜过文件。**

你可以直接从本章开始。把负责一项工作的助手叫作 **Agent**。这里的 `CLI` 是面对用户的主助手的名字，取自命令行界面的英文缩写，`explore` 是要求执行的任务。程序为每次请求选择模型，这个过程叫作**模型路由**。把规则、费用和回复分开看，才能解释刚才的差异。

上章的 `craft` 说的是[会话能怎样行动](/zh/s07/#source/s07/A/1/0/115)。本章同一个词指模型档位。上章[分别保存了行动模式和模型名](/zh/s07/#source/s07/A/1/0/684)。本章[接着讨论会话运行时的选择](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L34-L39)，单独演示路由，没有启动上章的会话管理器，也不靠会话编号决定档位。

下面的 A 到 G 是七次独立对照，每次从空账本开始。网页按规则展示步骤。我们还在本机用[上游固定版](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing)核过结果。回复来自模拟函数，数字按教学示例估算，全程不需要真实模型，也不发生扣款。

<a id="ordinary"></a>

## A　先看清一次调用的先后顺序

<a class="step-link" href="#walk-A" data-jump="A01">用相同问题和 explore 任务进入通用调用 · 看第 1 步 ↗</a>

从大写的 `CLI` 开始。下面用 Python 拆开第一条命令。先单独查一次 `CLI` 对应哪档模型，再看真正发出请求的 `call`。

```python
router = ModelRouter()
model = router.route_request("CLI")
reply = router.call("CLI", "对照两份 README", task="explore")
```

**查到模型资料，不会给账本加一笔。** [第一个方法](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L359-L366)拿助手名称查表，先得到档位，再从该档取出模型资料。第二个方法自己也会查一次。A 到 D 的推演只跟踪 `call` 内部，单独查询以及终端为显示档位再查表的动作另算。

1. [检查入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L368-L386)。先确认助手名称不等于 `memorySelector`。这个名字有专用入口，稍后试一次就知道原因。
2. [查名字](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L127-L149)。大写 `CLI` 对应 `craft`，每一百万个词元按 15 美元估算。词元即 token，是模型处理文字时使用的小单位，长度不固定。
3. [估算用量并登记](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L388-L405)。本例没指定用量。程序把提示文字的字符数除以 4，向下取整，结果至少按 500 算。这句很短，所以给 `craft` 加 1 次调用、500 个词元。
4. 到这时才运行[模拟模型](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L227-L253)。它看到任务名 `explore` 就返回三个写好的文件名。把查表和回复分别指给别人看，你会指到两段不同的代码。

把单价换算一下。500 ÷ 1,000,000 × 15 = **0.007500 美元**。这笔用量没有计算输出长度。回复列出的是 `src/auth.py`、`src/utils.py`、`tests/test_auth.py`，全是原例给登录问题准备的名字，没有一个是我们要对照的 README。程序能跑通，任务还没完成。

<a id="lowercase"></a>

## B　大小写只改了一处，哪一行最早走向不同？

<a class="step-link" href="#walk-B" data-jump="B01">用相同问题和 explore 任务进入通用调用 · 看第 1 步 ↗</a>

把 `CLI` 改为 `cli`。先猜程序会报错、回到同一档，还是转去别处。尤其要看[查表时的第二个参数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L359-L366)。

```python
tier = self.agent_map.get(agent_name, ModelTier.DEFAULT)
return self.models[tier]
```

两个名字都通过入口检查。第一次出现不同选择的是第 365 行。字典里的键区分大小写，表里没有小写的 `cli`，于是取未命中时的值 `DEFAULT`。本章把这档叫 `default`，单价为每百万词元 3 美元。同样的 500 个词元，登记 **0.001500 美元**。模拟函数收到的任务名仍是 `explore`，回复不变。

假如日志只写 `default`，能分辨是按计划让 `Plan` 处理任务，还是有人把 `CLI` 拼错了吗？调试时最好一起记下请求的名称、是否命中、采用的档位和理由。这份程序的账本只按档位汇总，回答不了这个问题。

<a id="part-explore"></a>

## C　换成 Explore，谁决定档位，谁决定回复？

<a class="step-link" href="#walk-C" data-jump="C01">用相同问题和 explore 任务进入通用调用 · 看第 1 步 ↗</a>

这次把大写 `CLI` 换成 `Explore`，其余不动。请把 `Explore` 和 `explore` 分别圈出来。前者是助手名称，查表得到 `lite`。后者是任务名，仍让模拟模型返回三个文件名。

| 案例 | 助手名称 | 查表结果 | 登记词元 | 估算费用（美元） |
| --- | --- | --- | --- | --- |
| A | `CLI` | 命中 `craft` | 500 | 0.007500 |
| B | `cli` | 未命中，取 `default` | 500 | 0.001500 |
| C | `Explore` | 命中 `lite` | 500 | 0.000125 |

A 和 B 差五倍，A 和 C 差六十倍。现在保持 `Explore` 不动，只把任务换成 `compact`。本机得到了一段压缩过的登录问题说明，登记的仍是 `lite`。换任务可以改变这里的文字模板。

[其他预设回复](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L247-L272)也可以逐个核对。`hook_eval` 给出安全提示，`plan` 列出阅读、定位、修改、测试四步。没有命中专门的任务时，函数给出关于登录过期检查的答复。这里没有真正评估输入安全性、读文件、打补丁或跑测试。看见模型名和回复文字，同样不能推断有过这些动作。

<a id="part-diagram"></a>

## 图上写的是任务难度，程序实际查了什么？

![路由图。从蓝色路由器沿红、黄、绿三根箭头走到 craft、default 和 lite。下方单列记忆选择器的输入、档位、编号和零工具约束。](/s08/model-routing.svg)

从左边蓝色圆圈开始。盯住箭头旁的文字，再数右边的圆点。**箭头旁写着设计者怎样分配工作，圆点表示相对费用。** 回查 A、B、C 就知道，实际程序没有阅读问题后再判难度。

| 沿哪根箭头 | 原图怎样分工 | 费用标记 |
| --- | --- | --- |
| 红色向上，复杂任务 | `craft` 给直接面对用户的 CLI，用于代码生成、架构设计、复杂推理和多步规划，强调最终答复的质量 | 三点，高 |
| 黄色向右，中等任务 | `default` 给 Plan 和通用助手，适合需要理解上下文的代码探索、中等推理、执行子任务和生成文档 | 两点，中 |
| 绿色向下，简单任务 | `lite` 负责短判断、过滤、分类、格式整理等。图中并列记忆选择器、钩子评估和 Explore | 一点，低 |

黄色框里也有「代码探索」。要找的是图上适合一类工作的档位，还是程序中名为 `Explore` 的助手？前者可以讨论任务有多难，后者看[实际映射表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L129-L149)就能确定。底部三个彩点再次标记档位。白框里的箭头另讲一件事，记忆选择器只看给定候选，走轻量档，只交回允许的编号，不带工具。[英文原图](/s08/model-routing-en.svg)保留同样的箭头和图例。

### 十六个名字分别查到哪一档？

先挑容易混淆的两对。`Plan` 和 `CLI` 都可能谈规划。`summaryGenerator` 和 `contextSummary` 都会做摘要。看看设计者怎样区分工作量。

| 档位 | 名称和预期分工 |
| --- | --- |
| `craft` | `CLI` 直接和用户交谈，负责最终答复 |
| `default` | `general-purpose` 做可能用到工具的多步任务，`Plan` 规划架构，`compact` 理解并压缩对话，`contextSummary` 在上下文紧张时做摘要 |
| `default` | `agentInstructions` 处理助手指令，`fork` 分出可调用工具的子任务，`statusline-setup` 配置状态栏，`Bash` 处理命令执行 |
| `lite` | `Explore` 搜索、过滤并概括代码，`memorySelector` 在候选中选编号，`promptHookEvaluator` 对钩子的输出做简短判断。钩子是在约定时机运行的处理程序 |
| `lite` | `contentAnalyzer` 做内容分类，`terminalTitleGenerator` 写短标题，`summaryGenerator` 概括会话，`insightsAnalyzer` 做简短分析 |

[原章字符图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L95-L115)从下往上把这些名字连到三档，左轻右重。图上的 `promptHookEval` 是缩写，原样传给程序会落到 `default`。程序登记的是 `promptHookEvaluator`。原文还提到 s10。固定版的 [s10 讲工作区记忆](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s10_workspace_memory/README.md#L1)，这十六个名字就在本章定义，无需先读后面的章节。

[三档资料](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L64-L120)还包括延迟、上下文窗口、最大输出和能力标记。上下文窗口表示一次能处理多长的上下文，最大输出限制能生成多少词元。K 表示千，M 表示百万。

| 档位和示例名 | 每百万词元（美元） | 标称延迟 | 窗口 / 最大输出 | 能力标记的含义 |
| --- | --- | --- | --- | --- |
| `lite (Lightweight)` | 0.25 | 200 毫秒 | 128K / 4K | 优化成本 |
| `default (Default)` | 3 | 800 毫秒 | 200K / 24K | 调用工具 |
| `craft (Claude-4.0-Sonnet)` | 15 | 2,000 毫秒 | 200K / 24K | 推理、视觉、调用工具 |

原章把模型比作助手的处理器，设想低成本档响应快、适合同时处理较多短任务，中档兼顾能力和速度，高档留给少量关键判断。这里没有测并发能力，也没有用窗口和能力标记限制输入。把每一步都交给最贵的模型可能浪费预算，把每一步都交给便宜的模型又可能漏掉关键判断。只凭「查找」这样的关键词，也分不出找文件和查明复杂故障。

<a id="wrong"></a>

## D　既然 memorySelector 也在表里，为什么调用不了？

<a class="step-link" href="#walk-D" data-jump="D01">用相同问题和 explore 任务进入通用调用 · 看第 1 步 ↗</a>

再从 A 出发，仅把助手名称换成 `memorySelector`。你已经在绿色框里找到了它。这次会登记多少词元？

单独用 `route_request("memorySelector")` 查询，确实会查到 `lite`。但[通用调用的第一项检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L375-L380)看到这个名称就抛出 `ValueError`，提示应使用 `MemorySelectorRouter.select()`。本机把查询和调用分开计数。仅在这次 `call` 内，查表 0 次，模拟模型运行 0 次，账本也没有变化。

[类说明里有一条容易跟错的示例](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L340-L352)，它直接用 `router.call("memorySelector", …)`。在这个固定版本里照写会遇到上面的错误。原图说通用助手可以进入工具协议。设计上，通用助手可以拿着目标、上下文和工具目录发出工具请求，再由权限层决定是否读写文件或访问外部服务。这一章的 `call` 只返回模拟文字，没实现工具循环。

为什么还要专门分开？假如一段旧笔记里恰好写着「打开另一个文件」，你希望负责挑笔记的程序只选出编号，还是顺手把文件打开？下一步只让它做前一件事。

<a id="selector"></a>

## E　给出三条记忆，只选两个编号

<a class="step-link" href="#walk-E" data-jump="E01">带着问题和上限 2 进入选择器 · 看第 1 步 ↗</a>

这里的**记忆**就是以前留存的一段内容。负责从库里找出一批可能有用的记录的步骤叫**召回**。本例假定别人已经找出了三条，给每条一个稳定编号，称为 ID。选择器只在这三条里做决定，没有查询数据库的工作。

```python
router = ModelRouter()
selector = MemorySelectorRouter(router)
request = MemorySelectionRequest(
    query="对照两份 README",
    candidates=(
        MemoryCandidate("root", "项目根目录的 README"),
        MemoryCandidate("loop", "循环章节的 README"),
        MemoryCandidate("ui", "界面配色偏好"),
    ),
    limit=2,
)
result = selector.select(request)
```

读到 `limit=2`，先猜两个数字。选择器会看到几条候选？模拟模型的原始回复里又会有几个编号？

[构造候选和请求](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L158-L195)时，编号、内容和问题都不能只有空白。编号要互不重复，不能带左右方括号或换行符 `\n`，因为程序会用这些符号分隔编号。上限默认是 3，必须为正。这里的 2 限制最终选出的数量。输入候选要由上游控制规模，代码没给候选总数设硬上限。

接着，[专用入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L477-L500)调用 [`route`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L432-L444)。先查有没有工具说明，再用 `memorySelector` 查档位，确认是 `lite` 才生成路由。图中 `tools=[]` 表示工具数为零，Python 用空元组 `tools=()` 表示。

[组装提示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L446-L458)时，程序写下问题、上限和「只返回编号，不回答问题或请求工具」的要求，随后列出全部三条。最后三行是这样的。

```text
[root] 项目根目录的 README
[loop] 循环章节的 README
[ui] 界面配色偏好
```

这段提示仍很短。程序直接用选好的模型调用 `call_model`，在 `lite` 档登记 1 次、500 个词元，估算 0.000125 美元。与 C 金额相同，入口和后续处理却不同。

[模拟模型](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L238-L245)找出以左方括号开头的行，最多取前三行，截到每行的第一个右方括号。它没有按问题判断相关性，也没有读懂「上限 2」。原始答复里三个编号都有。最后，[程序核对候选名单](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L460-L475)，按回复次序选入 `root` 和 `loop`，凑齐两个就停。

| 返回对象里看哪一项 | E 的值或用途 |
| --- | --- |
| `considered_ids` | 交给选择器的三个编号，依次是 `root`、`loop`、`ui` |
| `raw_response` | 模拟模型的原始文字，含三行带方括号的编号 |
| `selected_ids` | 可供下一步使用的两个编号，依次是 `root`、`loop` |
| `route` | 档位、工具列表和本次选择的约定 |

这里说的「只交编号」指下游使用的选择结果。[返回对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L213-L220)也保留原始文字，便于复查。不能把整份原始文字当成选中的记忆。

<a id="tools"></a>

## F　只递上一份工具说明，会不会产生费用？

<a class="step-link" href="#walk-F" data-jump="F01">带着问题和上限 2 进入选择器 · 看第 1 步 ↗</a>

保持 E 的请求不变，另外递给选择器一份 `read_file` 工具说明。没有要求它真去读文件。猜猜程序是在登记费用之前还是之后拒绝？

```python
selector.select(request, tool_schemas=({"name": "read_file"},))
```

[第 439 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L432-L444)见到非空的工具说明，就抛出 `ValueError`。查表、调用、记账全是零。D 和 F 都没有调用模型。D 在通用入口因名称被拦，F 已进入专用入口，因带了工具说明被拦。

去掉工具说明，另试一次只把选择器的映射改为 `default`。这回能查表，却过不了第 442 行的档位检查，抛出 `RuntimeError`，仍然没有登记费用。即使跳过这个方法直接构造[路由对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L198-L210)，对象自己也会拒绝非空工具列表。它本身没检查模型档位，这件事由 `route` 负责。

路由对象还写了选择理由、输出上限 256 和温度 0。温度是控制生成随机性的参数。这里能核对的是这些字段的值。`call_model` 没有把温度和上限传给模拟函数。代码也没有阻止别的调用者另行使用底层函数。零工具的保证有明确范围，指这条选择流程没有给模型提供发现或执行工具的途径。

<a id="filter"></a>

## G　五个编号里，哪两个能留下？

<a class="step-link" href="#walk-G" data-jump="G01">带着问题和上限 2 进入选择器 · 看第 1 步 ↗</a>

只把 E 收到的模拟回复换成下面一行，问题和三条候选保持原样。先遮住答案，按出现次序划掉不会留下的编号。

```text
[ui][x][ui][root][loop]
```

| 读到 | 发生了什么 | 已选编号 |
| --- | --- | --- |
| 第一个 `ui` | 在候选中，收下 | `ui` |
| `x` | 候选中没有，跳过 | `ui` |
| 第二个 `ui` | 已经收过，跳过 | `ui` |
| `root` | 收下，达到上限 | `ui`、`root` |
| `loop` | 已经停止，不再检查 | `ui`、`root` |

这叫**允许名单**，只接受事先给过的编号。[实现](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L467-L475)先找方括号里的内容，按首次有效出现的顺序去重，再检查是否已够数。要是先截取前两个位置，再排除 `x`，就会漏掉 `root`。本机实测 G 和 E 的费用相同，原始回复和最终选择不同。

`ui` 是真编号，内容却在谈配色。名单能防止凭空添一条记录，不能保证选得好。把 E 的候选倒过来，原模拟函数果然选了 `ui` 和 `loop`。空候选也能构造请求，普通问题下仍发生一次轻量调用，最后选出零条。怎样找候选、打分、在同分时稳定排序、说明为什么没有命中，可以留到 [s12 的召回流程](/zh/s12/#source/s12/A/1/0/532)再读。

还有一个小陷阱。编号里不许换行，内容里却可能有多行。若正文另起一行写着 `[other]`，原模拟函数可能把它也算进前三行，挤掉真正的候选。后面的名单能去掉 `other`，无法让没进回复的编号重新出现。

[原章的两条路线图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L12-L23)至此就能连起来了。通用助手经过模型路由，选档后向费用表登记。另一条路线从问题和有限的候选出发，经专用选择器、零工具的轻量调用和编号核对，最后把选中的编号交给主助手使用。两条路线共用费用表，选择器不替主助手回答问题。接下来还要看谁把编号换回正文。

<a id="accounts"></a>

## 三笔账都在说省钱，为什么比例不同？

回到原章的登录问题。用户问「上次修那个登录 bug 的方案是什么？」如果把所有旧记录、工具说明和文件都塞进主助手一次看到的材料，主助手还得自己找重点。原章把先交给轻量模型筛一遍的办法叫「用 AI 管理 AI」。[原章还给了三种分工](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L261-L268)。轻量档先判断钩子输出是否安全，再由后续程序决定展示。也可以先搜索文件再交给主助手阅读，或先标记重要段落再交给另一档生成摘要。要检验费用，先看每笔账各自的输入和比较对象。

### 第一笔，说明文里的五十条记忆

[原文第一种估算](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L202-L259)给 `craft` 五十条记忆、三十五份工具定义、十份文件和用户问题，假设记忆里九成无关。合计按五万词元算，要 0.75 美元。

换个分工。先给 `lite` 问题和五十条记忆，让它挑三个编号，按五千词元算，花 0.00125 美元。再把三条正文和问题交给 `craft`，也按五千词元算，花 0.075 美元。总计 **0.07625 美元**，原文简写为 0.076，和 0.75 相比约省 90%。注意，这里同时减少了昂贵调用的用量，第二种输入里还少了工具定义和文件。

### 第二笔，程序里实际传入十条

[第一个演示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L507-L552)预先把三条相关记录排在最前。`mem_01` 讲登录过期，`mem_05` 讲并发登录，`mem_09` 讲认证方式迁移。后七条依次涉及 README、数据库、答复偏好、支付测试、持续集成、内存泄漏和图片加载。这里的「相关」由示例作者安排。

[把编号换回正文](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L555-L575)的代码重新遍历原候选列表。编号入选，才把原记录和问题送给 `CLI`。本机让模型倒着报 `09、05、01`，交给 `CLI` 的正文仍按原候选顺序 `01、05、09` 排。这和 G 的「选择结果按回复顺序」并不冲突。它们发生在不同的两步。

[代码比较](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L578-L591)仍给两次调用各指定五千词元，所以还是 0.07625 美元。现在假设十条全给 `craft` 只需两万词元，比较对象就变成了 0.30 美元。节省 0.22375 美元，约 **75%**。前两笔账的分级费用完全一样，改变的是拿什么来比。

### 第三笔，同样五万词元，分给五项工作

原章换了一个任务，请助手查看项目架构并修复 `src/auth.py` 的登录问题。这回两种方案的用量完全相同。试着先算第一行，再核对[比较程序](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L608-L655)。

| 工作 | 词元 | 全部按 craft 算（美元） | 分档 | 分档费用（美元） |
| --- | --- | --- | --- | --- |
| Explore 搜索 | 8,000 | 0.120 | lite | 0.002 |
| Plan 规划 | 15,000 | 0.225 | default | 0.045 |
| memorySelector 选择 | 5,000 | 0.075 | lite | 0.00125 |
| promptHookEvaluator 判断 | 2,000 | 0.030 | lite | 0.0005 |
| CLI 面向用户 | 20,000 | 0.300 | craft | 0.300 |
| 合计 | 50,000 | 0.750 | 五笔 | 0.34875 |

这回省了 0.40125 美元，即 **53.5%**。[说明文](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L310-L341)用 0.349 和约 53% 表达。按每天一百次、每月三十天，先把每天的费用取整成 75 和 35 美元，每月大约是 2,250 和 1,050 美元，差 1,200 美元。保留原始精度则相差 1,203.75 美元。

原章还设想一次对话带起五到十项后台工作，若每次花费超过半美元，一百次就超过五十美元。任务数本身算不出费用，得知道各档的用量。原例谈到节省五成到九成、接近十倍的成本差距和更有用的上下文，这些数值和判断都依赖输入、单价和筛选效果。前面的 `ui` 就提醒我们，选错时还要看后续回答损失了什么。

<a id="ledger"></a>

## 账本写着五次，真的问过模型五次吗？

看第三笔账，选择器怎么也能被算成 `craft`？前面明明见过档位不对会被拒绝。先找到比较程序里登记用量的那一行。

[第二个演示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L616-L640)先把账本清零，逐项直接调用 `track`，按全 `craft` 登记，还会按标称延迟的比例暂停。接着复制两份计数字典，清零，再按名字查表登记第二遍。它没有调用 `select`，甚至两遍合起来也没有运行一次 `mock_llm`。这只是对照两套假设价格，拿它证明选择器允许改档就会出错。

[第三个演示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L676-L742)也清零，随后调用了五次模拟函数。次序变成了先做输入检查，再挑记忆、搜索、规划、给用户答复。第二步给了登录和界面两条候选，限选一条，留下 `mem_auth`。后面三个任务收到的仍是原用户问题。这里没有像第一个演示那样把选中正文送进下一次提示，也没有真实执行修复。

| 本机观察 | 模拟函数进入次数 | 结束时账本 |
| --- | --- | --- |
| 第一个演示，十条选三条 | 2 | 轻量 1 次，高档 1 次 |
| 第二个演示，比较两套价格 | 0 | 分档 5 笔，0.348750 美元 |
| 第三个演示，按次序运行 | 5 | 分档 5 笔，0.348750 美元 |

[费用表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L279-L333)按档存调用数和词元数。第三个演示里，`lite` 有三笔共 15,000 个词元，`default` 一笔 15,000，`craft` 一笔 20,000。`cost_by_tier` 分档计算，`total_cost` 求和，`summary` 把档名、模型、次数、词元和美元排成表，`reset` 同时清空两种计数。单价来自[全局模型表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L86-L120)。账本没有逐笔保留当时的单价。

用量也可以直接指定。`token_override` 设为任何非 `None` 的值时，程序都采用指定用量，包括 0。即使用量为零也登记一次。没有指定时，2,003 个字符估为 500 个词元，2,004 个估为 501 个。这种粗略换算没有区分不同语言和实际分词方式。

现在再看「哪次调用成功了」。把 A 的模型换成一进入就抛异常的替身，这笔费用会不会自动清零？本机特意写下「失败后调用数等于零」的断言，它失败了。[登记在第 400 行，调用在第 403 行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L399-L405)。所以这次即使没有回复，仍登记一次、500 个词元。程序没有自动撤销这笔估算，也没有自动换个便宜模型重试。和 D、F 对照，决定差异的是失败发生在哪一步。

<a id="design"></a>

## 如果想换掉某个模型，哪些地方需要改？

先从 G 的反例想起。假如选错了，可能是候选顺序，也可能是模型能力。要比较两种模型，希望只换模型，保留助手分工、输入、上限和核对规则。原章提出用档位当标签，让不同模型可以担任同一份工作。

[配置示意](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L345-L403)里，`AgentDefinitions` 只写标签。例如 CLI 取 `craft`，通用助手、计划、压缩取 `default`，探索、记忆选择和钩子评估取 `lite`。运行时 `resolveModel` 从 `userConfig.modelMapping` 查出具体模型编号。这样可以在配置里将 `craft` 从 Claude 换成 GLM，保留助手定义。`lite` 表达优先节约成本的意图，程序并没有实时比价。

[原章的模型矩阵](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L127-L147)以 `product.json` 为例，设想十几种可选模型，举出下面八类。登记项包括编号、名称、窗口、输出上限和能力标签。数字仅复述该版教学材料，空缺处表示示例没给。它们不能用来查询当前产品规格或定价。

| 编号 | 名称或系列 | 窗口 / 最大输出 | 材料中的用途 |
| --- | --- | --- | --- |
| `default` | Default | 200K / 24K | 主助手的默认候选，支持工具调用 |
| `deepseek-v4-pro` | Deepseek-V4-Pro | 1M / 50K | 推理和视觉，处理超长上下文 |
| `glm-5.0-turbo` | GLM-5.0-Turbo | 200K / 48K | 为助手任务优化 |
| `glm-5v-turbo` | GLM-5v-Turbo | 200K / 38K | 多模态与视觉 |
| `hunyuan-2.0` | Hunyuan-2.0 | 128K / 16K | 材料中的腾讯模型示例，推理和视觉 |
| `default-1.2` | Claude-4.0-Sonnet | 200K / 24K | 推理和视觉，高质量推理 |
| `codewise-*` | Code 系列 | — / 256 | 开发环境的代码补全 |
| `lite` | Lightweight | — / — | 成本优化与预筛选 |

注意 `default` 在这张表里还可以是具体编号。不能由此推断 A 该走 `default`。当前 Python 实现直接从三档取出资料，没加载这份配置。它给 `CLI` 的档位是 `craft`。

### 改变推理投入，和改变档位有什么差别？

[参数示意](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L405-L423)先解析标签，只有能力中含 `reasoning` 才组装额外的推理参数。`effort` 控制投入，`low` 用于简单查询，`medium` 适合日常任务，`high` 用在复杂架构和难解故障。未指定时示例取 `medium`，`summary` 默认取 `auto`，表示自动提供推理摘要。

[另一段示意](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md#L270-L306)以 DeepSeek、混元为例，展示在同一个模型上提高投入，同时请求自动摘要。文中设想降低投入有机会使高档费用接近中档。这需要另定计费和评估方法。当前的 `cost` 公式里只有词元数和单价。

另一个 `auto` 指**自动选档**。可以考虑任务类型、上下文长度和历史调用情况，把分类、搜索、过滤交给轻量档，规划、执行、压缩交给中档，复杂推理和直接交互交给高档。目前的查表法预先绑定助手名，没有实现这一判断。拿 `auto` 当助手名称来查，也只会按未知名称处理。

<a id="practice"></a>

## 在自己电脑上怎样复核？

有上游固定版仓库时，可以从仓库根目录分别运行以下命令。本章使用公共模块，单独复制一个 `code.py` 会缺少依赖。也可以完全用上面的表和程序片段核对。

```sh
python3 s08_model_routing/code.py
python3 s08_model_routing/code.py --interactive
```

第一条[依次打印](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L822-L866)按名称排序的映射表、模型矩阵和三个演示。核对四件事。`Explore` 和 `Plan` 分别去了哪里？十条候选选了哪些编号，工具数是多少？两套五万词元的价格差多少？最后五次模型调用怎样分档？

第二条进入[交互模式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L749-L819)。依次输入这些行，别在中间插空行。

```text
table
route memorySelector
cost
call CLI explore 对照两份 README
call cli explore 对照两份 README
call Explore explore 对照两份 README
call memorySelector explore 对照两份 README
select settings
cost
reset
cost
q
```

第一次 `cost` 全是零。`call` 后依次写助手名、任务名和提示，程序按空格最多切三次，省去任务和提示时用空任务和 `demo prompt`。前三次成功后，终端还会[再按助手名查一次档位](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L796-L808)用于显示。第四次 `call` 选错入口，终端打印错误后仍能继续接受输入。

这里的 `select` 自带三条候选，依次是登录、设置界面、持续集成，限选两条。问的是设置，结果仍是 `mem_auth`、`mem_ui`。这和 E 的输入不同。第二次 `cost` 有四笔，合计 0.009250 美元。清零后第三次再查都是零。未知命令会显示用法，空行、`q`、`quit`、`exit`、输入结束和键盘中断都能退出。

[公共入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L41-L57)还有一个 `--demo`，只介绍本章关系和材料，打印后就退出。即使公共提示提到了在线体验，本章上述两条命令都只用离线模拟函数，不需要配置服务。

本机也在隔离目录中核对了两组上游测试，合计十二项通过。[选择器测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_model_routing_contracts.py#L45-L123)核对档位和工具数、通用入口拒绝、无效请求、返回顺序与指定 400 词元的记账。[编号测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s08_memory_id_bracket_allowlist.py#L38-L119)覆盖方括号、换行和可用编号。测试开头描述了旧故障，固定版在构造候选时就拒绝问题编号。汉字、连字符、点、冒号、斜杠、内部空格和非纯空白编号两端的空格都可保留。只有原样返回，才能和名单中的编号相等。

<a id="challenge"></a>

## 独立挑战　调高上限就能选到第四条吗？

给 E 追加一条 `MemoryCandidate("more", "两份 README 的对读结论")`，把上限设为 4。请求其余部分不动。先写出交给模型的编号、模型实际报出的编号、最后选中的编号和登记费用。想一个断言，让「设定上限就一定能选满」这个猜测当场接受检验。

再做一个变式。只换回信，让替身返回 `[more][x][more][root]`。如果收到的是这段文字，上一个实验的限制还在吗？

<details>
<summary>写下两个判断后，核对哪一步先丢了编号</summary>

四条候选都进了提示。原模拟函数只取前三个符合格式的行，根本没报 `more`。所以 `considered_ids` 长度为 4，`selected_ids` 是 `root、loop、ui`。断言 `len(result.selected_ids) == request.limit` 会失败。仍只有一次 500 词元的轻量调用，估算 0.000125 美元。

第二次收到 `more` 后，核对程序先保留它，跳过陌生编号和重复项，再留下 `root`。前一次的三条限制来自模型替身，核对程序用的是请求上限。本机再让替身回报四个不同的合法编号，核对程序就保留了四项。

</details>

### 把原章四道扩展题接着做下去

先选一题设计一个成功例和一个失败例。下面是可用的验证思路，扩展功能没有写回原件。

1. **自动选档。** 固定助手名，分别给出 `code_search` 和 `user_chat` 两类任务，要求记录档位和理由。再让简单查询里出现「复杂」二字，检验只看关键词的规则会不会误判。仍须保留选择器的专用入口。
2. **推理投入。** 固定同一模型和任务，比较 `low`、`medium`、`high`。先明确你要怎样估算成本和评价回答。换到没有推理能力标签的模型，检查是否仍错误地传入参数。
3. **延迟。** 原代码已经有按比例暂停的动作。补上两种方案的总时间对比。假设五步串行且只算标称延迟，全高档是 5 × 2,000 = 10,000 毫秒。分档是 3 × 200 + 800 + 2,000 = 3,400 毫秒。按[默认比例](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/code.py#L49-L57) 0.02，计划暂停 200 和 68 毫秒。实际运行还有别的开销，本机验证分支时把比例设为零。若允许并发，不能照搬串行相加。
4. **动态降级。** 让模型替身报告暂时不可用，例如请求过多。先核对备选模型是否具备任务需要的能力，再决定能不能重试，记录两次尝试的状态和用量。用选择器的档位检查做反例，不能把必须使用 `lite` 的请求随便发往别的档位。

<a id="next"></a>

## 关闭程序后，拿什么还原这次对话？

回到两份 README。你知道哪次用过 `craft`，也可以在程序还开着时查询合计费用。但如果只给你一张「轻量三次、中档一次、高档一次」的表，你能还原用户的问题、助手的回复和工具的结果吗？再想想刚才那次模型异常，有一笔登记也未必有一条答复。

s09 要把发生过的事按顺序留下来。[六类事件](/zh/s09/#source/s09/A/1/0/73)包括消息、推理记录、函数调用、调用结果、文件快照和自动标题。程序把事件[逐行追加到 JSONL 文件](/zh/s09/#source/s09/A/1/0/161)，每行是一条 JSON 记录。新程序可以[回放并重建状态](/zh/s09/#source/s09/A/1/0/371)。如果上一次恰好停在写最后一行的中途，该从哪里接着读？

[本章完整源码](/s08/code.py) · [上游中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.md) · [上游英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s08_model_routing/README.en.md) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)

[进入 s09，从费用记录追到最后一行对话 →](/zh/s09/)