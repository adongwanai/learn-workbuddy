

## 两段旧对话都提到了 README，先看哪段？

小林在项目甲做过一份对读笔记。现在换了台设备，问助手一件事。

> 上次为什么要在对读笔记里保留两份 README 的相对路径？

[上一章](/zh/s11/)给小林保存了语言偏好 `response.language`，值是「请用中文回答」。即使助手知道该用哪种语言，也还缺一件东西。**当初是谁提了这个要求，留下过什么理由？**

假设小林的远端账号下已经有两段讨论。一个月前讨论过 README 的路径，今天刚聊过 README 的头图。如果只留一段给助手看，你会选哪段？如果问题缩短成一个词「README」，你的选择会变吗？

可以直接从这里读起。模型外面负责调工具、准备材料的程序叫 **Harness**。模型这一次能读到的材料叫**上下文**。从旧资料里按问题找出可能有用的几条，这个动作叫**召回**。本章要追踪的是，同一条记录一直存着，为什么有时排名第一，有时根本没出现。

这里的「远端」说的是谁保管材料、通过什么接口查询。[教学程序](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L661-L673)在本机用文件模拟服务。换设备是设问，没有真的同步两台设备。A 到 F 各从独立的合成样本开始。网页按规则推演，文中的实测来自固定版 Python 在临时目录里的运行，没有连接云端、调用真实模型或读取个人记录。

<a id="sample"></a>

## 先把三条记录摊开

<a class="step-link" href="#walk-A" data-jump="A01">按顺序追加 p、notes、cover · 看第 1 步 ↗</a>

案例 A 用小林的虚构账号 `alice`。把现在定在 2026 年 10 月 1 日零时，以下时间统一用协调世界时（UTC）。我们在这一刻把三条材料依次存进去。

| 记录编号 | 来源时间 | 内容 | 摘要 |
| --- | --- | --- | --- |
| `p` | 9 月 29 日 | 请用中文回答 | 语言 |
| `notes` | 9 月 1 日 | 以后对读笔记都要保留两份 README 的相对路径。 | 对读笔记保留两条相对路径，方便复核引用 |
| `cover` | 10 月 1 日 | 为 README 选一张头图。 | README 头图说明 |

第一条是用户档案在某一刻的副本，叫**快照**。其余两条来自对话。`notes` 的来源编号沿用 s09 的 `transcript:sess_0001:1`，指向那次会话的第一条原话。我们把当时挑选材料的理由「方便复核引用」放进了合成摘要。读一遍正文就会发现，**小林说了保留路径，却没在这句话里说出理由**。以后看到摘要，就知道有必要回查原话。

和前几章放在一起看，同一份笔记能留下四种不同的痕迹。

| 你想知道什么 | 该查哪里 | 由什么决定范围 |
| --- | --- | --- |
| 当时具体说了什么 | s09 的会话记录 | 哪次会话、哪条事件 |
| 甲的对读笔记要遵守什么约定 | s10 的项目事实 | 哪个工作区，也就是项目目录 |
| 小林希望助手默认用什么语言 | s11 的个人资料和明确偏好 | 哪位用户、本机哪份用户目录 |
| 哪段旧讨论可能帮得上这一次 | s12 的历史记录和本轮命中 | 哪个服务、哪位用户、什么问题 |

我们在本机另做了一次对照。先为小林建立身份，按 [s11 的方法](/zh/s11/#source/s11/A/1/0/525)写入语言偏好，再从甲、乙两个临时目录分别打开同一份用户资料，都能读到「请用中文回答」。两地也都能用同一用户打开这份模拟远端文件，查得相同的笔记和头图记录。

接着[在本机按键删除偏好](/zh/s11/#source/s11/A/1/0/629)。本机的偏好文件只留下表示已删除的记录，叫**墓碑**，不再保留那个值。删除当次的回信里却仍可能看见旧值 `previous_value`。模拟远端文件的字节一个都没变，快照 `p` 仍写着「请用中文回答」。两份数据是我们各自写进去的，教材代码没把一份自动上传成另一份。换到乙能查到甲的历史，也不代表甲的约定从此适用于乙。

<a id="picture"></a>

## 沿图上的两条线，分清开场资料和临时查询

<a class="step-link" href="#walk-A" data-jump="A02">从有效记录中单独取最新档案 · 看第 2 步 ↗</a>

![远端记忆原图。上方从会话或快照形成持久记录，单独选择最新档案。下方拿问题与对话配对，计算分数和名次，按需渲染。没有匹配时不放空标签，召回不会写回记录。](/s12/cloud-memory.svg)

[查看英文原图](/s12/cloud-memory-en.svg) · [对照原章的两条调用路径](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.md#L35-L56)

先顺着上排向右看。灰箭头从原始资料指向一条带编号的记录 `StoredMemory`。蓝箭头把它送进 `RemoteMemoryStore`。它按用户分开保管资料，文件用 JSONL 格式，一行一个 JSON 对象，新记录追加在末尾。重新打开同一文件，还是那三条。

在沿着蓝色折线往下走之前，先看向右的绿色箭头。程序从仍有效的记录里[单独选出最新档案](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L827-L836)，把它放进系统提示，也就是模型收到的工作说明。先比来源时间，再比编号，二者都取较大的值。若没有有效档案，就没有这一段。

案例 A 的[系统提示开头](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L939-L952)是这样的。

```xml
<remote_profile memory_id="p" source_id="profile-1" captured_at="2026-09-29T00:00:00Z">
请用中文回答
</remote_profile>
```

它放进去的是档案正文，保留了记录编号、来源编号和来源时间。没有把两条对话一起塞进去。图右边那条绕到第 5 格的绿线表示档案也能成为模型的材料。实际代码分别组装档案和搜索结果，档案不用通过下排的打分。

回到蓝色折线。它从存储接到下排第 2 格，送来可供挑选的记录。第 1 格从左侧送来问题。**问题和记录在第 2 格才会合。** 接下来沿着灰箭头走，看看为什么笔记能排在头图之前。

<a id="query"></a>

## 第 1 格，把小林的问题说给检索程序听

<a class="step-link" href="#walk-A" data-jump="A03">折叠空白，统一字形和大小写，取词去重 · 看第 3 步 ↗</a>

你知道「上次」指哪一段，检索程序却看不到这轮聊天。若只传「继续上次」，它能搜的就是这几个字。[工具说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1211-L1235)要求调用方自己把要找的主题说完整。这次给它两个线索「README 路径」，还故意把英文字母换成全角，前后及中间多打几下空格。

下面是案例 A 调用[检索入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L852-L878)的片段。`store` 已经有上表三条记录，`now` 是刚才固定的时间。我们把查询编号定为 `q1`，最多取两条。

```python
result = RecallEngine(store).recall(
    "  ＲＥＡＤＭＥ   路径  ",
    query_id="q1", limit=2, as_of=now,
)
```

[normalize_recall_query](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L490-L529) 把同一句话留下三种形式。

| 字段 | 实际值 | 谁用它 |
| --- | --- | --- |
| `text` | `ＲＥＡＤＭＥ 路径` | 读者核对问了什么，已经去掉多余空白 |
| `normalized_text` | `readme 路径` | 程序统一字符形式和大小写后再比较 |
| `terms` | `readme`、`路径` | 给下一步逐个找共同的词 |

[取词的规则](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L462-L487)很短。NFKC 把全角英文字母等兼容写法化成统一形式，`casefold` 忽略大小写差异，再折叠空白。连续的 a 到 z、数字和下划线算一个词。连续的常用汉字（U+4E00 到 U+9FFF）每次取两个，相邻两组重叠一个字。「分层记忆」得到「分层」「层记」「记忆」。单独一个汉字也保留。最后去重、排序，所以多打一次 README 不会让它占两票。

[查询对象 RecallQuery](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L232-L258)还记下了用户范围、条数上限、发问时间和查询编号。编号把候选和命中关联到这一次检索。省略编号时程序会生成一个。各案例的文件彼此独立，复用 `q1` 是为了比较时只改一个条件。

<a id="candidate"></a>

## 第 2 格，哪几条值得算分？

<a class="step-link" href="#walk-A" data-jump="A04">对照摘要与正文中的词，不查标题 · 看第 4 步 ↗</a>

把两张纸并排放。左边写 `readme`、`路径`，右边各写一条记录的**摘要和正文**。用刚才的规则取词。两边只要有一个相同的词，就得到一条候选，也就是值得进一步比较的记录。

1. `p` 是档案，在[挑出有效对话](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L868-L873)时就排除了。即使专门搜「请用中文回答」，这个样本的历史命中也为零。
2. `notes` 的摘要里没有 README，正文里有。「相对路径」又能拆出「路径」。两个查询词都找到了。
3. `cover` 只有 README 和问题重合。它在来源资料里的标题叫「星图头图」，先记住「星图」两个字。

[构造候选时](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L532-L560)还会核对每条记录的用户范围。记录归属不对，程序会报错。通过检查的对话若没有共同词，就跳过。此时搜过两条，有两条候选，既没有分数也没有名次。

打开 [RecallCandidate](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L275-L288)，可以分别读到查询编号、原记录的引用、可搜的全部词、真正重合的词和已经转成时间对象的来源时间。它不用另存一份原记录。图下方画着红叉的虚线提醒我们，搜到再多次，也不会把一次匹配追加成新的历史证据。

<a id="score"></a>

## 第 3、4 格，早了三十天，为什么还能排第一？

<a class="step-link" href="#walk-A" data-jump="A05">按覆盖率和来源时间分别算分再相加 · 看第 5 步 ↗</a>

先自己估一次。笔记多找对一个词，头图新了三十天，哪项优势更大？

[评分函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L563-L589)先检查候选的查询编号。拿 `q1` 的候选去给 `q2` 算分，实测在这一步就被拒绝。编号匹配才算两项。

- **覆盖率**看问题里有多少个不同的词被找到。笔记是 2 ÷ 2，头图是 1 ÷ 2。
- **新近程度**看来源事件离查询时刻有多少天。用 1 除以「1 加上天数除以 30」。当天得 1，三十天前得 0.5。天数按秒差除以 86,400 计算，若来源时间在未来，就按 0 天算。

| 候选 | 覆盖率占 85% | 新近程度占 15% | 合计 |
| --- | --- | --- | --- |
| 笔记 `notes` | 0.85 × 1 = 0.850 | 0.15 × 0.5 = 0.075 | **0.925** |
| 头图 `cover` | 0.85 × 0.5 = 0.425 | 0.15 × 1 = 0.150 | **0.575** |

笔记靠多找对一个词赢了 0.425，时间上只少了 0.075。两条都在今天入库，若错用入库时间，笔记就会得 1 分。这里的 30 天是[计算时间分的参数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L130-L136)，过了 30 天依然能找到。

[分项记录 RecallScoreBreakdown](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L291-L326)保留匹配词、查询词数、覆盖率、新近程度、两项贡献和总分。转成 JSON 时还列出两项权重。程序先用未取整的贡献相加，再分别把分项和总分保留到小数点后六位。若拿屏幕上的两项相加，末位偶尔会差一点。

第 4 格的[排序函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L592-L633)先给每个候选打分，再依次比较总分高低、覆盖率高低、来源时间新旧。前三项都相同时，记录编号按字符串从小到大排。实测同分同时间的 `z` 先写、`a` 后写，仍然是 `a` 第一。这样，只要查询、计分时刻和记录集合相同，换个读盘顺序也不改排名。

现在把案例 A 的上限从 2 改成 1，得到案例 B。**最早变化的是第 1 格里的上限，候选和分数全都没变。** 真正丢掉第二条是在排完序以后，代码从有序列表取最前面的几条，常写作 top-k。B 只返回笔记，名次从 1 开始。

<a id="result"></a>

## 从命中到第 5 格，助手最终能读到什么？

<a class="step-link" href="#walk-A" data-jump="A07">按上限截取，名次从 1 开始 · 看第 7 步 ↗</a>

沿着图里的紫色折线，从右上方的 `RecallHit` 走到下面的 `RecallResult`。前者表示本轮选中的一条，后者装下了**整次检索**。先单看[排名第一的命中](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L329-L372)。

| 字段 | 笔记这一条能告诉你什么 |
| --- | --- |
| `query_id`、`memory_id`、`rank` | 这次查的是 `q1`，选到记录 `notes`，它排第 1 |
| `snippet` | 给人读的片段取自摘要，含「方便复核引用」 |
| `scope` | 所属用户范围和记录种类。这里是小林的对话记录 |
| `provenance` | 出处，能查到来源编号、种类、标题和发生时间 |
| `score_breakdown` | 这次匹配了哪几个词，两项各贡献多少分 |

老的分层记忆示例仍能读 `hit.source` 和 `hit.score`。前者就是出处，后者就是总分。JSON 里还能见到同名字段和 `matched_terms`。看到 `source` 和 `provenance` 两份相同的资料，别数成两条独立证据。

[整次结果](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L374-L392)带着查询 `query`、命中列表 `hits`、搜过的对话数 `searched_records`、候选数 `candidate_records`、无结果的原因 `empty_reason`。案例 A 依次搜过 2 条、挑出 2 条、返回 2 条，B 则是 2、2、1。两次都有命中，所以空原因都为 `null`。程序可以根据这些字段显示出处、做审计，或者按剩余篇幅再挑材料。

现在走到第 5 格。把结果整理成一段带标签的文字，这一步叫**渲染**。我们另外调用 [render_recall_context](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L888-L936)，从 A 的输出里摘出第一条，换行以便阅读。

```xml
<hit rank="1" memory_id="notes"
     user_scope="2bd806c97f0e00af" memory_kind="conversation">
  <score total="0.925000" lexical_coverage="1.000000"
         recency="0.500000" lexical_contribution="0.850000"
         recency_contribution="0.075000" matched_terms="readme,路径"/>
  <provenance source_id="transcript:sess_0001:1"
              source_type="conversation_transcript"
              title="对读笔记约定" captured_at="2026-09-01T00:00:00Z"/>
  <snippet>对读笔记保留两条相对路径，方便复核引用</snippet>
</hit>
```

完整的 `<recalled_context>` 外层还保留查询编号、可读文本、规范化文本、用户范围和两项计数。程序会把文字里的尖括号等特殊字符转义，避免它们被当成标签。分数显示六位小数。标题和出处也都随摘要过来，正文没有跟来。

**第 5 格需要调用方主动选用。** 本章的 [recall_history 工具](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1078-L1086)直接把结构化结果转成 JSON 返回。模型收到的工具结果中能看到这些命中，但这个工具不会把上面的标签再拼一遍放进系统提示。案例 A、B 的最后一步是我们单独检查渲染函数的结果。

回到开头。依据现有材料，可以告诉小林「笔记摘要把理由记为方便复核引用」。若要断言小林亲口说过这个理由，还得找到相应原话。0.925 衡量的是这次检索有多匹配，无法替摘要里的每个字担保。

<a id="empty"></a>

## 一个搜不到，一个根本没搜

<a class="step-link" href="#walk-C" data-jump="C07">另调渲染函数，检查空列表 · 看第 7 步 ↗</a>

案例 C 和 D 都从 A 重新来，只改查询文字。先猜哪次会返回 `hits=[]`。

| 输入 | 最早发生了什么变化 | 能看到什么 |
| --- | --- | --- |
| C「星图」 | 第 1 格有词，第 2 格没有对话与之重合 | 搜过 2 条，候选 0 条，命中 0 条 |
| D「？？？」 | 第 1 格就提取不出可搜的词 | 查询校验失败，没有检索结果对象 |

「星图」确实在头图的标题里。[取词时只拼接摘要和正文](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L545-L550)。C 会把空候选列表交给排序函数，没有任何一条需要算分。结果里保留查询和计数，`empty_reason` 为 `no_matching_terms`。再让渲染函数处理，它[直接返回空字符串](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L896-L897)，连空标签都省掉了。原图左下的 No-match contract 说的就是这种情况。

若档案下压根没有有效对话，你也会得到相同的空原因。区分它们要看搜过多少条。C 的 `searched_records` 是 2，空库是 0。

D 则在[查询校验](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L500-L512)时抛出 `RemoteMemoryValidationError`。只输空白也会失败。用本章的工具入口来问，收到的是 `ok=false` 和错误说明，可以修正重试。这里说的「没搜」专指没走到筛选对话那一步。准备工具运行环境时可能已经读过档案。

### 用原章示例查一次

[原章 JSON 和渲染示意](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.md#L238-L322)把 `LAYERED Memory`、`conversation-003`、0.995161 放在了一起。那份示例适合对照字段。换成[固定版自带的六条对话](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L989-L1041)，请先看第 003 条的标题和正文。

- 标题是 `layered memory design`。正文和摘要讲的是如何分开工作区事实、明确的个人偏好和远端召回候选。两个检索词只出现在标题里。
- 我们把生成样本和发问的时间都定在 10 月 1 日零时。查询 `"  LAYERED   Memory  "`，上限 5。实测可读文本是 `LAYERED Memory`，规范化后是 `layered memory`，搜过 6 条，候选 **0** 条。
- 只改查 `preferences`，这次确实只命中 003。它早了 10 天，覆盖率为 1，新近程度为 0.75，得到 **0.9625**。原示意里的 0.995161 则符合全中且只早 1 天的算式。

所以，调试时可先看检索词和候选计数。若候选已经是零，调高返回上限也找不回那段话。

<a id="retract"></a>

## 让笔记以后都不再出现，文件反而多了一行

<a class="step-link" href="#walk-E" data-jump="E03">明确指定 notes，追加撤回事件 · 看第 3 步 ↗</a>

小林现在明确说「请撤回这条笔记」，并指定 `notes`。案例 E 在 A 的查询前多做这件事。只看文件行数，你会预期它从 3 变成几？

[撤回方法](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L772-L799)先检查目标、理由和来源，去全部记录里找出目标。它接着追加一个事件，类型是 `retraction`，字段 `retracts` 写着 `notes`。事件的内容和摘要都记下撤回理由，原行保持原样。

| 调用 | 撤回前 | 撤回后 |
| --- | --- | --- |
| `read_all()` 看审计记录，回答曾写过什么 | p、notes、cover | p、notes、cover、撤回事件 |
| `active_records()` 看有效记录，回答还能选什么 | p、notes、cover | p、cover |
| 查「README 路径」 | 搜过 2，候选 2，命中 2 | 搜过 1，候选 1，命中 1 |

所以第一格「审计/有效」由 3/3 变成 4/2。新的第 1 名是 `cover`，它仍只得 0.575。缺少笔记后，头图即使排第一也回答不了小林的原问题。案例 B 和 E 都只返回一条。**B 在最后少取一条，E 在打分前就少搜一条。**

[有效记录的计算](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L801-L825)先核对撤回事件，再一起排除事件和被撤回的目标。档案也走这条路。撤回最新快照后，若还有旧的有效快照，就重新选旧的。若没有，就不再加档案段。撤回只改变之后能查到的东西，已交给模型的旧消息没有被重新编辑，审计流里也仍能读到原文。

### 请求没收到回信，能再发一次吗？

[撤回事件编号](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L444-L446)由目标编号确定。取目标的 UTF-8 字节算 SHA-256，把前 24 个十六进制字符接到 `retraction-` 后面。案例 E 的编号是 `retraction-ab5aa97074c454a0632057e7`。

重试时仍能从审计记录找到原目标。若相同编号已经是一条针对同一目标的撤回事件，[程序返回原事件](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L719-L731)，沿用第一次的理由。我们把理由改成「再次请求」重试，行数仍是 4，读到的仍是「请撤回这条笔记」。这种操作重复做也只产生一次效果，叫**幂等**。

若编号已被别的记录占用，会报重复错误。未知目标、把撤回事件当成目标、理由为空、通过普通追加方法直接写撤回事件，这几种请求都不会追加。只有一句「忘掉那段」却不知道指哪条时，应先弄清目标，不能猜编号。

<a id="failure"></a>

## 切换用户，和切换项目有何不同？

<a class="step-link" href="#walk-F" data-jump="F04">对照第一条记录的用户范围 · 看第 4 步 ↗</a>

案例 F 保留 A 的文件、查询文字和上限。先按小林的身份准备资料，到了检索这一步，改用另一个用户编号，故意指向小林的同一个文件。**直接调用检索库**时，程序先用新用户的范围构造查询。随后在[读第一行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L749-L770)时就发现档案 `p` 属于小林，抛出 `RemoteMemoryScopeError`。尽管本次只要对话，程序连这条不打算交给检索的档案也会核对。

这正是前面跨项目实验的另一面。切换项目时，用户和文件都没变。F 切换了用户，文件却没换。正常[创建默认存储](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1044-L1051)时，每个用户有自己的目录。程序[去掉用户编号首尾的空白，忽略大小写，再算摘要](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L414-L418)，取前 16 个十六进制字符作为用户范围 `user_scope`。它用于核对归属，单凭这个短编号无法证明谁真的登录了。

还有两类容易误诊成「没有历史」的故障。

- **读不到记录。** 我们先让替身提供系统提示，单独在读取有效记录时模拟一次读盘失败。工具把 `OSError` 抛给上层。上游还[故意写入损坏的 JSON](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s12_recall_history_errors.py#L61-L68)，检索时抛出 `RemoteMemoryCorruptionError`。这些都不会变成 C 的正常空结果。
- **模型服务没回应。** 另一次让模型替身在处理请求时抛出 `TimeoutError`。异常从 [agent_loop](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1312-L1327) 传出，根本没等到模型提出检索请求。程序没有自动改用本机偏好来回答。

这两次都是离线注入的故障，只能说明这份代码怎样处理异常。模拟远端库没有网络请求，不能据此推断真实云服务的重试次数或可用性。

<a id="store"></a>

## 深入源码，怎样保证一个编号只写一次？

回到原图上排左侧，从[记录与来源的定义](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L167-L229)看起。每条 `StoredMemory` 有自己的 `memory_id`。来源 `MemorySource` 另有 `source_id`、`source_type`、标题和来源时间 `captured_at`。前者指向库里这条记录，后者能帮你找到原材料。检索命中还多一个查询编号。**要撤回笔记，传的是 `notes`，不能传原话的编号或 `q1`。**

拿[原章的 SQLite 例子](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.md#L167-L186)核一次。2026 年 8 月 1 日 12 时的讨论 `transcript-42` 做了本地持久化选型，决定用 SQLite 的预写日志 WAL。标题为 `Persistence decision`，类型为 `conversation_transcript`。记录编号 `memory-42`，正文是 `Selected SQLite WAL for local persistence.`，摘要只保留 `Selected SQLite WAL.`。写入时另记 `stored_at`。即使几个月后才入库，评分仍从 8 月 1 日那次讨论算起。

### 写入前先检查什么

- [普通追加](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L675-L710)接受档案或对话。省略编号、传 `None` 或传内建字符串的空串时，程序生成随机 UUID。两次都让程序生成编号，即便内容相同也可能写成两条。
- [指定编号](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L432-L441)时只收 Python 内建 `str`，长度 1 至 200，不能有首尾空白。数字、布尔值、字符串子类都拒绝。撤回目标也用同一规则，不能靠自动修剪去猜旧编号。因此旧文件里首尾有空白或超过 200 字符的编号，用这条路径无法撤回。
- [清理文字](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L421-L429)时会先转成字符串，去掉首尾空白、折叠连续空白，再检查非空和长度。正文最多 20,000 字符，摘要、查询和撤回理由各 2,000。查询编号和查询的用户范围各 200。[来源编号、种类和标题](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L449-L459)分别最多 500、100、1,000。时间[统一换成 UTC](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L395-L411)，没注明时区就按 UTC 处理。

### 两个写入者同时来

假设甲、乙都要写 `memory-42`。如果各自先读空文件，再各自写入，就会出现两条同号记录。程序先把整行编码成 UTF-8，再让守同一约定的写入者轮流操作。

1. [在文件旁边加锁](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L636-L658)。例如 `records.jsonl.lock`，用 `flock` 取得独占权。锁与打开的文件描述符关联。进程退出释放了锁，锁文件仍可留在原处。
2. [在锁内重新读所有编号](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L712-L747)。已经存在的普通编号触发 `RemoteMemoryDuplicateError`。通过后才以追加方式打开文件，创建权限为 `0600`。调用一次 `os.write` 写整行，检查实际字节数，再通过 `fsync` 要求系统把数据写到存储设备，最后关闭文件并释放锁。
3. [上游的双线程试验](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_remote_memory.py#L106-L181)让第一个写入者在写入前停住。第二个已经启动，却不能抢先完成。放行后恰好一次成功，一次报重复，文件里只留一条。另一个[四线程撤回试验](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s12_adversarial.py#L42-L63)则只留下一个撤回事件。

这是本机协作锁，只约束遵守约定的写入者。真实服务可以用数据库唯一索引、条件写入或事务来保证「检查和写入」一起完成。参数错误和重复编号都在写入前被拒。若系统实际只写入部分字节，代码会报错，没有自动回滚那部分。

### 重新打开文件时

[读取器](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L103-L107)只把回车换行和单独回车统一成换行符，再按换行符分行。这样，编号内部的 U+2028、U+2029 或 U+0085 不会被误切成两条。若文件不存在，读到空列表。空白行跳过，损坏的 JSON、缺关键字段或重复编号会报错。末尾即使没换行也会尝试解析，残缺的 JSON 不能直接略过。

[解码记录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L203-L229)时，普通编号会转成字符串，撤回事件的编号和目标保留原始 JSON 类型，留给有效视图严格核查。格式版本 `schema_version` 默认是 1，普通行没有撤回目标时不写 `retracts`，所以仍能按原格式读旧行。若撤回编号算不对、目标重复、指向不存在的记录或另一条撤回，构造有效视图时报损坏。程序不会靠猜测把可疑记录重新放回检索。

<a id="agent"></a>

## 模型提出「搜索」或「忘掉」，程序实际检查了什么？

在库里可以直接调用 `recall` 和 `retract`。到了聊天界面，模型只能请求已经登记的工具。[工具清单和处理函数表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1211-L1278)把两个动作分别登记为 `recall_history` 和 `retract_memory`。

[分派器](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1283-L1309)先看工具名，再按每种工具声明的参数格式检查输入。未知工具得到一条 `Unknown tool` 文字。已知工具若输入不是对象、缺参数、多参数或类型不对，都会收到带错误说明的 `ok=false`，处理函数还没开始。这样，模型少给一个理由也有对应的结果可以读。

### 查历史

`recall_history` 必须有字符串 `query`，可选的 `limit` 默认 5。分派器认整型，布尔值、浮点数、字符串 `"5"` 都不能冒充。范围由查询校验把关，只允许 1 到 10。直接调用底层库还会做 `int` 转换，不能把两处检查混成一条规则。

[搜索工具](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1078-L1086)只在发起检索的那一小段处理查询校验异常，转换成 `ok=false`。正常返回的 JSON 没有 `ok` 字段，连零命中也有完整的五个结果字段。读取档案时发生的故障还可能更早，在进入这段异常处理之前就暴露出来。

### 撤回一条

对照[撤回调用图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.md#L478-L488)，可以从三个出口检查程序。

1. 只传 `{"memory_id":"conversation-001"}`，少了理由，停在分派器。模型若自己加上 `source`，也会被拒绝。
2. 参数齐全才进入 [retract_memory](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1089-L1119)。外围程序填写时间、来源编号和来源种类 `model_tool`。理由需要内建字符串。若目标不存在、目标已经是一条撤回事件、理由只有空白或发生编号冲突，工具把这段调用中的 `RemoteMemoryError` 转成 `ok=false`。
3. 若在原章的样本库里提供有效编号 `conversation-001`，并加上 `"reason":"用户要求忘掉"`，首次成功时会追加事件。返回的 `ok` 是 `true`，`memory_id` 是撤回事件自己的编号，`retracts` 才是原目标，`reason` 是第一次写下的理由。

与 [s11 的遗忘工具](/zh/s11/#source/s11/A/1/0/1105)比，这里必须拿到远端记录的准确编号。s11 接收偏好键，从偏好文件去掉原值。s12 保留原文和撤回事件，重读审计流仍能看到两者。两边都由程序标记工具来源。

还有一层区别。[系统提示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L954-L964)要求只在这次用户明确提出时撤回，只能使用用户给的编号或召回结果里的编号。程序实际检查参数和目标，却没有另行核验本轮用户原话。若要把「用户同意」做成硬条件，需要在工具外补上可靠的确认步骤。

### 同一轮里，刚撤回的档案还在吗？

[模型循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1312-L1343)每次开始时取一次系统提示。收到模型回复后先记下回复。停止原因不是 `tool_use` 就结束。否则逐个处理工具请求，跳过其他内容块。每条回信按 `tool_use_id` 对回请求，最后整批作为一条用户消息交给下一次模型请求。正常返回的校验错误也会回填。[混合调用测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s12_recall_history_errors.py#L103-L156)一次发出六个不合格查询和一个合格查询，七个编号都能对上。

我们让模型替身先请求撤回档案 `p`，再查一次笔记。观察它连续收到的三次系统提示。

| 观察位置 | 提示里还有 p 吗 |
| --- | --- |
| 本次循环第一个请求 | 有 |
| 工具已返回，同一次循环再发请求 | 有 |
| 下一次重新进入循环 | 无 |

[default_runtime](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1059-L1075) 每次调用都会重新准备系统提示，重复利用已有的存储对象，必要时重建检索对象。不过，正在运行的循环还拿着开头那份局部变量。下一次进入循环时才会使用更新后的提示。只盯着全局变量，很容易以为这次就已经换掉了。

清单里还保留 [read_file 和 bash](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1177-L1208)。前者解析路径，限制在工作目录内，按 UTF-8 读后取前 5,000 字符。后者按几个危险片段做简单拦截，设 30 秒超时，合并标准输出与错误输出后最多取 5,000 字符，空输出另有提示。这样的字符串检查不能代替 s04 的授权判断。本章实验没有执行命令工具。

<a id="evidence"></a>

## 不接模型，怎样核对这份解释？

先分清三个入口。

- [章首导览](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L47-L75)用 `python s12_cloud_memory/code.py --demo` 查看本章继承什么、增加什么、保留什么。[公共入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/mini_workbuddy/chapter_demo.py#L113-L130)会在加载模型库前结束。它只打印导览，不会演算分数。公共的 `--eval` 走在线评测，是另一条路径。
- [导入教学模块](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L77-L128)会加载依赖和配置，支持可选的命令行编辑。文件锁依赖 `fcntl`。仅仅导入还没创建模型客户端，也没给默认库写入样本。因此原章提到的分层记忆组合示例也可以单独使用存储、召回和渲染。正常交互入口会先处理服务提供方选项。真正进入在线循环时，才在 `runtime_client` 里检查模型编号 `MODEL_ID` 并按需创建客户端。缺少模型配置会明确报错。
- [交互入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1346-L1389)一启动就准备默认库，显示用户范围、存储路径、档案来源和提示。默认位置是 `~/.learn_workbuddy/remote-memory/users/<用户范围>/records.jsonl`，可用 `WORKBUDDY_HOME` 指定教学根目录，用 `WORKBUDDY_USER_ID` 指定用户，默认用户为 `local-user`。第一次从工具入口使用默认运行环境也会触发初始化。命令行忽略空输入，输入 `q`、`quit`、`exit`，或遇到输入结束和键盘中断时退出。普通问题走模型循环，最后拼接文字块。

[样本生成函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L967-L1041)只在整个审计流为空时写入。默认档案记有 Python、TypeScript 和先给简短建议的风格，来源在一天前。六条讨论依次是教学架构、桌面进程、分层记忆、React 状态选择、模型循环和技能延迟加载，分别早 2、5、10、15、20、30 天。这些样本和小林的三条记录分开。

### 复核原章的撤回演示

命令行里的 `/retract-demo` 另开[临时库](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1122-L1174)，使用固定时间。它直接调用库方法，不走会修改默认库的撤回工具。演示自己不碰默认库，但要记住，命令行启动时已经初始化过默认库。演示失败会显示错误，随后仍可继续输入。

本机复核得到以下过程。它问的是 `explicit user preferences`。

1. 审计 7 条，有效 7 条。先命中 `conversation-003`，再命中 `conversation-005`。后者只因正文有 `explicit` 这个词也进了候选。
2. 撤回第 003 条，得到 `retraction-beed129bfaf68007d1ae6e27`。审计 8 条，有效 6 条，原文仍可读。再查只剩 005。
3. 重新打开同一文件模拟重启，仍只命中 005。接着尝试撤回不存在的编号、撤回刚生成的事件，两次都被拒绝。

[原章列出的验证入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.md#L501-L537)包括 `python3 -m pytest -q tests/test_remote_memory.py` 和整仓的 `python3 scripts/verify.py`。本章核查选取前者、九份 s12 专项测试及两份共用测试中属于本章的用例，共 167 项通过。用替身隔开模型和配置文件，三次交互启动在同一解释器里模拟。另行检验了 A 到 F、跨项目、读盘失败和模型超时。没有运行整仓验证、真实在线交互或跨设备同步。

<a id="challenge"></a>

## 独立挑战，只改一个词，第一名会换吗？

回到未撤回的 A，把上限设成 1。小林先查 `README`，再只查「路径」。请分别写下搜过多少条、多少条进入评分、第一名和它的分数。若两次只检查返回条数，会漏掉什么？

再做一道变式。改查「README README 路径」，其他条件不变。能不能靠多写一次 README，让当天的头图赢过笔记？

<details>
<summary>写下三次结果，再核对答案</summary>

只查 README，两条都覆盖了全部查询词。搜过 2 条，候选 2 条，返回 1 条。头图当天得 1，笔记得 0.925，头图胜出。只查「路径」，搜过 2 条，候选 1 条，返回 1 条。笔记是唯一候选，得 0.925。只看返回条数，既看不出哪条赢了，也看不出有没有别的候选。

变式里，[取词先去重](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L478-L487)。问题仍只有两个不同的词，搜过 2 条，候选 2 条，笔记得 0.925，头图得 0.575。上限 1 时只保留笔记。本机另用上限 2 查过三次，核对了所有候选的名次和分数。

</details>

### 如果以后换一种找法

图底部列出可替换的步骤。可以建倒排索引，事先记好每个词在哪些记录里。也可以把文字转成表示含义的向量，叫 embedding，或把按词和按含义的检索合起来。还可以对已找出的候选重新排序，负责这一步的组件叫 reranker。

[原章暂时保留简单公式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.md#L346-L371)，便于先确认问题出在哪一步。如果同时换成模型重排、时间过滤和反馈学习，就很难判断究竟为何少了一条。在更换算法之前，试着给下一版出几道验收题。

- 相同主题换成全角、混合大小写、中英文，能否解释检索词的变化？不同用户的记录能否被拒绝？
- 搜过的条数和候选数能否分开？结果能否对回原查询，保留归属、出处和打分依据？并列时能否稳定取前几条？
- 重复查询能否保持文件不变？没有匹配时能否说明原因，又不浪费上下文篇幅？若仍保留同样的 `RecallResult` 约定，上面的工具和渲染程序就有机会直接复用。

[原章还留了两道撤回设计题](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.md#L437-L444)。一是要不要给结果增加 `retracted_records`，告诉调用方有几条记录被撤回。试想一个用户范围内只有一条记录时，这个数字会透露什么。二是若必须真正清除原文，又要保留撤回事件，怎样防止[现有校验](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L815-L819)把失去目标的事件判为损坏？画出中途崩溃时还能读到哪些文件，再说明重新启动如何恢复。这两项在本章代码里都没有实现。

<a id="next"></a>

## 只取一条，怎么还是放不下？

小林查「README 路径」，第一条命中 `notes` 给出了来源 `transcript:sess_0001:1`。现在想复核理由，就得另找原文。本次检索只返回摘要和出处，没有自动取回那份会话记录。

假设另一个工具返回了一整份很长的会话记录。终端里只看到开头 150 个字符，模型也只收到这么多吗？看[打印与回填的两行代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/code.py#L1333-L1343)。程序只把 `display` 截短并折叠换行，放进工具回信的仍是完整的 `output`。实测一条搜索工具回信就已经超过 150 个字符。

如果关键一句恰好在长记录中段，怎样让模型先看预览，需要时再取那一段？[下一章，给过长的工具输出找个存放位置](/zh/s13/)会从这里继续。

[本章完整源码](/s12/code.py) · [上游中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.md) · [上游英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s12_cloud_memory/README.en.md) · [独立教学项目说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)