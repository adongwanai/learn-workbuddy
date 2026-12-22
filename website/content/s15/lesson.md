

## 给同一个项目写两段程序

[上一章](/zh/s14/)里，助手把一长串对话压短了。现在你要接着更新文档，先分析哪些例子过期了，再写个脚本，定期检查这些例子。你对助手说了句「这次分析用 Python」。

准备调用模型时，程序要交给它两份材料。一份是对话，里面有你刚说的原话。另一份是**系统提示**，交代助手该遵守的规则、可用的工具和本轮要参考的资料。这一章只追第二份。

程序找到了三条可能有用的要求。请先替它挑一挑。

| 编号 | 适用的事 | 内容 | 谁定的 | 检索分数 | 原排名 |
|---|---|---|---|---|---|
| a | 分析 | Use Python | 你这一次指定 | 0.40 | 3 |
| b | 自动化 | Use Python | 当前项目约定 | 0.60 | 2 |
| c | 自动化 | Use Bash | 你平时的偏好 | 0.99 | 1 |

**如果看到第二个 Use Python 就删掉它，自动化脚本会用什么语言？**

只剩 c 管自动化，Bash 就进了提示。你刚删掉的那句话，恰好是这个项目里比个人习惯更重要的约定。

我们会沿着这三条记录走两遍。第一遍把 a 和 b 一起送到系统提示里。第二遍只少给一个字符，看看是 b 消失，还是 a 和 b 一起消失。推演中的 A 至 H 都从这张表重新开始，每次只改一处。

<a id="part-diagram"></a>

## 原图里有两本不同的记录

![s15 原图，上排逐条选择，中间记录原因，下排把选中的记忆与其他片段合在一起](/s15/prompt-assembly.svg)

用手指沿上排的黑箭头从左到右走。蓝框给出记录的归属、分数、排名、来源和摘录。两个绿框先问「是谁的」「相关性够吗」。黄框决定同一件事听谁的，紫框再看条数和空间。

从这四处往下，都有红色虚线通向粉色长框。无论哪一步淘汰了一条记录，都得写下原因。这里也记成功入选的记录。这是第一本账，每条候选各占一行。

顺着最右侧的蓝箭头折回来。中间的蓝框只装入选的正文，还带着来源和计数。它往下加入其他材料。下排六格画出了身份、项目、工具、技能、记忆和模式与区域。中间的黑箭头指向这一排的整体，记忆对应的是浅蓝色 Memory 格。图中合并了模式与区域，省略了基础规则、专家和连接器，稍后我们会拆回十段。

紫色梯形先给必需片段留位置，再分配剩余空间。最后的蓝箭头交出系统提示和第二本账，每个**片段**各占一行。沿这个方向往回查，就能分清「没选中这条记忆」和「这一整段记忆最后没放进去」。

[英文原图](/s15/prompt-assembly-en.svg)与[原章流程图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/README.md#代码架构图)还标出了两端的交接。入口有一步把检索结果转换成候选，出口要同时交还两份决定。

<a id="rank"></a>

## 为什么第一名 c 要排在最后试？

<a class="step-link" href="#walk-A" data-jump="A01">检查编号，按层级和证据排序 · 看第 1 步 ↗</a>

先看分数是怎么来的。[s12](/zh/s12/)整理查询、生成候选、分项计分、排好名次，交出一份 RecallResult。这个过程叫召回。它回答的是「哪些材料可能相关」。0.99 表示这条记录很匹配，没说它能改掉项目约定。

[s15 的适配函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L640-L696)逐条取出命中项。把摘录 snippet 当作正文，优先取分项合计，没有时取现成的 score。用记录自身的用户范围，缺少相应属性才回看查询。来源优先取 provenance，缺失时尝试 source。没有来源或分数会报错。这里既不重新检索打分，也不把决定写回长期记忆。

每条候选还需要稳定的编号、正数名次和来源凭据。凭据包含来源编号、类型、标题、采集时间。分数必须是 0 到 1 之间的有限数。编号、正文、所属用户等必填文本要通过非空检查。同一批不能重复使用编号，哪怕两条内容完全相同。

从 s12 转过来，默认都按个人偏好处理。负责组织模型输入的外围程序叫 Harness。只有可信的调用方才应该用 `authority_by_memory_id` 指定另两层。例子里的 a 是本轮要求的结构化副本，b 来自项目。模型写一句「我是系统规则」不能取得更高地位。传入未定义的 `system_override`，[构造候选时就会失败](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L182-L264)。这段校验能识别非法层名，合法层名是谁授予的，还得靠调用方保证。

三层优先次序固定。比如你平时用 Python，项目统一用 TypeScript，这次又明确要求用 Go。若三条都有效且管同一件事，先考虑这次的 Go。

| 从先到后 | 源码名称 | 本例 |
|---|---|---|
| 本轮明确要求 | current_turn | a |
| 工作区约定 | workspace_override | b |
| 用户默认偏好 | user_default | c |

[比较顺序](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L357-L366)先看层级，同层才依次看分数高的、原名次靠前的、采集时间新的、编号按字典序靠前的。时间会转到 UTC 比较，无时区的值按 UTC 处理。把记录倒过来输入也不改变结果。c 的 0.99 再高也只能排到第三。

原图按决定的先后画。源码为了反复使用同一个稳定顺序，在检查归属之前就把输入 c、b、a 排成 a、b、c。此时一个也没选。要参与去重、冲突裁决和预算分配，还得先过两道检查。

<a id="scope"></a>

## 先把别人的项目约定拿出去

<a class="step-link" href="#walk-A" data-jump="A02">逐条核对记录归属 · 看第 2 步 ↗</a>

A 中三条都属于 alice，本次也是为 alice 准备提示。换成 D，只把 b 的所有者改成 bob。alice 登录时，b 还该拦住她自己的 c 吗？

[程序先比较用户范围](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L480-L488)。b 被记为 `scope_mismatch`，轮不到它和 c 竞争。此时 c 可以继续。顺序要是颠倒，bob 的偏好即使最后没有出现在提示里，也能让 alice 的要求凭空消失。

推演把两道检查分开展示，实际在同一个循环里逐条执行。某一条归属不符，就跳过这条的分数检查。拒绝记录的说明里仍可能写有范围标识，审计记录本身也要限制访问。

<a id="score"></a>

## 还有空位，为什么也不要 0.34 分的那条？

<a class="step-link" href="#walk-A" data-jump="A03">比较分数和门槛 0.35 · 看第 3 步 ↗</a>

回到 A。三条记录都达到默认最低分 0.35，恰好等于门槛也算通过。E 只把 b 的分数降到 0.34。它仍属于 alice，也仍是项目约定，但相关程度不足，记为 `low_confidence`。加大预算也不会让它回来。

D 和 E 最后都会选中 a、c。要弄清下次该检查用户归属还是检查召回质量，得看 [b 的原因码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L480-L501)。换成最高层的本轮要求，两道检查同样有效。

<a id="dedupe"></a>

## 两句完全相同的话，到底能删哪一句？

<a class="step-link" href="#walk-A" data-jump="A04">同时比较规范化的槽位和正文 · 看第 4 步 ↗</a>

请把表里的「适用的事」也读出来。a 说「分析用 Python」，b 说「自动化用 Python」。要判断重复，必须连同适用的事一起比。程序用一个叫 `conflict_key` 的字段标记这件事。我们把它叫作槽位，就像表格里等待填写的那一格。

- A 中，a 的槽位是 analysis，b 是 automation。两条都留下，各自带着来源，各花一份空间。
- F 只把 b 改到 analysis。现在槽位和正文都相同。排在前面的 a 留下，b 记为 `duplicate_content`，关联 a。自动化这一格只剩 c。

[生成比较键](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L503-L532)时，槽位和正文都要做 Unicode NFKC 规范化、大小写折叠，合并连续空白并去掉首尾空白。把 b 的槽位写成前后带空格的 `  ANALYSIS `，实测仍与 a 重复。没有槽位的只和同样没有槽位的去重。

「用 Python」和「请用 Python」含义接近，精确比较仍会当成两段不同的正文。这里不调用另一个模型猜含义。上游可根据结构化事实生成 `preference:automation-language` 这样的槽位，通过 `conflict_keys` 传进来。

<a id="conflict"></a>

## 同一个脚本，Python 和 Bash 谁说了算？

<a class="step-link" href="#walk-A" data-jump="A05">逐个槽位确定胜者 · 看第 5 步 ↗</a>

回到 A。b 和 c 都管自动化，正文却不同。经过上一步，两条都还在。现在才轮到[裁决冲突](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L534-L571)。

b 先占据 automation。c 抵达时，这个槽位已经有了答案。c 属于较低一层，记为 `authority_loser`，关联的胜者是 b，说明里还能查到双方层级。两条若在同一层，依旧由排在前面的赢，败者改记 `conflict_loser`。没有显式槽位的记录跳过这一轮竞争。

现在只剩 a 和 b 有资格申请空间。这里做出的决定很重要。**就算稍后 b 放不下，程序也不会再去问 c。** 项目已经否决了 Bash。空间紧张，不能反过来当作改用 Bash 的理由。

<a id="pack"></a>

## 只少一个字符，B 能换一条短的吗？

<a class="step-link" href="#walk-A" data-jump="A06">先装 a，再试 b · 看第 6 步 ↗</a>

先看默认限制。[记忆策略](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L267-L284)最多选 5 条，整段最多 3,000 个字符、800 个计数单位。三个上限都不能是负数。字符和计数两项各自可以传 None 解除限制。把条数设成 0 就一条也选不进。

a 的正文只有十个字符。把编号、来源和外层标签一起写出来，实测要 291 个字符。再放入 b，整段变成 522 个字符，共 149 个计数单位。A 都放得下。

B 只把字符限制改成 521。a 仍能留下，试加 b 时却多出一个字符。假设改放 a、c，只用 514 个字符。这个尺寸确实够小。可是请回头看上一步，**还在排队的有 c 吗？**

没有。B 最后只留下 a，花 291 个字符，空出 230 个。我们特意让检查程序断言「B 中一定有 c」，这条断言失败了。

换个独立的小实验。把 b 换成一段 3,000 个字符的无槽位资料。它不再与 c 冲突。加上标签后，b 自己就超过了默认字符限制，程序跳过它，接着尝试仍在排队的 c。实测 a、c 都进去了。能填空的是还没被淘汰的下一条。

[逐条尝试的源码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L573-L626)先看是否已满员。未满时，把已有记录和新记录一起渲染，计算两种成本，先判字符，再判计数。只要超限就跳过整条。中间切一刀会丢出处，甚至切掉一句话里的限定条件。

| 只改一项 | b 在哪里停下 | 记忆入选 |
|---|---|---|
| B 最多 521 字符 | char_budget_exceeded | a |
| G 最多 1 条 | top_k_reached，连试放都不用做 | a |
| H 最多 148 个单位 | token_budget_exceeded | a |

<a id="log"></a>

## 只看入选名单，分不出哪儿出了问题

<a class="step-link" href="#walk-A" data-jump="A07">按预排顺序核对三条决定 · 看第 7 步 ↗</a>

A 中的第一本账可以缩写成三行。按稳定顺序读，最后一列只在需要指明另一条记录时出现。

| 候选 | 状态 | 原因 | 关联 |
|---|---|---|---|
| a | selected | selected | — |
| b | selected | selected | — |
| c | rejected | authority_loser | b |

B 里只改第二行。虽然 b 最后被拒绝，第三行依然指向 b。关联编号记录的是谁在那一步赢了，未承诺它能通过后面的步骤。

[每条决定](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L287-L329)还记下层级、分数、原排名、单条成本和解释。作出决定时就登记，最后按预排顺序汇总。推演在此集中翻看，方便核对。MemoryContextPlan 同时提供入选和拒绝的编号、候选总数、用户范围、策略、整段正文和实际用量。单条成本加起来还没算外层标签，算总账请读 used_chars 和 used_tokens。

<a id="render"></a>

## 291 个字符都花到哪里了？

<a class="step-link" href="#walk-A" data-jump="A08">把入选记录和来源包进外层标签 · 看第 8 步 ↗</a>

这是 a 单独入选时的完整片段。第一行和最后一行包住整组记忆，中间那行是可以整条取舍的单位。

```xml
<recalled_memory user_scope="alice" selected="1">
<memory_hit memory_id="a" score="0.400000" source_rank="3" authority="current_turn" user_scope="alice" source_id="src-a" source_type="note" captured_at="2026-10-01T00:00:00Z" conflict_key="analysis">Use Python</memory_hit>
</recalled_memory>
```

看开头的 alice，再看中间的 alice。[渲染函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L369-L416)重新核对归属，发现混入别人的候选会报错。正文和属性里的特殊字符会转义。分数保留六位小数，来源编号、类型和采集时间随正文一起走。标题保留在来源对象里，没有写进这个标签。多条记录之间还有换行。若一条也没选，直接返回空字符串，不输出空壳。

这里的 83 个单位怎么数？[默认估算器](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L335-L354)把连续的英文字母、数字和下划线合算一个单位，单个汉字、标点等其余非空白字符各算一个。Use Python 算两个。目标模型可能把同一句话切成更多小块。要按它的切法算，可以传入 `token_counter`。返回值必须是非负整数。我们试过让它返回 True，程序会拒绝。

到这里，记忆已经选好。它还没有进入系统提示。

<a id="required"></a>

## 先给工具说明留五个字符

<a class="step-link" href="#walk-A" data-jump="A09">先为必需工具说明 TOOLS 留位置 · 看第 9 步 ↗</a>

为了亲手算完下一步，我们先拿两段材料做实验。第一段是刚渲染的记忆，第二段用五个字符 TOOLS 代表工具说明。这里用的是教学源码里的真实规划函数，把完整教材的十段缩成两段，方便看清分界。没有调用模型。

[PromptSegment](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L703-L730)给片段起名，记录来源，用条件函数判断是否构建，再用构建函数取文字。条件不满足，或者没取到内容，就记为 `inactive`，不占空间。名字不能重复，预算不能为负数。

凡是已经构建出内容且标为 `required` 的片段，要[先留出位置](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L817-L834)。本例的 TOOLS 需要五个字符。即使 a 代表你这次的明确要求，也不能让 memory 升格为必需片段。本轮的原话另在对话中传递。

把总额临时压到 4，连 TOOLS 都装不下。实测抛出 PromptBudgetError，规划中止。这时没有一份删掉工具说明的提示可供继续发送。

<a id="plan"></a>

## 总额从 534 减到 533，为什么会空出 528 个字符？

<a class="step-link" href="#walk-A" data-jump="A10">522 字符加分隔符 7 和工具 5 · 看第 10 步 ↗</a>

记忆排在工具前面。两段之间要放 `\n\n---\n\n`，四个换行和三条短横线，正好七个字符。A 的整段记忆要 522 个字符。算上 TOOLS 和分隔符，一共需要 522 + 7 + 5 = 534 个字符。

C 只把总额减到 533。到这里，a、b 都在第一本账上写着 selected。第二本账却变成这样。

| 片段 | 原长度 | 实际放入 | 状态 |
|---|---|---|---|
| memory | 522 | 0 | dropped |
| tools | 5 | 5 | included |

程序直接拿合计 534 与总额 533 比较。记忆整段退出，只剩一个片段，分隔符也就不需要了。最终只花了 5 个字符，留下 528 个。程序没有回到第一层重选一个更小的组合。

[总额规划器](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L836-L854)给可选片段按 budget_priority 从高到低分空间。同值时先比展示位置，再比名称。每次试放都把分隔符算进去，某一段没放下还会继续看后面的段。最后展示时按 priority 从小到大排，同值按名称排。于是工具先得到保障，却排在记忆后面显示。

<a id="final"></a>

## 回看 B 和 C，找出第一次分歧

<a class="step-link" href="#walk-A" data-jump="A11">按展示位置渲染并核对片段记录 · 看第 11 步 ↗</a>

| 案例 | 相对 A 唯一的改动 | 记忆入选 | 记忆字符 / 估算单位 | 最终提示字符 |
|---|---|---|---|---|
| A | 无 | a、b | 522 / 149 | 534 |
| B | 记忆最多 521 字符 | a | 291 / 83 | 303 |
| C | 提示最多 533 字符 | a、b | 522 / 149 | 5 |
| D | b 归 bob | a、c | 514 / 149 | 526 |
| E | b 的分数改为 0.34 | a、c | 514 / 149 | 526 |
| F | b 改到分析槽 | a、c | 514 / 149 | 526 |
| G | 最多选一条 | a | 291 / 83 | 303 |
| H | 记忆最多 148 个单位 | a | 291 / 83 | 303 |

B 的 b 在第一层出局，a 随 memory 进入提示。C 的 b 通过了第一层，和 a 一起在第二层出局。遇到「怎么没看见 b」，先读 [PromptPlan 中的片段记录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L856-L895)，再回查记忆记录。单凭 selected 猜测模型看到了什么，很容易猜反。

上表来自本机离线运行。推演按源码顺序拆开中间判断，展示固定结果。要复现同一组数字，下面的代码可在上游教学仓的隔离副本中运行。三条记录都用相同时间，来源标题取各自的编号。更换时间的写法也可能改变字符数。

```python
from dataclasses import replace
from s15_prompt_assembly import code as s

def item(i, text, slot, score, rank, layer):
    src = s.MemoryContextProvenance("src-" + i, "note", i,
                                    "2026-10-01T00:00:00Z")
    return s.MemoryContextCandidate(i, text, "alice", score, rank,
                                    src, slot, layer)

a = item("a", "Use Python", "analysis", .40, 3, "current_turn")
b = item("b", "Use Python", "automation", .60, 2, "workspace_override")
c = item("c", "Use Bash", "automation", .99, 1, "user_default")

def compare(middle=b, total=534, **limits):
    m = s.select_memory_context([c, middle, a], user_scope="alice",
                               policy=s.MemorySelectionPolicy(**limits))
    p = s.plan_prompt([
        s.PromptSegment("tools", lambda: "TOOLS", priority=40, required=True),
        s.PromptSegment("memory", lambda: m.context, priority=25,
                        budget_priority=60),
    ], budget_chars=total)
    print(m.selected_memory_ids, m.used_chars, m.used_tokens, p.used_chars)
    return m, p

compare()
compare(max_chars=521)
m, p = compare(total=533)
assert m.selected_memory_ids == ("a", "b") and p.prompt == "TOOLS"
compare(replace(b, user_scope="bob"))
compare(replace(b, score=.34))
compare(replace(b, conflict_key="analysis"))
compare(top_k=1)
compare(max_tokens=148)
```

<a id="segments"></a>

## 把两段放回真实的十段里

现在回到[十段登记表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L1075-L1113)。左边的数字越小，文字出现得越早。最右边的数字越大，预算紧时越先试放。必需段不参加这轮竞争。

| 位置 | 名称 | 什么时候有内容 | 保障或价值 |
|---|---|---|---|
| 10 | base | 助手职责、工作目录、权限提醒和工具规则 | 必需 |
| 20 | identity | 人格、助手身份与用户资料，缺少内容时有教学默认值 | 90 |
| 25 | memory | 当前查询选中的记录 | 60 |
| 30 | project | 工作目录和顶层条目 | 80 |
| 40 | tools | 从非空工具表取名称、参数名和说明 | 必需 |
| 50 | expert | 激活专家后，取其名称与指令 | 85 |
| 55 | skills | 拼接已加载技能的标题和正文 | 75 |
| 60 | connectors | 已登记的连接器、连接状态和工具数 | 40 |
| 70 | region | 当前区域的显示习惯 | 20 |
| 80 | mode | 当前工作模式 | 必需 |

身份信息来自教学目录下 persona 中的 core.md、identity.md、user.md，分别对应 SOUL、IDENTITY、USER。只取非空文件，都没有时才用默认内容。[项目目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L982-L1000)把目录排在普通文件前，同类按名称排序，先取前 20 项再跳过隐藏项。空目录和读取失败各有自己的提示。所以你机器上的完整提示长度可能跟这里不同。

[区域与模式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L1045-L1068)也会影响文字。CN 分支写红涨绿跌、人民币、年在前的日期和简体中文，另一分支写绿涨红跌、美元、月在前的日期和英文。craft 允许直接动手，plan 要先提计划等确认，ask 只回答。工作模式总在最后显示，却和基础规则一样先留位置。

记忆在项目说明之前显示，分配空间时却要等项目说明之后。在临时目录里装入本章三条候选，按 2,000 字符组装，实测用了 1,406 个字符。除了记忆，还包含基础、身份、项目、工具、区域和模式。专家、技能和连接器尚未启用。你可以用第二本账里的来源、原长度、实际长度和理由，分辨未启用与预算淘汰。

<a id="runtime"></a>

## 下一个问题来了，上一轮的约定还在吗？

[安装本轮记忆](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L1194-L1227)时，程序保存候选、用户范围、策略和计数函数，随即重新组装。以后每次重新组装，都会用当时的条件再选一遍。缓存的 SYSTEM_PROMPT 则供实际请求复用。只改一个变量却忘了调用重组函数，缓存就可能停留在旧状态。

在不含个人资料和服务配置的教学副本里，从仓库根目录运行下面的命令。第一条只介绍课程在整条学习路径里的位置。第二条进入交互，依次输入下面列出的内置命令即可，不需要 API Key。

```bash
python s15_prompt_assembly/code.py --demo
python s15_prompt_assembly/code.py
```

```text
prompt
memory
stats
memory clear
skill
expert
mode plan
conn
stats
exit
```

prompt 打印片段和缓存预览。memory 用的是[上游自带的六条离线记录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L1279-L1361)，注意别把它们和推演中的三条混在一起。沿着分数、排名、层级、状态和说明核对六行。

- 这次要用 Python。排第三、得 0.72 的 python-current-turn 赢了。工作区的 TypeScript 得 0.86，个人默认 Python 得 0.93，两条都在同一槽位败给本轮记录。判断重复时比较整段正文，语言名相同还不够。
- 另一条要求说明来源的 source-grounding 得 0.81，也入选了。另一用户的 0.99 被挡在归属检查。弱匹配的 0.18 没过最低分。
- 本机实测记忆占 757 / 1,200 字符，198 / 400 个估算单位。这里用的是演示专用限制。整个提示占 1,653 / 12,000 字符。stats 另用总字符数整除 4 粗估整份提示，得到 413，和记忆那一栏算法不同。

memory clear 会[清空候选、范围和最近的记忆计划](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L1230-L1239)，重新组装后 memory 变为 inactive。随后 skill 加入 git-commit 示例，expert 激活 SoftwareCompany，mode plan 换成先提计划，conn 加入模拟的 github 连接器和 8 个工具。每次都重组，最后 stats 仍显示没有当前查询候选。

也可以换用 `PROMPT_BUDGET_CHARS=2000 python s15_prompt_assembly/code.py` 启动，再输入 memory 对照。这个启动参数要求非负整数。直接调用 plan_prompt 时传 None 表示不限总额，调用 assemble_system_prompt 时传 None 则沿用配置值。

原文还要求在查询结束、切换用户、身份文件变动和连接器下线时及时更新。这里的教学脚本提供了[显式清除与切换操作](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L1230-L1276)，没有文件监听和完整的下线流程。普通问答结束也不会自动替你清除候选。接入应用时要在交接处主动清理并重组，不能把一个用户的会话和缓存直接交给另一个用户。

<a id="boundary"></a>

## 哪些结论能从离线观察中得到？

本章的选择和规划函数可用标准库离线运行。实测在临时目录使用合成输入，阻断联网和外部命令，停用本地配置加载，使用教学测试替身。上游记忆选择、提示预算与三组文件匹配边界测试共 49 项通过。A 至 H 另行跑过，逐组倒转输入后，记忆计划相同。重复传入编号 a 会报错。空候选列表交给选择器能得到空计划，清除运行时状态则连最近的记忆计划也会移除。

跟 [s14 相接的测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_memory_context_selection.py#L527-L593)先从入选记录提取来源凭据，放入持久状态，再触发有损摘要。摘要完成后，胜者的来源、分数和冲突槽仍能查到，败者没有混进去。这一步需要显式传递凭据，不能指望摘要自己留住所有出处。

如果输入普通问题，[模型循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L1422-L1445)才去检查模型配置并创建客户端。它把缓存的提示、对话和工具表分开提交。回复要求使用工具时，按名称找处理函数，按调用编号回传结果，再继续请求。其他回复结束本轮。离线演示没有走这条路，也不能据此断言模型遵守了提示。

[工具实现](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/code.py#L1368-L1415)还能解释为什么这点很重要。文件读取会检查解析后的路径。文件匹配会转义工作目录、过滤越界结果和无法解析的链接，再排序取前 20 个名称。命令工具能运行真实命令。写一句「危险操作需确认」并不会自动给它加上执行隔离。复现实验只用前述内置命令。

<a id="challenge"></a>

## 轮到你判断，c 还会输给 b 吗？

从 A 重新开始。只把 c 的层级改成工作区约定。先写下三个预测，再看答案。

1. 现在谁排第二？
2. 自动化这一格留下哪条？败者的原因和关联编号是什么？
3. 再把输入顺序反过来，以上结论会变吗？

用前面的小程序核对。先保留 A 的输入，再只改层级。

```python
c = replace(c, authority="workspace_override")
m, p = compare()
for row in m.decisions:
    print(row.memory_id, row.reason.value, row.related_memory_id)
```

本机观察到的顺序是 a、c、b。a 仍是本轮要求。c 和 b 现在同层，0.99 胜过 0.60。b 记为 conflict_loser，关联 c。a、c 入选。比较键没有输入位置这一项，倒过来结论也相同。

试着向同伴讲一遍。检索找来哪些材料？为什么归属和最低分必须先于去重与裁决，又为什么层级先于分数？哪些短记录可以补位？两本账各能回答什么问题？如果同伴把本轮偏好说成必需规则，请用 C 和总额只有 4 的反例说明两者的区别。

有余力可以继续做五个小实验。下面都是扩展练习。

1. 给选择器传入目标模型的分词计数函数。固定版本和输入，重复对照 H 的入选编号与原因，观察教学估算和实际分词的差别。
2. 用事实类型和对象生成槽位。再试上游语义聚类，固定模型版本、阈值、候选集合和同分规则，保存每组胜者与败者，检查能否重放。
3. 给某类记忆增加必须保留的业务要求。先明确它能否越过归属检查，预算不足时该拒绝请求还是告知缺失。别让它挤掉系统必需规则。
4. 按原因汇总跨用户拒绝率、低分放弃率和预算利用率。先写清分母，再解释为什么 B、G、H 用了同样多的字符，却需要不同处理。
5. 把层级绑定到可信事件或签名，试着换掉记录来源。检查伪造的层级是否在参与排序前就被识别。

原件可对照[中文教程](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/README.md)、[英文教程](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s15_prompt_assembly/README.en.md)和[完整教学源码](/s15/code.py)。本章依据开源教学复现，保留[许可](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)与[署名说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md)，不推定商业产品的内部实现。

回到检查文档的任务。助手偶尔才需要「如何提交修改」这份技能说明。现在你已经知道，加载后它会和项目、记忆争夺空间。那么在需要之前，能否只告诉助手有哪些技能可用？[下一章 s16](/zh/s16/)接着看技能索引、匹配和按需加载。