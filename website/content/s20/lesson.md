

## 明天开会，先给同事看哪一份？

[上一章](/zh/s19/)的四根柱子还记得吗？四个季度里，因重试重复创建的问题单分别有 12、18、24、16 张。你能看出第三季度最多，第四季度回落。至于改动有没有奏效，还得查每个季度的请求总量。

同事准备拿这组数字去开会。你给他发了一句「图画好了，在工作目录里」。他回了一句。

> 我要先讲结论，再给大家看图。有人追问数字，我还得能查回原始数据。

这次要交三件东西。简短说明 report.html 负责讲结论，柱形图 chart.svg 负责比较，data.json 留给想复算的人。你会按这个顺序交吗？

先沿用这个安排。稍后只让第一份文件缺失，看看助手会不会替你把第二份顶上来。**如果回执仍然说交了三份，你信哪一行？**

<a id="picture"></a>

## 原图里，排序和分批是两个决定

![结果交付系统，上排是生成到展示，中间按查看顺序排三项，底部对照一次交和分开交](/s20/result-presentation.svg)

先沿最上排走。紫框里，助手生成产物。黑箭头通往蓝色的 present_files，蓝箭头接到绿色的用户界面。这里期望读者直接看到成果卡片，第一项得到焦点，HTML 还能在面板里预览。把文件路径放进一句回复里，用户仍得自己去文件夹里找。

中间三条色带表示同一次调用里的顺序。红色 1 留给最先看的结果，黄色 2 放相关补充，蓝色 3 放参考资料或下载项。这些数字来自数组的位置，没给文件另设权重。若同事只想展示趋势，可以主动把图排到第一。

最下方，左边把 report.pdf、index.html 和 data.json 放在同一个数组中。右边把 a、b、c 分三次发送。右边没有丢文件名，却丢了「哪一件最重要」这层关系。每一次调用都有自己的第一项。

[英文原图](/s20/result-presentation-en.svg)保留同样的对照。[原章流程图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/README.md#L12-L22)还拆出了几个环节。从完成的工作里整理清单，把每项转换成卡片，再组织成一条交付消息，交给用户。虚线在格式化与运行状态之间往返，提出了恢复问题。本章代码只在内存里保留交付历史，最后我们会查它能保留多久。

<a id="queue"></a>

## 先从工作目录里挑出真正要交的东西

<a class="step-link" href="#walk-A" data-jump="A01">读取传入的清单、说明和工作目录 · 看第 1 步 ↗</a>

桌上还有一份读过的配置、一个只改了几行的源文件和一长串运行日志。把五六个路径全塞进对话，对开会的人有什么帮助？

[教学系统提示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L87-L98)要求只挑这次新生成、用户确实需要查看的结果。读过的配置和顺手改过的源文件不作为本次新产物来交。若用户要的正是三份新写的工具脚本，那三份脚本都该进清单。日志用于排查问题，留在核验材料里即可。解释中要保留会影响结论的风险。

比较合适的一句话是「第三季度有 24 张，第四季度降到 16 张。报告、图和明细都在下面，判断重复率还需要各季的请求总量」。这句解释告诉同事先看什么、还缺哪项证据。没人需要把全文读两遍。

随后用[统一的工具入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L415-L430)传入有序清单。下面是 A 的输入。为便于对照，实验里的 explanation 采用短句。

```json
{
  "files": ["report.html", "chart.svg", "data.json"],
  "explanation": "Q3 24 → Q4 16"
}
```

files 是必填的字符串数组。explanation 可选，用来简述结果。还可以提供工作目录 cwd，稍后再核对它究竟影响了什么。

原章对产生可查看结果的任务有三条要求。用文字简要说明，把相关材料放在一次调用里，把 present_files 作为最后一次工具调用。之后仍可以有结束语。只交卡片不给解释，或花大段文字重复文件内容，都让人更难找到重点。

这些要求写给助手。函数并没有检查文件是哪一轮生成的，也没有阻止你再调一次。案例 H 会利用这个区别，看看分三次交的代价。

<a id="resolve"></a>

## 同样一个文件名，程序去哪儿找？

<a class="step-link" href="#walk-A" data-jump="A02">网址和绝对路径保留，其他相对 .deliverables 解析 · 看第 2 步 ↗</a>

先看两个容易弄混的目录。s19 把组件留在 .widgets，s20 启动时在自己的工作目录下[创建 .deliverables](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L75-L77)。它不会自动扫描上一章，也不会把组件搬过来。

实验在临时目录重新用 s19 的函数生成同一组四季柱子，再用 s20 的写入函数把图、说明和数据分别存到 .deliverables。没有碰读者的文件。report.html 是一句静态说明。data.json 保留四个原始值。

```json
{"Q1":12,"Q2":18,"Q3":24,"Q4":16}
```

[处理工具请求](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L432-L456)时，助手按顺序检查每个字符串。

1. 以 http:// 或 https:// 开头的地址，原样传下去。
2. 绝对路径保持不变。
3. 相对路径放在 OUTPUT_DIR 下解析成完整路径。A 的 report.html 因此指向 .deliverables 里的那份说明。

这一步只算出地址，文件还不一定存在。直接调用 ResultPresenter.present_files 会跳过助手的这层路径处理。比较两次实验时，先查走的是哪个入口。

原章建议把 cwd 设为当前工作目录的绝对路径，方便桌面应用把预览送回所属会话。它还把这个参数列为本地开发服务不可达时寻找备用文件的必要信息。教学入口没收到 cwd 时传入 WORKDIR，展示函数收下它，却没拿它计算路径。我们只改 cwd，让它指向另一个临时位置。三张卡仍来自原来的 .deliverables。

<a id="count"></a>

## 先计数，还是先看文件在不在？

<a class="step-link" href="#walk-A" data-jump="A03">先判空，再累计传入的项数 · 看第 3 步 ↗</a>

答案就在[入口的前几行](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L248-L260)。清单为空时，程序马上返回 `Error: No files to present.`。这就是 D。它没有卡片，没有预览请求，也没有新增历史。

只要清单不空，程序先把清单长度加到 total_delivered。**计数加三的时候，它连第一份说明是否存在都还不知道。** 接下来才会打印简短说明，依次为每一项制作卡片。

所以看到「累计三项」时，先把它读成「收到三项要展示的材料」。要确认三项都准备好了，还得再往下查。

<a id="card"></a>

## 一张成果卡片里有什么？

<a class="step-link" href="#walk-A" data-jump="A04">把每批第 0 项标成主项 · 看第 4 步 ↗</a>

卡片是文件或链接的简短记录。你可以把它想成放在文件前的一张索引纸。上面能看到文件名、类型和大小，不用展开全部内容。

[ArtifactCard](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L153-L174)保存路径、名称、扩展名、图标、类别、大小、是否存在、是否主项、是否网址。主项就是这批里的第一张。只要位置排第一，哪怕文件缺失，主项标记仍然在。

[创建本地卡片](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L204-L226)时，程序把扩展名换成小写，按表查图标和类别。未知后缀使用回形针和 other。再查路径是否存在，存在时读取文件大小。若读取大小时遇到系统错误，大小保持初值 0。不能只看 0B 就断言文件真的为空。代码也没在这一步检查内容是否符合扩展名。

有个容易亲手查出的差异。我们只给报告写了这一行。

```html
<p>Q3 24 → Q4 16</p>
```

[写入函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L377-L384)拿字符串长度填进写入提示，显示 20 bytes。中间的箭头只占一个字符，用 UTF-8 保存却占三个字节。成果卡从文件系统取大小，得到 22B。用哪个数字估计下载量？要用后者。

[大小换算](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L177-L184)以 1024 为界。1023 字节仍显示 1023B，1024 字节变成 1.0KB，1,048,576 字节变成 1.0MB。图是 2,320 字节，显示 2.3KB。JSON 没有缩进或末尾换行，只有 33B。

<a id="display"></a>

## 同事在终端里会读到哪几行？

<a class="step-link" href="#walk-A" data-jump="A05">按顺序打印每张卡 · 看第 5 步 ↗</a>

A 先显示文字，再按传入顺序[逐一制作并打印卡片](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L262-L281)。以下摘出本机输出中的三行。星号只出现一次。

```text
★ 🌐 report.html  (22B)
  🖼️ chart.svg    (2.3KB)
  📋 data.json    (33B)
```

有些示意图把第一份报告单独画在预览面板，只在下面画另外几张卡。实际脚本连报告也打印出来了。遇到缺失文件时，名称旁改写 NOT FOUND。网址则显示 URL 和浏览器预览提示。

[扩展名表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L105-L150)比这三行丰富。下表把教材描述的桌面体验和教学脚本分开。判断实际行为时，以接下来的首项分发代码为准。

| 类型 | 教学表识别的后缀 | 桌面应用的预期用途 |
|---|---|---|
| 网页 | .html、.htm | 可操作的预览面板和卡片 |
| 图片 | .svg、.png、.jpg、.jpeg、.gif、.webp | 缩略图 |
| 文档 | .pdf、.docx、.pptx、.xlsx | 打开或下载 |
| 视频 | .mp4、.mov、.webm | 播放 |
| 代码 | .py、.js、.ts、.go、.rs、.java、.c、.cpp | 语法高亮 |
| 数据 | .json、.csv、.yaml、.yml、.xml | 信息卡片 |
| 文本 | .md、.txt、.log | 文件信息 |

图标也有细节。原章示意里 JSON 和 CSV 共用剪贴板，当前代码给 CSV 用柱形图标。表里只有 HTML 的 opens_preview 标为真。脚本决定是否尝试打开文件时，并没有直接读取这个字段，所以图片排在第一也会触发预览请求。

<a id="primary"></a>

## 第一个文件找不到，要不要自动打开第二个？

<a class="step-link" href="#walk-A" data-jump="A06">只检查每批第一项 · 看第 6 步 ↗</a>

C 保留同一个数组，只让 report.html 缺失。图和明细都在。请先选一个预测。

- 星号移到 chart.svg，程序尝试打开图。
- 星号仍留给 report.html，程序提示找不到它。
- 整批被拒绝，三张卡都不显示。

实测第一行变成 `★ 🌐 report.html [NOT FOUND]`。图和数据仍有卡片，星号没有动。[选择主项](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L283-L294)只取 cards 的第 0 项，不会向后寻找替补。我们特意让检查程序断言「这时会请求打开 chart.svg」，断言失败。

为什么要保留这个差别？原本排第二的图里没有报告的限制说明。若程序悄悄换成图，同事可能把「少了 8 张」误读成「重复率已经下降」。可靠的交付要指出缺失项，并决定是否需要补做后再交。

<a id="preview"></a>

## 排在第一，就一定会打开吗？

<a class="step-link" href="#walk-A" data-jump="A07">核对浏览器替身记录的请求 · 看第 7 步 ↗</a>

先看三次只改变顺序的实验。图片和报告沿用同一份，数据一字未改。

| 案例 | 输入顺序 | 首项处理 | 浏览器请求次数 |
|---|---|---|---|
| A | 说明、图、数据 | 请求打开 HTML 预览 | 1 |
| B | 图、说明、数据 | 请求打开图片 | 1 |
| E | 数据、说明、图 | 打印数据已就绪 | 0 |

这就解释了为什么「排第一」和「打开」要分开记录。[网页](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L328-L334)会尝试把本地文件地址交给浏览器。[其他文件](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L336-L349)里，图片也尝试打开，代码和数据各打印一条准备就绪的提示，文档、视频、文本等进入通用提示。看到 Auto-opening 那一行，还不能断定调用过浏览器。

原章用内嵌网页或隔离框说明 HTML 预览，用界面组件来画成果卡。这里的 Python 程序只打印终端卡片并调用 webbrowser。实验把打开操作换成计数替身，不会实际打开文件。A 和 B 的替身返回 False。G 唯一的变化是让替身抛出异常。程序提示不能自动打开预览，最后仍会登记这批材料。

还有一种入口。F 把第一项换成 `http://localhost:3000`，代表开发中的本地页面。[网址卡片](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L187-L202)保留整个地址，扩展名写作 [URL]，类别为 url，大小用横线，存在标记直接设为真。地址字符串里带 localhost 或 127.0.0.1 时用电脑图标，普通地址用链接图标。

[打开网址](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L320-L326)的函数向浏览器提交地址，捕获异常时打印提示。F 实测只有一次替身请求。整个实验没有启动服务器，也没有探测端口。存在标记不能证明网站可达。

原文介绍的桌面流程要求先启动开发服务，再核对可达性，能访问才预览。不能访问时需要提示，并考虑按 cwd 回到本地文件。教学代码没有实现这几步。原文的示意函数先匹配所有 HTTP 和 HTTPS 地址，localhost 也会被这一项匹配，所以紧随其后的专门分支同样不能证明连通性检查发生了。

<a id="secondary"></a>

## 第二张卡是网页，还会再打开一个窗口吗？

<a class="step-link" href="#walk-A" data-jump="A08">只看后续卡片中的 HTML · 看第 8 步 ↗</a>

B 先展示图，说明排第二。E 先交数据，说明也排第二。两次终端都出现这一句。

```text
HTML preview available: report.html
```

[后续卡片的循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L296-L299)只在网页文件存在时打印这行提示。没有第二次打开操作。因此 B 总共只有一次请求，E 甚至一次也没有。

原章还展示了一个四项清单。第一项是 HTML 报告，后面依次放图、数据和本地服务地址。我们把首项写成临时副本内的绝对路径重做这组对照。四张卡都有，浏览器替身只收到报告的本地地址。链接卡上的文字可以写着浏览器预览，并不代表它已经被访问。

<a id="history"></a>

## 同样是三件材料，怎样会有三个第一名？

<a class="step-link" href="#walk-A" data-jump="A09">每次非空交付各记一条历史 · 看第 9 步 ↗</a>

现在做 H。顺序不动，材料不动，只把调用切成三次。每次完整执行，返回后才开始下一次。

```text
A   一次交付    ★报告   图   数据           请求预览报告
H   第一次      ★报告                      请求预览报告
    第二次      ★图                        请求预览图
    第三次      ★数据                      只打印就绪
```

A 与 H 都有三张卡。H 却有三位主角、两次预览请求和三条历史。拆开交还会打断读者原本的查看顺序。推演将 H 的三批按相同阶段对照，实际发生顺序仍是上面的三次完整调用。

[每条历史](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L301-L308)保存时间、各项路径和名称与类别、简短说明、清单长度。这里没有存入文件内容、是否存在、浏览器打开结果或读者是否看过。因此光凭历史，无法排除 C 的缺件或 G 的预览异常。

<a id="receipt"></a>

## 回执中的 3 代表什么？

<a class="step-link" href="#walk-A" data-jump="A10">对照函数的实际返回 · 看第 10 步 ↗</a>

A 的回执长这样。

```json
{
  "status": "presented",
  "files_delivered": 3,
  "primary_file": "report.html",
  "total_session": 3
}
```

**C 和 G 的四个字段和 A 完全相同。** C 缺第一件，G 预览请求出错。程序仍按输入长度返回本批数量，用首卡名称填写 primary_file，再附上当前对象的累计数量。只有回头核对卡片、打开动作和失败信息，才能区分这三次交付。

| 案例 | 只改哪一处 | 卡片 | 请求预览 | 新增历史 | 会话累计 |
|---|---|---|---|---|---|
| A | 原样 | 3 | 1 | 1 | 3 |
| B | 对调图和说明 | 3 | 1 | 1 | 3 |
| C | 说明文件缺失 | 3 | 0 | 1 | 3 |
| D | 清单为空 | 0 | 0 | 0 | 0 |
| E | 数据放第一 | 3 | 0 | 1 | 3 |
| F | 首项换成本地网址 | 3 | 1 | 1 | 3 |
| G | 打开接口抛异常 | 3 | 1 | 1 | 3 |
| H | 同序拆三次 | 3 | 2 | 3 | 3 |

每组从新的展示对象开始。H 的三份[回执](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L310-L318)各写本批 1 项，会话累计先后为 1、2、3。D 在创建卡片之前就返回了错误字符串，没有这四个字段。

如果你是助手，C 应该怎样回复同事？可以明确告诉他「四季图和数据都找到了。说明文件缺失，系统没有自动打开下一份。开会前需要补齐说明」。保留能帮他决定下一步的信息就够了。

<a id="session"></a>

## 关掉程序，再进来能找回什么？

<a class="step-link" href="#walk-A" data-jump="A11">先读本次历史，再查新对象 · 看第 11 步 ↗</a>

在同一个展示对象上调用 [show_history](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L351-L362)，能看到交付批次和总项数，每批按本地时间列出数量，接着是各项名称和类别。清单中有一条 explanation，历史视图没有把它打印出来。

实验让三件文件留在临时目录，再创建一个新的 [ResultPresenter](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L244-L246)。现在历史显示 No deliveries yet。文件还在，清单却找不到了。脚本初始化的是一个空列表和一个从零开始的计数器。

回到 s19 的区别。解释中间步骤时可以多次展示 SVG 或 HTML，图跟着文字走。任务结束时，present_files 把最终的文件或网址作为一批独立卡片交出去。两者可以共用同一张图。单独出现一张卡，并不保证重启后它会跟着会话回来。

<a id="practice"></a>

## 离线核对时，先分清哪一段是实测

在上游仓库里，下面的命令可以不接模型查看章节位置。

```bash
python s20_result_presentation/code.py --demo
```

它只介绍学习路线。A 至 H 另外用本机临时目录、合成数据和客户端替身，经过助手的真实分发函数运行。实际写入了三份测试材料，C 只准备图和数据。观察了卡片、历史、回执和浏览器替身收到的请求。没有访问任何站点，也没有验证网页、缩略图或播放器是否真的显示。

在仅放入 s20 的隔离副本中，另跑过上游两项公共导入测试。它们覆盖离线导入和临时主目录，并不检查交付顺序。下面的片段展示怎样在已经载入 s20 模块的离线测试中复核 C。只用合成输入和测试替身。

```python
import json
from types import SimpleNamespace
from unittest.mock import patch

def check_missing_primary(s20, tmp_path):
    with patch.object(s20, "OUTPUT_DIR", tmp_path), \
         patch.object(s20.webbrowser, "open", return_value=False) as opened:
        s20.run_write("chart.svg", '<svg viewBox="0 0 680 400"></svg>')
        s20.run_write("data.json", '{"Q1":12,"Q2":18,"Q3":24,"Q4":16}')
        presenter = s20.ResultPresenter()
        agent = s20.DeliveryAgent(presenter)
        request = SimpleNamespace(name="present_files", input={
            "files": ["report.html", "chart.svg", "data.json"]
        })
        receipt = json.loads(agent.handle_tool_call(request))
        assert receipt["files_delivered"] == 3
        assert receipt["primary_file"] == "report.html"
        assert len(presenter.delivery_history) == 1
        opened.assert_not_called()
```

原章另给了 `python s20_result_presentation/code.py`。普通入口在交互前就要初始化客户端和检查模型配置。[斜杠命令](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L500-L542)里，/history 读交付历史，/dir 请求打开产物目录，q 结束交互。替身返回 False 时，/dir 仍打印 Opened，和预览请求一样需要另查实际结果。

普通问题会进入[模型循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/code.py#L458-L493)。助手接收文字和工具调用，逐个处理调用块，按编号回传完整结果。终端显示时，present_files 的说明只取前 80 个字符，输入预览再截到 120 个字符。实际交给处理函数的仍是原始调用。内置工具可以运行命令、写入和读取文件。读取只返回前 5,000 个字符。这个脚本没有把任意路径限制在一个安全目录里。实验只使用为本章准备的临时路径，没有执行命令工具。

原文的四个试题还能换个角度看。生成项目 HTML 报告，检查助手是否记得交付。制作计数器页面，区分生成文件和页面交互。写三个工具脚本，判断哪一个最该先读。制作 SVG 与 JSON，检查图与原始数据能否成对找到。每个问题都要回到具体证据，不能拿一条 presented 回执代替答案。

<a id="challenge"></a>

## 同一份报告写进清单两次，会生成几张卡？

保持报告存在，只把 files 换成两次 report.html。这次不要急着试，先预测卡片数、主项数、预览请求数和历史里的项数。

需要提示时，找一找枚举清单和处理后续 HTML 的两个循环。程序是否有任何一步先按路径去重？

实测出现两张卡，只有第一张带星。预览接口收到一次请求，第二张只打印可预览。新增一条历史，记录两项。文件只有一份。交付之前，整理清单的人要自己检查重复项。

原章还留了三个可以分开做的改进。

1. 给本地开发地址添加可达性检查。原文用简单的 HTTP 服务和 8000 端口做示例。先用替身分别模拟可达、不可达，再明确何时提示或改看本地文件。当前实验没有启动服务。
2. 给清单添加 groups，将报告、数据和源码分组。先决定跨组第一项怎样选，再检查会不会无意中触发多个预览。
3. 把已有的内存历史扩展为可回溯记录。除了材料名称，还应考虑怎样区分找不到文件、预览失败和用户确实看过。

[完整教学源码](/s20/code.py) · [中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/README.md) · [英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s20_result_presentation/README.en.md) · [许可](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE) · [署名说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md)。桌面应用的界面行为取自开源教材的设计描述，未核实商业产品内部实现。

明天重启后，能找到昨天交出的四季图和说明吗？还能查到当时说了什么、调用模型花了多少吗？[下一章 s21](/zh/s21/)从 SQLite 的七张表和预写日志继续追踪会话与用量。先留一个问题，数据库究竟保存了哪些记录，能不能靠它自动找回本章的三张卡？