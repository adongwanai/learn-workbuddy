

## 给两份 README 的对读笔记配一张头图

你刚接手一个项目，读完了根目录的 `README.md` 和第一章的 `s01_agent_loop/README.md`。你把两份说明的区别记了下来，又想请助手给这篇笔记配一张头图。工具目录里恰好有一行英文。

```text
image_gen: Generate images from text descriptions using AI models.
```

意思是「用模型把一段文字变成图片」。你猜，描述图片的参数叫 `text`，还是 `prompt`？一张图有多大？从这行字里，你能确定哪一件事？

再往前想一步。假设你恰好猜对了所有参数，能不能直接请助手执行？先记下你的判断。读完本章，你应该能指着一行代码说清楚，**这次请求最早在哪里停下来，画图的函数到底进了几次**。

第一次来这里也可以从这一步开始。模型负责提出请求，周围的程序负责找工具、调用它，再把结果带回下一轮对话。这套程序称作 **Harness**。工具是程序里能被调用的一项功能。负责干活的函数叫 **handler**，下文称处理函数。

[上一章的两次读取](/zh/s02/)用的是同一个工具 `read_file`，两次给它的文件路径不同。现在换了工具，先碰到的新问题是，程序到底给模型看过哪些调用说明？下面用[上游独立编写的教学代码](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading)做对照。原章用 `image_gen` 模拟画一只猫。这里沿用同一个模拟工具，给这篇对读笔记配图。画图函数只返回一行文字，不访问你的项目，也不会生成图片文件。

<a id="startup"></a>

## 读文件的时候，要把画图的参数一起带上吗？

程序要把调用办法写成机器也能读懂的说明，通常用 JSON 这种能够记录名称和值的格式。先看说明里的三项。名字 `name` 用来指认工具，描述 `description` 交代用途，输入规范 `input_schema` 写明该传哪些参数、哪些必填、值是什么类型。这三项合起来，叫工具的 **schema**。读文件时，知道 `path` 是必填的路径字符串，你就能写出 `read_file(path="README.md")`。

在 s02，[每轮请求都附上注册表里的整套说明](/zh/s02/source/#L540)。工具少时很方便。想想刚才读文件的两次请求。如果连改图、控制桌面、设置定时任务的参数也都带上，它们就要占用模型本轮能读的有限篇幅，也就是**上下文**。而你可能读完说明就停了。

s03 仍用一张**注册表**把工具名、用途、参数和处理函数放在一起。常用且说明短的工具适合一开始就展开，偶尔才用、说明又长的可以先只列名字和用途。新增的 [`defer` 标记](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L77-L94)决定什么时候展开参数。本例在[建表时就选好两组](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L575-L649)，没有边运行边统计使用频率。

| 启动时准备给模型看的内容 | 固定版里有哪些工具 |
| --- | --- |
| 即时工具给出完整说明 | 读写文件的 `read_file`、`write_file`，接收命令的 `bash`，按文件名模式查找的 `glob`，以及下面两个入口 |
| 两个入口也属于即时工具 | `ToolSearch` 用来找工具并取回说明，`DeferExecuteTool` 用来请求执行已加载的延迟工具 |
| 延迟工具只列名字和一句用途 | 生图和改图、改笔记本单元格、查代码定义等信息、控制桌面、创建或列出定时任务、进入规划模式，共 8 项。名字和用途可在[原目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L559-L568)逐一对照 |

即时工具一共 6 个。这两个入口从开始就可用，模型才知道怎么找其余工具。**延迟加载**推迟的是把完整说明放进这次会话的时刻。程序启动时已经有处理函数了，搜索不会安装插件或下载代码。

可以把两份清单并排读。[延迟工具目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L209-L224)回答「有哪些选择」，一直有 8 行。[本次会话的已加载名单](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L231-L239)回答「哪些延迟工具的完整说明取过了」，最初为空。每次调用 `build_registry()` 都会建一张新表，连同一份空的会话记录。复用同一张表才会沿用那份记录。

这里说的可见范围是原章的设计。[示例程序把目录和使用提示印在终端](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L957-L972)，即时工具也只预览名字和前 60 个描述字符。模拟模型只按脚本回答，程序没有向模型服务发送工具列表。上游是一份独立编写的教学实现，无法据此推断商业产品内部用了多少工具、怎样检索。**下面的 A 到 F 是六个独立的会话案例**，每个都从空的已加载名单开始。上一章的 A、B 是同一轮里的两次读取，编号到这里重新起算。

<a id="discover"></a>

## A　知道名字以后，搜索还拿回了什么？

<a class="step-link" href="#walk-A" data-jump="A03">看参数表进入会话 · 看第 3 步 ↗</a>

先固定要传的文字为 `README comparison`。我们已经知道工具名，第一轮就向 `ToolSearch` 提交一个只有一项的名单。方括号表示列表。

```text
ToolSearch(tool_names=["image_gen"])
```

顺着[精确查找](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L253-L266)读下去。程序从注册表里找到 `image_gen`，检查它确实是延迟工具，才调用 [`_load_match`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L301-L310)。这个函数先查本次会话有没有存过这份说明。首次命中时，程序在本次会话里存一份说明，以便以后复用，再复制一份给搜索结果。暂存说明的地方叫**缓存**。

结果第一行是 `✓ image_gen: schema loaded (131 tokens, score=100)`。100 是精确查找给的固定分，131 是说明长度的粗略估算。长度单位 token 指模型处理文字时用的基本单位，后面会算这笔账。再看[这条结果里附带的参数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L459-L473)，开头猜不出来的事就有了答案。

| 参数 | 从说明里能读出什么 |
| --- | --- |
| `prompt` | 必须给的一段文字，描述想画什么 |
| `size` | 省略时用 `1024x1024`，还列有 `1792x1024` 和 `1024x1792` |
| `style` | 默认 `natural`，还可以选 `vivid` |
| `seed` | 可选整数，用来指定随机种子，说明没有规定默认值 |

`properties` 列出可用参数，`required` 只列必填项。现在你知道只填 `prompt` 就够了。请在这里停一下。已加载名单多了一项，**画图函数进过几次？**

答案仍是 0。搜索返回的是调用说明。再搜同名工具，[结果里的 `load_state`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L116-L150) 会从首次的 `loaded` 变成 `cached`。文字提示改为 `cache hit`，仍附完整说明。缓存里只有一项，画图次数也没有变。

<a id="execute"></a>

## A 和 B　参数一模一样，最早在哪里分开？

<a class="step-link" href="#walk-B" data-jump="B03">跳过搜索 · 看第 3 步 ↗</a>

让 A 沿用刚才的注册表。另开一次会话 B，工具照样登记好，跳过搜索。两边都发同一条请求。

```text
DeferExecuteTool(
    toolName="image_gen",
    params={"prompt":"README comparison"}
)
```

这次的 `toolName` 是一个名字，`params` 装着交给画图函数的参数。先盖住下表的最后一列。要判断 A、B 会不会走到画图函数，先找出[执行入口的三个检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L682-L694)。

| 程序按什么顺序问 | A 搜过并命中 | B 没搜过 |
| --- | --- | --- |
| 能按名字取到处理函数吗？ | 能 | 能 |
| 登记为延迟工具了吗？ | 是 | 是 |
| 本会话的已加载名单里有它吗？ | 有，继续 | 没有，返回错误 |
| 程序累计进入画图函数几次？ | 1 | 0 |

两边都在第一步拿到了同一个函数。**拿到函数，还没有调用函数。** 同一条执行请求首次走向不同分支的位置是 [`if toolName not in registry.get_loaded_names()`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L688-L692)。B 直接返回下句，连 `prompt` 填得好不好都没机会检查。

```text
Error: Schema for 'image_gen' not loaded. Call ToolSearch first.
```

A 走到 `handler(**params)`。两个星号让 Python 把字典里的键和值作为具名参数传给函数。[模拟画图函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L385-L387)把英文转为小写、把空格换成下划线，截取前 30 个字符作文件名主体，再拼上尺寸。

```text
[MOCK] Generated image: readme_comparison.png (1024x1024)
```

回看 A 的全过程。目录行数一直是 8。从启动到搜索再到执行，已加载项数依次是 0 → 1 → 1，画图次数依次是 0 → 0 → 1。B 也发出过一次执行请求，所以只数 `DeferExecuteTool` 请求，两边都是 1。本课用 Python 的调用记录统计程序进入画图函数体的次数，和循环本身的请求计数分开看。

还能在哪一步被挡住？传一个没登记的名字，第一步就报 `Unknown tool`。传 `read_file`，第二步会提示它是即时工具，应当直接调用。那两个入口本身由循环专门处理，[登记时处理函数留空](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L629-L630)。拿它们的名字去请延迟执行器调用，第一步也会报 `Unknown tool`。所以第一步查得比「名字在不在」更具体。

<a id="search"></a>

## C　搜过一次，名单就一定会变吗？

<a class="step-link" href="#walk-C" data-jump="C03">试一次未命中 · 看第 3 步 ↗</a>

换一张新表，先搜 `ToolSearch(queries=["calendar"])`，再发 A、B 那条配图请求。和 B 比，C 确实多做了一次搜索。你预计最后的结果会变吗？

这次搜索返回 `✗ calendar: deferred tool not found`。在 [`search` 的返回处](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L282-L299)，没有候选得分，程序就把查过的词放进 `missing`，直接返回，根本没有走到 `_load_match`。所以 C 的已加载名单仍为空，再请求执行时收到和 B 一样的错误。看到「请先搜索」时，先核对**搜到了谁**。

### 最像的名字，排在第几？

现在假设你只知道用途。原章试了 `ToolSearch(queries=["image generation"], top_k=3)`。这里的 `top_k` 指最多加载几个命中项，默认是 3。先猜猜生成图片和编辑图片，谁排在前面。

[分词和计分的代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L339-L366)把查询转成小写，按英文小写字母和数字取词，下划线也会拆开，重复词只保留第一次。这次得到 `image`、`generation`。它只给延迟工具打分，按下面的规则累加。

1. 把全部词用下划线或空格拼起来，等于完整名字就加 100。
2. 每个词若是工具名中独立的一段，加 20。只匹配到一段里的部分字符，加 10。这两项取其一。
3. 这个词若还完整出现在目录的短描述里，再加 3。

| 候选 | 名字里的 `image` | 描述里有没有单独的 `image` | `generation` 得分 | 合计 |
| --- | --- | --- | --- | --- |
| `image_edit` | 20 | 有，`an existing image` 加 3 | 0 | 23 |
| `image_gen` | 20 | 只有复数 `images` | 0 | 20 |

编辑排第一。这里逐词匹配，`generation` 对不上 `gen`，也对不上 `Generate`。换成 `queries=["image_gen"]`，全名和两段各得一次分，生成工具得到 140 分。你也可以直接用 A 的精确名单，指定只取它。

[关键词搜索](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L268-L299)丢掉零分项，先按分数从高到低，再按名字升序，最后才截取前几名并加载。试着先登记 `zebra_image`，再登记同样描述的 `alpha_image`。两者同分，搜 `image` 仍是 `alpha_image` 在前。即使只取一个，结果也不随登记顺序漂移。再搜一次，顺序照旧，已加载的匹配项会标成缓存命中。

**精确名单走另一条路。** 传 `["image_gen","read_file","image_gen","image_edit","unknown"]`，每个名字只处理第一次。命中项依次是 `image_gen`、`image_edit`，没在延迟目录里找到的名字依次是 `read_file`、`unknown`。这条路径保留各组内的请求顺序，不按分数重排，也不受 `top_k` 限制。

两条路返回同一种 [`ToolSearchResult`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L107-L150)。`matches` 里每项都有名字、分数、完整说明和是否已缓存的标记。`missing` 可同时非空。只要有一个命中，`ok` 就为真。没有任何命中时，精确查找报告缺失的名字，关键词查找报告整理过的查询。结果里两项都空时才会显示通用的无匹配提示。

<a id="guard"></a>

## D　少写一对方括号，会在哪一步停下？

<a class="step-link" href="#walk-D" data-jump="D02">去掉方括号 · 看第 2 步 ↗</a>

```text
ToolSearch(tool_names="image_gen")
```

肉眼看，名字拼对了。但[搜索入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L657-L674)要求 `tool_names` 和 `queries` 各自是列表或留空为 `None`。字符串没有通过检查，程序返回 `Error: tool_names must be an array of tool name strings.`。它没有逐个查找字母，也不会在名单里留下任何工具。C 进入过检索，D 连检索都没进。

程序先检查两个字段的类型，再选择查找方式。哪怕另一项给了正确名单，传进来的字符串、数字、真假值或字典也会先触发错误。通过后，非空的 `tool_names` 优先，其次用非空的 `queries`，两个列表都为空或省略时就提示 `provide tool_names or queries`。这里只检查外层容器，不能据此推断每个元素都合法。

还有两种容易混淆的输入。传 `queries=["图像"]`，列表有内容，但分词器取不出英文或数字，结果把 `<empty query>` 放进 `missing`。传 `queries=["image"], top_k=0` 则会在[搜索开头](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L276-L280)抛出 `ValueError`。这种参数错误可能中断循环，和搜索无命中时正常返回数据不同。

<a id="direct"></a>

## E　名字直接写成 image_gen，谁来检查？

<a class="step-link" href="#walk-E" data-jump="E02">对照直接调用 · 看第 2 步 ↗</a>

B 已经说明，没加载时，**延迟执行入口**会拒绝配图。现在保留 B 的空名单和配图文字，只把请求送到另一个入口。下面是特意写给模拟循环的一条测试输入。

```json
{"name":"image_gen","input":{"prompt":"README comparison"}}
```

先在[循环的分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L830-L848)里找 `DeferExecuteTool`。请求最外层的 `name` 现在是 `image_gen`，会落入最后的 `else`。这一段把其余请求都当即时工具处理，直接按名字找函数。而 [`get_handler`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L241-L249) 对两类工具都能返回函数。

结果出人意料。E 和 A 得到相同的模拟文件名，画图函数也进了 1 次。可是 E 的已加载名单仍为空，延迟执行请求计数是 0。日志把这次调用标成 `immediate`，注册表里的 `defer=True` 没有变。

这也说明，判断一次调用是否经过检查，要先看入口。**走 `DeferExecuteTool` 时会查加载状态。这个版本的模拟循环没有对所有入口做同样的检查。** E 是人为构造的调用，不能据此断定真实模型服务会接受没有列在即时工具表里的名字。如果你来修这段程序，应该在哪个分支核对工具类别，才能既保留 `read_file` 的直接调用，又挡住 E？

<a id="contract"></a>

## F　取到了说明，却忘了传 prompt

<a class="step-link" href="#walk-F" data-jump="F05">只去掉 prompt · 看第 5 步 ↗</a>

沿用 A 的两步，只把第二步换成 `DeferExecuteTool(toolName="image_gen", params={})`。你会看到「请先搜索」，还是别的错误？

三项检查全过了。到 [`handler(**params)`](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L693-L698)，Python 尝试把输入和函数参数一一对应，发现缺少必填的 `prompt`，在进入函数体前就失败。程序把异常转成以 `Error executing image_gen:` 开头的工具结果，下一轮可以据此补参。F 和 B 的画图次数都是 0，**F 已经加载过说明，B 没有**。

给一个多余的参数名也会报错。函数内部也可能出错，例如把 `prompt` 设成整数，进入函数后才在 `.lower()` 处失败。反过来，传入说明里没有列出的尺寸 `tiny`，模拟函数照样把它拼进返回文字。这里依靠 Python 传参和函数本身的行为。[s02 的校验器](/zh/s02/source/#L259)只检查了部分 JSON Schema 规则，s03 的这个入口也没有调用它。

### 谁保证说明和函数对得上？

[注册时](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L171-L200)，空名称、重复名称、与说明里名字不符的名称，以及缺少对象型 `input_schema` 的定义，都会引发 `ValueError`。同名再登记一次与同名再搜索一次发生在不同阶段。前者会让程序分不清该执行谁，后者只是复用本次会话已有的说明。

每条 `ToolEntry` 同时保存名字、简述、参数、处理函数和 `defer`。建表时把 [8 份延迟工具说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L459-L568)和[对应的函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L632-L648)配好，之后搜索与调用都回到这张表。对外显示的是登记时选定的简述，完整的参数规则保留在 `input_schema` 里。比如，代码里能找到 `mock_exit_plan_mode` 函数，但这张表只登记了进入规划模式的 `enter_plan_mode`。光有函数，目录里还找不到它。

即使把说明和函数放在一起，还得检查两边的参数是否一致。原测试把 8 个延迟工具逐个试过，先填全部字段，再只填必填字段，随后核对可选字段的默认值。比如生图的尺寸和风格默认值与说明一致，`seed` 省略时函数收到 `None`。没写默认值的可选项里，`computer_use.text` 保留了一个例外，默认是空字符串。

[函数参数表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L385-L411)还能解释测试为什么专门传 `seed=0`。零是用户给的值。改图的 `image_edit` 可以另外指定尺寸，查代码的 `lsp` 可以单独传行号或列号。测试会尝试可选项的不同组合、零值、其他枚举值，再逐一去掉必填项或塞进陌生参数名。给这三个工具的 `params` 传 `None` 时，入口先改成空字典，最终仍会缺参。对于非空列表、非空字符串、非零整数或键为数字的字典，Python 也无法按名字传参。

如果你在搜索结果的必填名单 `required` 里追加一个 `injected`，下回查询会多出这项吗？[注册](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L192-L200)、[生成说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L87-L94)、[从缓存取出](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L301-L310)、[准备返回数据](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L116-L124)时都做了深复制，嵌套列表也会另存一份。改动原始定义、某次命中的说明或准备输出的数据，都改不到先前登记的那份规则。只把外层字典复制一遍就做不到这一点。

<a id="figure"></a>

## 再看原图，哪条线代表调用？

![启动时的两类说明经查询连到搜索结果，已加载说明沿绿线进入三项检查，下方才是处理函数和结果，橙框另列四种失败](/s03/deferred-loading.svg)

先从左上读到右上。深蓝框把启动材料分成完整说明、简短目录和两个入口。第一根蓝箭头 `query` 把查询送进搜索。第二根 `top-k` 表示关键词路径只取前几名，图里的稳定排序也适用于这条路径。精确名单按原顺序去重。右上的 `matches` 附说明和加载状态，`missing` 记下没找到什么。会话缓存由注册表保管，搜索结果拿到副本。

再沿绿色弯箭头往下读。那条线说明执行时要查已加载的说明。搜索完成时，程序还要等下一条执行请求。横向两根绿箭头把「找到处理函数」「属于延迟工具」「说明已加载」三问连起来。三问都通过才走到底部的向下箭头，用同一条登记记录里的函数取得工具结果。

左下橙框的四种失败分散在不同地方。未命中是搜索结果，重复注册在建表时抛异常，未加载就执行和把即时工具送错入口会收到两种不同的错误文字。图里说的「明确结果」，既包括启动异常，也包括可以带回下一轮的文字。

原章另有一张代码关系图。把 A 的两次请求分别放上去，留意注册表还单独连到执行器。即使搜索返回了说明，执行器也得回注册表找真正的函数。

```text
注册表 ┬→ 即时工具的完整说明
       ├→ 延迟目录 → ToolSearch → 搜索结果 → 会话中的已加载说明
       │                                          ↓
       └──────────────────────────────→ DeferExecuteTool → 工具结果
```

这里的「搜索结果 → 已加载说明」画的是二者的关系。按实际写入顺序，[命中时先写缓存](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L301-L310)，再组装搜索结果。要对照图中英文标注，可以打开[英文原图](/s03/deferred-loading-en.svg)和[原章代码关系图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/README.md#L12-L24)。

<a id="loop"></a>

## 谁把第一轮拿到的说明交给第二轮？

A 需要的是两次工具请求。在[模拟循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L793-L856)里，模型第一轮提出搜索，程序把返回文字填进一条 `tool_result`，连同工具名一起放进本轮的结果列表。处理完本轮的全部调用，程序才把这个列表追加到消息里。第二轮提出执行请求，结果又按同样的办法追加。第三轮没有工具调用，程序打印回答，结束。

你在终端可能只看到一行带 ✓ 的提示。[日志只挑出带 ✓ 或 ✗ 的行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L823-L828)，消息里保存的却是完整返回文字，包含参数说明。D 的错误行没有这两种标记，照样会随结果进入消息。控制台没显示，不能推出程序没记录。

这里沿用了 s02 的「从同一注册表找定义和函数」，[章节声明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L31-L40)也明确保留了分发职责。细读代码时还要记住几处变化。

- [s01](/zh/s01/#source/s01/A/5/1/250) 和 [s02](/zh/s02/source/#L540) 都先记下助手的完整回复，再以 `user` 角色回填工具结果。s03 [把一组结果以 `assistant` 角色追加](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L850-L856)，每条记工具名，没有单独的调用编号。`MockLLM` 不读取对话历史就能按脚本回答。这是离线示例的简化写法，接入真实模型时要按所用服务的接口约定来写。
- 这里按列表顺序逐个调用，没有沿用 s02 对安全只读批次的并发调度或那套参数校验。同一轮给出多条请求时，排在后面的请求能读到前面已经改过的缓存。但本轮的请求早已给出，模型要到下一轮才可能根据搜索结果调整参数。
- [判断是否继续](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L705-L714)只看调用列表是否非空。虽然注释提到 `stop_reason`，代码没有据此退出，也没有 s02 的轮数上限。[模拟模型](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L749-L761)按顺序取预设回复，用完就回一句没有调用的文字。不能从这次三轮结束推断循环最多跑三轮。

为什么让模型通过通用入口执行？还有一种做法是搜到工具后，把它加入下一轮发给模型服务的 `tools` 列表。原章选了两个固定入口，这样离线也能看到每次加载和执行，不依赖服务能否在对话途中改变工具列表。两种设计都要让模型在发出执行请求前获得准确的参数说明，同时控制一次展开多少项。

如果你熟悉操作系统，可以回看[程序末尾的动态链接类比](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L1011-L1025)。工具名像符号，搜索像按名字解析，拿到的说明约定怎么调用，执行才相当于实际调用。这个类比只解释「先凭名字找到，再调用」的次序。本例的函数早已在程序里，变化的是会话中的说明。

<a id="cost"></a>

## 少带了多少说明？如果八个工具都搜到呢？

估算 **token** 时，[代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L59-L67)没有运行模型的分词器，只把每项说明转成 JSON 文本，用字符数整除 4，最少算 1。目录则逐项估算「名字加简述」的长度。你可以用[启动统计](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L314-L336)和[结尾统计](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L983-L1004)核对下面这笔账。

| 情形 | 教学程序估算的工具说明总量 | 相对一次全给 |
| --- | --- | --- |
| 14 项完整说明一次给齐 | 1,128 | 比较基准 |
| 刚启动，只读文件就停 | 6 项完整说明 407 + 8 行目录 124 = 531 | 少 597，约 53% |
| A 只加载过生成图片的说明 | 531 + 131 = 662 | 少 466，约 41% |
| 把 8 项延迟工具全部加载 | 531 + 721 = 1,252 | 多 124，正好多了一份目录 |

这也解释了为什么搜索只取前几名。搜到的工具即使没执行，加载它的说明也有成本。反过来，重复搜索同一个工具，程序只按缓存里不同的名字累计一次，但消息里仍可能反复出现同一份说明。因此表格只比较两种装载办法，真实请求还受模型服务怎样编码和缓存、工具数、说明长度及实际命中数影响。41% 不能当作产品的固定节省比例。

<a id="practice"></a>

## 亲手复现，再换一个条件

不装任何东西也可以用上面的表格推演。要在本机核对，请在[固定版上游仓库](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b)根目录运行。单独保存 `code.py` 会缺少[公共演示模块](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L42-L52)。下面两种方式都用离线模拟，无需密钥。

```sh
python3 s03_deferred_loading/code.py
python3 s03_deferred_loading/code.py --interactive
```

第一条运行[原章的猫咪例子](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L717-L746)。第一轮查 `image_gen`，第二轮提交 `a cat sitting on a desk` 和尺寸 `1024x1024`，得到模拟文件名 `a_cat_sitting_on_a_desk.png`。第三轮提到还可以用 `image_edit`，并没有加载它。会话统计是三轮、两次工具请求、一次搜索、一次延迟执行。如果加上 `--demo`，公共入口只介绍章节位置和学习材料，想看上述调用过程请用第一条原命令。

第二条进入[交互模式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s03_deferred_loading/code.py#L876-L925)。先想想下面两次 `run` 有什么不同，再逐行输入。重开交互模式可以得到一份空的已加载名单。

```text
tools
run image_gen {"prompt":"README comparison"}
schema image_gen
run image_gen {"prompt":"README comparison"}
q
```

`tools` 只列目录，第一次执行会被拒绝。`schema` 按名字加载，第二次才返回模拟文件名。`run` 省略参数时会用空对象，把参数写成不合格式的 JSON 文本 则先提示格式错误，工具还没接到请求就会回到输入提示。

再开一次，照原章输入 `tools`、`search image`、`schema image_gen`、`run image_gen {"prompt":"a cat at a desk","size":"1024x1024"}`，最后输入 `q`。这回 `schema` 为什么显示 `cache hit`？因为前面的关键词搜索已经加载了编辑和生成两项。最终显示的是 `a_cat_at_a_desk.png`。

装有 pytest 时，可以从[原来的五项行为测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s03_deferred_loading.py#L42-L133)入手，再跑其余三个文件。

```sh
python3 -m pytest -q tests/test_s03_deferred_loading.py
python3 -m pytest -q tests/test_s03*.py
```

先核对重复注册、未命中、同分顺序、发现前后执行、即时工具误入这五件事。其余测试把名单类型、处理函数参数、默认值和深复制也纳入检查。五项里用 `echo` 的那一项尤其容易复现，给它同样的 `hello`，先收到「请先搜索」，按名字发现后才得到大写的 `HELLO`。

<a id="challenge"></a>

## 独立挑战　搜索说没找到，它有没有偷偷加载别的工具？

假设有人改了搜索程序。搜 `calendar` 时仍显示「找不到」，但程序悄悄把 `image_gen` 写进会话。请设计一个能抓住这个错误的最小测试。你要准备怎样的初始状态？哪些断言放在搜索前后，哪些留到尝试执行之后？先写下自己的版本，再看核对办法。

**陌生变式**　新会话只做一次 `ToolSearch(queries=["image generation"], top_k=1)`，随后发 A 的配图请求。请写出留下的工具名、进入画图函数的次数，以及要让原请求成功，你最少可以改动哪一处。再想想，为什么只检查「搜索有命中」很容易漏掉这个错误？

<details>
<summary>写好后再核对反例和变式</summary>

让注册表先加载 `cron_list`，确认已有这一项且没有 `image_gen`。这样既能抓住误加，也能抓住误清空。把下面几行放进原行为测试文件的新测试函数，沿用文件里的 `load_s03()`。

```python
s03 = load_s03()
reg = s03.build_registry()
reg.load_by_name(["cron_list"])
before = reg.get_loaded_names()
assert before == ("cron_list",)

result = reg.search(["calendar"], top_k=3)
assert result.matches == ()
assert result.missing == ("calendar",)
assert reg.get_loaded_names() == before

out = s03.handle_defer_execute(
    reg, "image_gen", {"prompt": "README comparison"}
)
assert "Call ToolSearch first" in out
```

最有用的是比较名单的那句断言。把它放在搜索刚返回、还没执行或再次搜索的时候。试着在 `result = ...` 之后故意插入 `reg.load_by_name(["image_gen"])`，原来的结果文字没变，名单相等这一行却会失败。最后那次执行用完整参数，排除了「缺少必填项才失败」的干扰。

变式只加载得 23 分的 `image_edit`。得 20 分的 `image_gen` 排在第二，画图函数进了 0 次。把 `top_k` 改成 2 就能包含它。若只想加载一个，直接按名字查 `image_gen`。前一个测试查「不该增加的有没有增加」，这里查「想要的那一个到底在不在」。

</details>

### 继续改代码时，保留哪些证据？

原章还留了四个可以独立尝试的改动。

1. 给评分器加同义词。故意让两项得分相等，再把登记次序反过来，检查名字升序是否保持。
2. 给搜索结果加 `query_id`，即本次查询的编号。让后续执行也记下它，试着从多轮记录中找出哪次搜索带回了这份说明。
3. 把已加载名单和说明移入单独的 `ToolVisibility` 对象。让两个会话共用工具定义，只有第一个会话搜过。第二个能不能执行？关闭第一个该丢掉哪些记录？
4. 换用离线 BM25，根据词频、词的稀有程度和文本长度给候选打分。换成向量检索或混合检索也要保留命中、缺失、缓存标记和稳定顺序。先让原来的五项行为测试继续通过，再补一项新排序的测试。

<a id="next"></a>

## 如果头图已经存在呢？

现在你能从目录找到 `image_gen`，也能解释程序为什么愿意接收这组参数。这一版只返回了模拟文件名。假如下一步真的要把头图存到笔记旁边，那里已经有一张同名文件，助手能直接覆盖它吗？

搜索记录只能回答「这次会话取过哪些调用说明」。要不要允许覆盖、何时停下征求同意、执行前后还要做哪些检查，是另一个问题。带着这个问题进入 s04，看看权限和钩子各管哪一步。钩子是程序在动作前后安排的检查或处理步骤。

[进入 s04，追踪两次没有写进去的请求 →](/zh/s04/)