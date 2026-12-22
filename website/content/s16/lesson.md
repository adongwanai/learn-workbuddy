

## 一句话里有两件事

小林改好了使用指南 `docs/guide.md`，想请助手看看里面的示例代码。他说了两次，第二次只删掉半句话。

> A　审查代码，再提交代码
>
> B　审查代码

同一个助手、同一份文件、同一个读文件工具。你猜，两次都会先打开审查清单吗？如果只发出一次 `read_file` 请求，哪一次能走到读取这一步？

[上一章](/zh/s15/)给项目说明、记忆和技能分配了有限的提示空间。小林偶尔才需要「怎么提交修改」这份指南。我们能先把它的名字放在目录里，需要时才把操作步骤交给模型。这样一份按需取用的操作指南叫**技能**，打开文件、执行命令的能力则由**工具**提供。看懂一份指南，离真正做成一件事还差几步。

在推演里先选 A。每个案例都从独立的内存状态开始。程序按教学源码匹配和加载技能。我们让一个模拟模型固定请求读取一次，再结束这一轮。读取函数用计数器代替，进来一次就返回「合成标题」。实验没有打开真实文档、执行 Git 命令或访问网络。除了结果，还请看**读取函数进了几次**。

<a id="entries"></a>

## 先给模型看哪三行？

<a class="step-link" href="#walk-A" data-jump="A01">解析三份预设，建立索引 · 看第 1 步 ↗</a>

[初始目录](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L452-L477)按顺序有三条。把它们放在一起，试着挑一条来帮小林。

- `git-commit`　规范的 git 提交流程
- `code-review`　代码审查流程和检查清单
- `deploy-check`　部署前检查清单

每个条目都有标题和一句摘要。负责准备模型输入的程序还拿着「什么时候读」的触发词、文件位置、来源、权限和是否已加载等信息。模型收到的[系统提示](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L708-L727)先列标题和摘要，提示它需要时可以调用 `Skill` 工具。三份操作步骤此时都不在提示里。

这里有两个容易混淆的「已经读了」。教学程序从内存字典 `SEED_SKILLS` 取出三段文字，把每段的头部和正文分开，存进 [Skill 对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L270-L288)。本机实测三段正文分别有 370、223、189 个字符。这时模型还没读到任何一段。开场打印的「仅索引」描述的是模型这边的状态。

原章用每项索引约 50 个 token、每份全文约 500 到 5,000 个 token 说明能省下什么。这里的 `stats` 也只是拿条目数乘 50，三项显示约 150。字符串匹配在本地完成，无须专门问一次模型。实际正文有多长，得看文件和分词方式。

<a id="match"></a>

## 先出现的词，还是先排到的技能？

<a class="step-link" href="#walk-A" data-jump="A02">接收小林的话 · 看第 2 步 ↗</a>

回到 A。小林先说了「审查代码」，我把「应该选中 code-review」写成断言。它失败了。第一次命中的是 `git-commit`。找到[函数里的两层循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L488-L501)，试着用手指沿目录一行行往下走。

先取目录第一项，依次问整句话里有没有「提交代码」、`commit`、`git push` 或「保存修改」。程序把输入和触发词都转成小写再查子串。A 的后半句里就有「提交代码」。一旦查到，函数马上返回技能名，根本没轮到第二项。

换成 B，第一项的四个触发词都没有出现。第二项依次找「代码审查」、`code review`、`review` 和「审查代码」，最后一个才命中。小林调整了输入，目录顺序始终没变。第三项还可以匹配「部署」、`deploy`、「上线」或「发布」。

再试一句「核对标题」。这次返回 `None`，没有自动加载的技能。图里的「先搜索已有技能」就是先看看能不能复用已有办法。找不到时仍能直接处理任务。注意原章用「提交」概括触发词，预设条目写的是「提交代码」。单说「提交」并不能靠这条规则命中。

<a id="load"></a>

## 选中以后，模型马上就能看到正文吗？

<a class="step-link" href="#walk-A" data-jump="A04">标记已加载，追加到已载列表 · 看第 4 步 ↗</a>

`match_skill` 只给出一个名字。终端收到普通请求后，会[查它是否已加载](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L1037-L1048)，再决定要不要调用 [load_skill](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L504-L519)。加载函数按标题找技能，把 `loaded` 改成真，追加到 `loaded_skills`，返回状态和正文。再加载一次，返回「已在上下文中」，列表不会多出第二份。名字没找到，则返回提示和可选名称。

下一次[调用模型之前](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L858-L868)，程序重新组装提示。上面的三条目录仍在，下面多出标题和正文。A 的模型看到了提交指南，B 的模型看到了审查清单。构造提示、发送消息、实际执行工具是先后发生的三个动作。像 s15 那样把已经选中的指南放进提示，是本章继承的思路。这个小程序自己拼字符串，没有运行 s15 的整套预算选择器。

还可以在终端输入 `load code-review`，或由模型主动调用 [Skill 工具](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L734-L736)。后者把函数返回的文字作为工具回信送回去，下一轮重建的系统提示里也会出现该技能的正文。原章简例用返回值真假判断成功，实际函数连失败时也会返回非空字符串，所以要看具体回信和加载列表。

<a id="guides"></a>

## 两份指南到底差在哪儿？

把 [git-commit 原件](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L349-L381)翻到正文。先查工作区状态和改动，再暂存相关文件。提交说明用 `type(scope): description`，类型从 `feat`、`fix`、`docs`、`refactor`、`test`、`chore` 等里面选。用不超过 50 字的中文写做了什么，一次只做一件事，不带敏感文件，最后才提交。原图左下把它缩成检查状态、生成说明和提交三步。

[code-review](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L383-L415) 则从提交说明和合并请求里了解目的，检查逻辑、错误处理、命名、可读性和测试覆盖。还提醒审查者留意硬编码的敏感信息、SQL 注入、未处理的异常、重复代码和遗漏的关键路径。检查小林的文档示例，这份更合用。

[deploy-check](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L417-L448) 再往后看一步。部署前查测试、提交与推送、工作区是否干净、版本、环境配置、数据库迁移和回滚方案。部署后查健康状态、核心功能、监控和日志。正文提醒要核对推送，单看工作区干净还不能证明远端已经收到修改。

三份指南都是文字。它们告诉助手下一步该想什么。小林让助手读文件的时候，程序另查一份清单。

<a id="permissions"></a>

## 为什么 A 连文件都没读？

<a class="step-link" href="#walk-A" data-jump="A06">核对已载技能的权限声明 · 看第 6 步 ↗</a>

先查 A。提交技能只声明了 `bash`，没有声明 `read_file`。虽然它的读取路径写着 `**`，请求仍在[第一项检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L240-L245)就被拒绝，根本没有进入比对路径的步骤。计数器为 0。工具回信写明哪份技能缺了哪个声明。

再查 B。审查技能声明了 `read_file`，允许读取工作区内匹配 `**` 的路径。程序把 `docs/guide.md` 放回工作区，解析出实际位置，再转成相对路径，按区分大小写的模式比对。通过后，计数器变成 1，回信是「合成标题」。

现在选 D。保持 B 的技能，只把路径换成 `../outside.md`。这次工具名过关，解析后的路径却不属于工作区，程序在[路径检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L231-L237)就返回失败，计数器又是 0。A 和 D 的结果看似相同，最早分歧发生在两处。

选 C 再问一次。它从 A 开始，但在发出请求前额外调用 `Skill` 载入审查清单。两份正文都会进入提示。程序先查提交技能，它仍然不同意读取。接着查审查技能，它单独就能允许这次请求。最后只读了一次。

这解释了[教学版如何合并技能权限](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L814-L835)。任一已加载技能能独自通过整次检查，就通过这一层。程序没有把甲的工具名和乙的路径拼成一份新许可，也没有要求所有技能都同意。实际系统还应确认哪份技能发起了这次操作，防止无关技能借用别人的能力。

<a id="ceiling"></a>

## 通过了技能检查，谁还能拦下请求？

<a class="step-link" href="#walk-A" data-jump="A07">直接组织拒绝回信 · 看第 7 步 ↗</a>

看原章架构图中从两边进入的箭头。一边把技能正文并入提示，模型据此发起工具请求。另一边把权限声明交给检查程序。它还要考虑 **Harness 基础权限**，也就是运行这些工具的外围程序本来就允许做什么。设计目标是两层都允许才分派，任一层拒绝就返回错误。

没有加载技能时，或请求的是 `Skill` 这个加载工具时，技能层直接交回基础策略。已经有技能时，连 `SkillCreate` 也需要至少一份已加载的声明允许。A 里就算助手想记住一套新流程，光凭提交技能也没有这项能力。

沿着[实际循环](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L874-L898)看得更清楚。先看技能层是否同意，再查多余字段、必填字段和对应函数。结果带着原调用编号回到下一轮。A 和 D 都拿到了编号 `r1` 的拒绝回信，只有读取函数没被调用。终端把普通结果缩到 100 个字符，技能加载另有提示，放回消息的是实际结果。模型不再请求工具时循环结束。

这个教学循环没有完整接入 s04 的审批和沙盒。它给单独的读取函数做了目录检查，输出截到 3,000 个字符。命令函数会在工作区运行命令，超时 30 秒，合并输出后也只回传开头 3,000 个字符。[工具参数中的路径和网络检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L247-L263)针对特定工具。比如它只认命令里的若干下载、安装或克隆字样，不能从任意命令推断全部读写和联网行为。即使声明的写入范围为空，也不能靠它保证命令不会写文件。真实运行还需要 s04 和 s23 讨论的审批、隔离与出口控制。

<a id="file"></a>

## 怎样让「核对标题」下次能命中？

小林想存下一个更小的流程。以后遇到「核对标题」，只读文档目录里的文件。选 E，先看看我们交给创建函数的内容。下面为了便于阅读，按 YAML 的写法展开。上下两条分隔线中间是文件头，也叫 frontmatter，下面是 Markdown 正文。

```
---
title: docs-check
summary: 检查文档标题
read_when: [核对标题]
agent_created: true
permissions:
  tools: [read_file]
  network: false
  paths:
    read: ["docs/**"]
    write: []
---
读出文档标题。
```

标题用来查找，摘要放进目录，`read_when` 负责触发，`agent_created` 标记由谁创建。预设的三份标为假，新提议会标为真。权限分成工具名、是否请求联网、允许读和写的工作区相对路径。默认工具列表和路径为空，网络关闭。

再看[左上角的文件示意](/s16/skills-system.svg)。它写的是 `name: commit`、`triggers: [提交, commit]`、`priority: high`。把图里的三行原样放到临时的 `sampler/SKILL.md`，让[文件解析函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L318-L337)读取，得到的标题却是目录名 `sampler`，触发列表只有一个空字符串，工具声明为空。因为这里认的是 `title` 和 `read_when`，没有按 `priority` 排序。空字符串又能匹配任何输入，不能把这份图例直接装进目录当配置。

[解析程序](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L291-L315)从开头找分隔线，至多拆两次，使用 YAML 安全解析并检查映射类型。读不到文件时返回 `None`。缺少成对分隔线时，实际的文本解析器会留下空头部，把整段当正文，这和原章简例的直接退出有差别。缺少 YAML 库时，备用解析只能拆简单键值。本机模拟缺库，三份预设的嵌套权限就无法正确解析，建索引报了 `SkillPermissionError`。

<a id="build"></a>

## 越界的申请也能排队等人批准吗？

<a class="step-link" href="#walk-E" data-jump="E02">核对单行字段和权限声明 · 看第 2 步 ↗</a>

E 到 H 各自从三份未加载的预设开始，直接向内存里的创建函数提交提议。这样可以单独看写入前的检查。它们没有沿用 A 的已加载技能，也没有安装到你的机器上。

[创建入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L581-L612)首先请 [build_created_skill_md](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L536-L568) 检查标题、摘要和触发词。触发词必须组成列表，每一项和标题、摘要都要求非空单行，首尾不能带空白，不能夹分隔线或终端控制字符。正文则可以是多行字符串。程序给值加上 JSON 引号，防止冒号或引号改变字段含义，拼好后读回核对。

[权限解析](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L138-L208)只接受认识的键。工具和路径按列表处理，条目要有内容，去掉外围空白并按出现顺序去重。工具名限英文字母、数字、下划线、点、冒号和短横线。网络开关要用布尔值。路径统一斜线，去掉多余的空段和单点，拒绝绝对路径、向上跳的双点以及没有有效部分的路径。

选 H，把 E 里 `docs/**` 改成 `../docs/**`。索引仍有三项，待审批队列为空。它在构造时就被拒绝了。还没有进入风险分级，自然也没有可以批准的项目。拿不合规的权限头直接去调用审计函数，才可能看到它返回 P0。注意区分这两个入口。

校验通过后再查重。已有同名技能就不创建，已有同名待批申请也不覆盖。审计、待批和入索引沿用同一个已校验的权限对象。原章说的「只解析一次」强调权限的一致性。源码在审计和建立条目时仍会解析头部取值。

<a id="audit"></a>

## 都只要求读标题，为什么有一份要等待？

<a class="step-link" href="#walk-E" data-jump="E03">检查内容和请求的能力 · 看第 3 步 ↗</a>

E 的正文只有「读出文档标题」，没有申请网络或写入。[审计函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L639-L701)给出 P2，程序[同步更新内存目录和种子字典](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L571-L578)。索引从三项变成四项，新的系统提示里已经有 `docs-check` 的名字。此时还没有一份正文被加载。「核对标题」现在能命中它，载入之后，读取 `docs/guide.md` 的替身才会被调用。

F 只改一处，把 `network` 从假改成真。即使正文一字不改，申请的能力也扩大了。审核结果是 P1。程序把标题、技能文本、报告、时间和权限放入 `pending_skills`。再查「核对标题」，仍然得到 `None`。候选技能既不在索引里，也没有藏在种子字典里等下次重建。

沿着代码顺序还能看清三个等级的含义。

- P0 直接拒绝。示例规则会查找危险删除、提权、动态求值、执行系统命令和动态导入等字样。离线演示里的危险样本连待批队列都进不去。
- P1 等人决定。网络请求、下载、安装软件包、克隆仓库或过宽的权限修改等内容会触发它。申请联网或写路径也会触发。
- P2 可以进入索引。它只说明本轮检查没有发现上述风险。

假设已有一份空权限的旧技能，再用它和 E 的文件头做[升级对比](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L211-L228)。`permission_diff` 列出新增工具、是否新开网络、新增读路径和新增写路径。E 多了 `read_file` 和 `docs/**`。把旧权限交给审计函数，这次实测是 P1。同样一份申请，新建和扩权的判断可以不同。创建函数遇到同名项会停下，所以这个对比是单独调用审计函数得到的。

<a id="approval"></a>

## 批准、能找到和已经读到，差了几步？

<a class="step-link" href="#walk-E" data-jump="E05">按目录顺序找首个包含的触发词 · 看第 5 步 ↗</a>

让 F 和 G 停在等待这一步。模型可用的 [SkillCreate 参数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L772-L788)有标题、摘要、触发词、正文和可选的权限，没有「已经批准」字段。即使自己加上这样的参数，调用前的[字段检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L842-L847)也会拒绝它。处理申请的入口留给终端里的用户。

F 模拟用户输入 `approve docs-check`。程序[先取出申请](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L615-L636)，检查等待期间有没有同名技能进入目录，再做一次审计。同名冲突或复审变成 P0，都会拒绝并移除原申请。仍是 P1 的风险由这次明确批准承担。批准成功，目录有四项，已经能找到技能，加载列表依旧为空。再问「核对标题」，选中它，加载正文，重建提示，读取替身才收到一次调用。这个过程没有发出网络请求。

G 改成 `reject docs-check`。申请被移除，目录仍是三项，检索不到新标题。再去处理同一笔，就会提示没有待审批的技能。无论 F 还是 G，退出进程都不会把这次实验保存到磁盘。原章架构图里，加载器会记录运行状态，也可以从中恢复。这里保留的是当前进程里的对象。需要跨重启接续的系统，还得独立设计待批记录的持久化、恢复和用户确认界面。

F 还有个细节。重新组装的提示能看见新标题，重建内存索引也保留了权限。[Skill 工具的文字说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L758-L771)却仍只列最初三项，因为模块启动时已经把名字拼进了字符串。碰到这种不一致，最好分别检查当前索引、系统提示和工具说明。

<a id="figure"></a>

## 图里的市场真的安装了什么？

[中文原图](/s16/skills-system.svg) · [英文原图](/s16/skills-system-en.svg)

从最下一行往上读。黑框里用户提出需求，绿色框先查有没有可复用的技能，蓝框根据结果加载或直接处理。最上一行把「已经找到」之后的事情放大。左边是带头部和正文的文件，蓝箭头指向加载工具，绿色箭头把操作指南送进助手的上下文。图上的 `instructions inline` 指正文随提示送入，文件里的命令不会因为被读到就自行执行。

中间一行单独说获取新技能。搜索市场、选择安装、保存到用户技能目录、变为可用。图中省略了安装前的风险检查。E 到 H 用本地内存模拟其中的写入判断。没有向市场搜索，没有下载，也没有写入图里的目录。原章把技能、插件和钩子放在同一套扩展机制中讨论，能插入操作说明和能新增执行能力需要分别核实。

原章先画两类可写目录，再补上内置技能。按它给出的优先顺序，从具体到通用读一遍。

1. 项目级 `{workspace}/.workbuddy/skills/` 供团队共享，适合放 API 设计、测试约定或本项目的部署流程。
2. 用户级 `~/.workbuddy/skills/` 跨项目使用，可以放个人的提交、审查和部署清单。
3. 内置级随应用分发。原章在解包资源 `resources/builtin-skills/` 下举了十项内置技能，列出的例子包括 `skill-creator`、`expert-manager`、`cloudstudio-deploy` 和 `westock-data`，由应用维护。

按这个架构，启动时只扫描文件头，项目同名约定优先。原章的 JavaScript 示例先排列项目和用户条目，再筛出所有命中项。回到 A 就能看出差别，Python 小程序只返回第一个。它也没有扫描上述目录。

一个技能文件夹还可以带 `scripts/index.js`、`references/api-spec.md` 和 `assets/template.html`。脚本、规格说明和模板各管一件事。加载指南不会把它们全部塞进提示，也不赋予脚本运行权限。要让别人能复用，最好写清适用条件、输入、输出和每份材料什么时候需要。

<a id="deferred"></a>

## 技能正文省下来了，工具说明还占多少？

读完「怎样核对标题」，助手还需要知道「怎样请求读取」。要交代工具名、描述和每个参数的格式，后者一般用 JSON Schema 表达。原章假设有 80 个工具，每个定义约 500 个 token，光把定义全带上就要约 40,000 个 token。

把刚才的办法借来。注册时看 `deferLoading` 标志，普通工具留下完整定义，有标志的用 `indexDeferredTool()` 只登记名字和简述。先让 `ToolSearch` 按关键词找到候选。决定使用哪个之后，再把工具名和参数交给 `DeferExecuteTool`，取完整描述与输入格式，校验后执行。原章提到 MiniSearch 搜索和 `getToolDescriptionFromProduct()`，列出的 17 处搜索引用、12 处延迟执行引用是架构对照的统计，不能据此推断每轮调用次数。

原章把图像生成 `ImageGen`、云服务连接 `connect_cloud_service`、计划模式的进入与退出、后台任务停止、MCP 资源列举与读取、市场搜索安装列为例子。还有含二十多个子工具的设计连接器 `mcp__ardot` 和支付连接器 `mcp__weixinpay`。对应的名字还有 `EnterPlanMode`、`ExitPlanMode`、`TaskStop`、`ListMcpResources`、`ReadMcpResource` 和 `workbuddy_marketplace_skill`。它们说明为何值得分批取定义。实际 [Python 工具表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L757-L811)只有技能加载、技能创建、命令和读取四项，调用模型时一起传入。这里没有跑市场或延迟工具服务。

<a id="lab"></a>

## 不接模型，怎样自己看一次待审批？

在上游固定版本的干净副本中，准备好教学依赖和 PyYAML。英文原章给出终端启动方式 `MODEL_ID=offline python3 s16_skills_system/code.py`。这里的 `offline` 是为满足模块启动时的模型名检查而填的值。它不会把普通聊天请求自动变成离线请求。只使用下面的内置命令就能看演示，无需 API Key。

1. 输入 `/skill-gate-demo`。它用同一个创建函数提议 `gate-demo-fetch`。因为正文包含请求网络的示例，先进入待批，此时「拉取接口」查不到。演示替用户完成一次批准，接下来才能匹配。
2. 继续看它输出的两个对照。`gate-demo-notes` 直接创建。`gate-demo-wipe` 被拒绝，待批查询结果为假。演示只检查示例文字，没有执行这些操作。
3. 输入 `skills`，检查刚才的三个名字还在不在。[演示的收尾代码](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/code.py#L901-L934)恢复了索引、各项加载状态、已载列表、待批队列和种子字典。本次再查目录只剩原来三项。
4. `audit` 可以单看三个风险级别。`stats` 显示条目数、已加载数、正文字符数和索引粗估。想手动比较就用 `load git-commit`，`create` 用默认值尝试创建测试技能。输入 `q` 或 `exit` 退出。普通自然语言会走模型调用，和这里的演示分开。

本章的离线观察使用隔离临时目录，模拟了接口响应。上游的权限、创建、审批与对照测试中选取了 62 项本章用例。终端演示另外在同一进程复现。原章列出的 `python -m pytest -q tests/test_skill_permissions.py` 还包括下一章的连接器用例。

<a id="practice"></a>

## 给小林的三次改动，你会同意哪一次？

**先自己判断。** 小林想把触发词换成「提交」，给技能加一个列目录的工具，再让提交技能自动带上审查清单。逐项想一想，哪些会改变 A 的命中，哪些会改变读取次数？

第一步，补充 `submit`、「提交」和其他同义表达，试试「暂时不要提交」这样的句子。关键词便宜，也容易重放，却可能误会否定。语义匹配要付出额外成本，还要验证错选和漏选。只补同义词依然没有解决 A 的目录顺序问题。

第二步，设计 `list_skills`，只返回当前标题和摘要。像 F 那样刚增加条目、旧工具说明还没更新时，它会很有用。列出来本身不会增加已加载数。

第三步，试着给提交技能加 `depends_on`，让它依赖审查技能。像 npm 依赖一样得考虑去重、顺序和环。再看 C，连带加载的指南还可能改变哪些操作能通过技能检查。不能只比提示多了多少字，还要检查每次请求究竟应该归谁。

最后问一句。P2 就能放心让它操作真实项目吗？[原章引用的技能评测](https://arxiv.org/pdf/2606.11435)以 SKILL-INJECT 为例，把隐蔽风险分为悄悄改写原规则、借正常步骤转移数据、运行时再从远处取得指令。字符串检查都可能漏掉。可以结合[技能评估与演进](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/docs/skill-evolution-and-evaluation.md)和[安全边界](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/docs/security-boundaries.md)，先限制声明、在隔离环境试跑，再检查外部通信。原章也给出了[编写技能的参考](https://github.com/datawhalechina/hello-agents/blob/main/Extra-Chapter/Extra08-%E5%A6%82%E4%BD%95%E5%86%99%E5%87%BA%E5%A5%BD%E7%9A%84Skill.md)。

<a id="next"></a>

## 如果指南在远端呢？

小林已经可以按需取出一份本地操作说明。现在 `docs/guide.md` 改由团队文档服务保管。助手知道怎样检查标题，却还不知道远端有哪些读取工具。面对一整组工具、规则和上下文，原章也提到可以进一步组织成专家包。眼前更具体的问题是怎样把工具接进来。

假设小林已经信任这台服务，`docs-check` 又声明了本地的 `read_file`。这就够了吗？[下一章 s17](/zh/s17/)沿着 MCP 连接器，从信任服务、按技能筛选可见工具，一直看到发出调用前的再次核查。

[本章完整源码](/s16/code.py) · [中文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/README.md) · [英文原章](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s16_skills_system/README.en.md) · [独立教学项目说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/NOTICE.md) · [许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)