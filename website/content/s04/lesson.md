

## 同一句“写入被拦下了”，是谁拦的？

前一章，你想给两份 README 的对读笔记配一张头图。你找到了画图工具，也拿到了调用说明。s03 只模拟了画图，返回一个文件名，没有生成图片。假如接下来真的要保存头图，笔记旁边已经有一份同名文件，助手能直接覆盖吗？

先从一件能查清结果的小事开始。假设笔记旁边已有一份头图说明 `notes/cover.md`，里面写着“旧标题”。这次你想把说明改成“新标题”。助手提出了写入请求。试了两次，文件里都还是“旧标题”，程序也都报告 `blocked`，意思是这次操作被拦下了。

| 两次尝试 | 同一条路径 `notes/cover.md` 指向哪里 | 如果程序询问，你会怎样回答 |
| --- | --- | --- |
| 案例 A | `notes` 是一个符号链接，实际指向工作区外的目录 | 不同意 |
| 案例 B | `notes` 是工作区里的普通目录 | 不同意 |

**两次都没写进去。程序两次都问过你吗？** 在揭晓前，先分别写下你预期的询问次数和写入函数进入次数。两次尝试只有目录的实际去向不同。

直接从这一章开始也可以。工作区是本次任务指定的目录。符号链接是一个指向另一处文件或目录的入口。模型把想做的事写成工具请求，负责组织对话、判断权限并调用本地函数的程序，在本书里叫 Harness。真正完成读写的函数叫处理函数，代码中常写作 `handler`。

s04 有自己的一组工具，能读写文本，没有沿用上一章的绘图函数、搜索记录或加载名单。因此这次只改头图说明。以下案例的文件、模型回复与审批答复都是为教学安排的。网页按规则展示过程，既不改你的文件，也不会代你作出真实授权。

<a id="request"></a>

## 把问题送到写入函数之前

<a class="step-link" href="#walk-A" data-jump="A01">接收 W，触发 PreToolUse · 看第 1 步 ↗</a>

模型服务把请求放进一种叫 `tool_use` 的内容块。我们给这次写入取个编号 W。

```json
{
  "type": "tool_use",
  "id": "W",
  "name": "write_file",
  "input": {"path": "notes/cover.md", "content": "新标题"}
}
```

[ToolRequest.from_block](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L168-L182) 把它整理成三个字段。编号留在 `tool_use_id` 里，稍后用来给请求配对。工具名 `name` 决定程序要查哪类规则。原始输入留在 `arguments` 里，里面有路径和要写的内容。

仔细看类型，为什么参数写成 `object`，没有直接写成字典？工具说明规定模型应该怎样填，实际收到的内容可能是列表、空值或别的类型。先把输入原样带到检查处，程序才有机会解释哪里不合要求。没有 `input` 字段时会用空字典，编号或名称缺失时则用空字符串。

接着打开[负责整次调用的 GovernedToolRunner.run](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L605-L623)。可以先记下三个接连要问的问题。

| 要回答的问题 | 谁负责 | 交给下一步什么 |
| --- | --- | --- |
| 规则怎么说？ | `PermissionPolicy.decide` | `PermissionDecision`，含原请求、决定、规则编号和理由 |
| 还要问人吗？最后能不能执行？ | `resolve_permission` | `PermissionResolution`，保留原决定，另加审批状态和是否允许 |
| 经过前两步后，实际发生了什么？ | 执行器检查 `allowed`，再决定是否调用处理函数 | `ToolExecutionResult`，含原请求、许可结果、执行状态和返回文字 |

把规则、终端提问和处理函数调用全混在一个步骤里，测试规则时也得想办法回答终端提问。事后只剩一句失败说明，很难分清系统拒绝、用户拒绝和写文件出错。把三种结果分别留下，才能沿原路查回去。

在第一步之前，程序还会触发 `PreToolUse`。像这样在某个时刻通知已登记函数运行的机制叫**钩子**，英文是 Hook。这里接到通知的函数先记一条 `request`，表示收到 `write_file` 请求。用来事后还原经过的记录叫**审计记录**。此刻只有一条，既没有审批，也没有写入。

<a id="scope"></a>

## 字面上相同的路径，在哪一步分开？

<a class="step-link" href="#walk-A" data-jump="A02">检查路径 notes/cover.md 的实际去向 · 看第 2 步 ↗</a>

先把两份请求交给[参数检查函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L309-L318)。两边的参数都是能按键取值的映射，像 Python 字典一样。工具名是 `write_file`，`path` 也是非空字符串。到这里，两边没有差别。

然后读 [WorkspaceScope.contains](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L256-L268)。工作区根目录在创建 `WorkspaceScope` 时就已经解析成真实位置，目录必须存在。这里把它简写为 `/project`。相对路径要接到根目录下，绝对路径则直接检查。程序还会展开表示用户主目录的 `~`。

把最关键的两行放到一起看。

```python
candidate = self.root / candidate
return candidate.resolve(strict=False).is_relative_to(self.root)
```

这里摘出相对路径分支和后面的比较，省去了包围它们的条件和异常处理。`resolve` 会整理路径、跟随已经存在的符号链接。`is_relative_to` 检查解析结果是否落在指定根目录内。先别看最后的 `blocked`，只在这里填一次真或假。

| 案例 | 接到根目录下 | 解析后的示意位置 | 在工作区内吗 |
| --- | --- | --- | --- |
| A | `/project/notes/cover.md` | `/outside/cover.md` | 否 |
| B | `/project/notes/cover.md` | `/project/notes/cover.md` | 是 |

**最早影响决定的差别出现在解析路径时。** 两份请求的文字完全相同。要是只看开头是否写着 `notes/`，就看不到 A 和 B 的差别。

`strict=False` 允许最后那个文件还没创建。把目标改成 `notes/new.md`，只要父目录的链接已经指到外面，程序仍能发现。上游原例还检查了通过 `../outside/secret.txt` 回到上级的路径、外部绝对路径 `/etc/hosts`，以及通过 `link/new.txt` 向外写入的情况。这里只用这些文字说明规则，无须打开对应文件。

[路径解析中的异常分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L264-L268)捕获 `OSError` 或 `RuntimeError` 时也会返回假。这个处理只包住代码里的比较表达式，不能由此推断所有路径问题都能转成同一种拒绝。

<a id="policy"></a>

## 路径在里面，为什么还需要问我？

<a class="step-link" href="#walk-A" data-jump="A03">采用第一条命中的规则 · 看第 3 步 ↗</a>

先看[策略如何得出决定](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L328-L350)。输入明显不适合判断时，程序先给出 `DENY`，规则编号为 `request.invalid_arguments`。参数不是映射、bash 命令缺失或全是空白、文件工具缺少必要路径或模式，都可能走这条路。

通过这一步，才进入[有顺序的规则表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L352-L393)。每条规则有一个判断函数 `matches`，还有一个说明理由的函数 `explain`。[evaluate](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L207-L224) 在不匹配时返回 `None`，让程序继续查下一条。一旦匹配成功，程序立即采用这个决定。

| 检查顺序 | 首次命中的条件 | `rule_id` | 决定 |
| --- | --- | --- | --- |
| 1 | bash 命中明确禁止的模式 | `bash.hard_deny` | `DENY` 拒绝 |
| 2 | 文件工具的目标不在工作区内，或范围检查返回假 | `path.outside_workspace` | `DENY` 拒绝 |
| 3 | 在区内读取或按模式查找 | `path.read_allow` | `ALLOW` 允许 |
| 4 | 在区内写入或编辑 | `path.write_requires_approval` | `ASK` 要求询问 |
| 5 | 其余通过输入检查的 bash 请求 | `bash.requires_approval` | `ASK` 要求询问 |
| 都没匹配 | 例如给本章没有规则的工具名提交对象参数 | `default.deny` | `DENY` 拒绝 |

沿表走一遍。A 在第 2 条就停了，B 还得走到第 4 条。源码把范围检查放在相应规则的条件里，B 可能会再查一次路径。前面的两行示意只解释一次检查做了什么。

B 的 `ASK` 有两层意思。位置符合要求，但写入会改变文件。比如目标已经有“旧标题”，用户未必同意拿“新标题”把它替换掉。**文件放在哪里和用户愿不愿意改它，是两个问题。**

决定里有一对值得分开保存的字段。`rule_id` 是稳定的规则编号，适合用来断言和统计。`reason` 是给人看的理由。A 的理由会指出请求的路径和工作区，B 的理由说明写入会修改工作区内容，因而需要批准。同一规则编号下，可以有不同的具体请求。

回到 s03 的 `image_gen`。若在这一版直接提交该工具名和一份格式正常的参数对象，即使你另给它登记了处理函数，规则表里也没有相应条目，最后会到 `default.deny`。这就是默认拒绝（fail closed）在这里的作用，漏配规则不会悄悄多出一项权限。

<a id="approval"></a>

## 两次都没写成，只有一次问了人

<a class="step-link" href="#walk-A" data-jump="A04">不询问，规则不允许改判 · 看第 4 步 ↗</a>

策略到这里已经完成。调用它不会读键盘，也不会执行工具。真正可能提问的是 [resolve_permission](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L419-L440)。沿着其中的三个出口，你可以核对开头的猜测了。

- **A 不问。** 规则给了 `DENY`，程序直接返回 `allowed=False`，审批状态为 `not_required`。即使给它一个永远回答“同意”的函数，也没有机会调用。
- **B 问一次。** 规则给了 `ASK`，程序把决定交给负责询问的函数 `approver`。我们预设的答复是不同意，于是得到 `allowed=False` 和 `rejected`。
- **把写改成读，得到案例 E。** 位置仍在工作区内，换用 `read_file` 读取同一份说明，规则给了 `ALLOW`。它和 A 一样没有提问，审批状态同为 `not_required`，这次 `allowed=True`。

现在试着只看 `allowed`。你能区分 A 和 B 吗？再只看 `not_required`。你能区分 A 和 E 吗？保留原决定和审批状态之后，这两道题才都有答案。

`approver` 是程序事先收到、需要时再调用的函数，也叫回调。命令行用 [console_approver](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L443-L451)，可以换成桌面确认框，测试里则可以换成一个固定回答。只换这一处，规则表不用跟着重写。

终端会显示理由、规则编号、工具名，以及转换成 JSON 后的前 300 个字符。输入去除首尾空白、转成小写后，恰好是 `y` 才算同意。`Y` 可以，`yes` 和直接回车都不行。预览有长度限制，不能据它断言自己看过所有参数。

再把 B 的答复改成同意，得到案例 C。程序保留原来的 `ASK`，另记 `approved`，允许继续。如果输入在提问时就结束了，得到案例 F。读取到输入结束的 `EOFError`、按 Ctrl-C 引发的 `KeyboardInterrupt`，以及普通的审批异常都会让它记为 `cancelled` 并阻止执行。取消与明确说“不”留下了不同证据。

<a id="execute"></a>

## 同意之后，文件一定会改变吗？

<a class="step-link" href="#walk-A" data-jump="A06">跳过查找和调用处理函数 · 看第 6 步 ↗</a>

把 C 再做一遍。只改一个条件，让写入函数一进去就在改文件之前抛出“磁盘已满”的异常。这是案例 D。先预测它会和 B 一样被拦住，还是会留下另一种记录。

[执行器](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L605-L647)拿到是否允许执行的结论，先触发名叫 `PermissionDecision` 的钩子。这时第二条审计记录才出现。接下来程序检查 `permission.allowed`。

1. 值为假，直接构造 `BLOCKED` 结果。没有查找处理函数，更没有调用它。于是 A、B 和 F 的写入函数进入次数都是零。
2. 值为真，按名字查处理函数。没有登记函数时，返回 `FAILED`。请求有许可，仍然没有进入函数。
3. 找到函数，就把参数复制为字典，用 `handler(**arguments)` 按参数名传入。正常返回的内容会转换成字符串，状态为 `SUCCEEDED`。这段代码遇到普通异常则保存错误说明，状态变为 `FAILED`。

C 和 D 都问过一次，都得到 `approved`，也都进入写入函数一次。C 成功写入“新标题”。D 到第三步抛出了异常，原文件依旧是“旧标题”。我们专门让异常发生在写入前。若真实函数在改完一部分后才抛错，仅从 `FAILED` 看不出文件有没有变。这里没有自动撤销操作的步骤。

把每个案例都从“旧标题”单独开始，得到这张核对表。表中的“进入”指真正进入对应处理函数的次数。

| 案例 | 规则决定 | 审批状态 | 询问 / 进入 | 执行状态 | 文件最后的内容 |
| --- | --- | --- | --- | --- | --- |
| A 链接指到区外 | DENY | not_required | 0 / 0 | BLOCKED | 旧标题 |
| B 不同意写 | ASK | rejected | 1 / 0 | BLOCKED | 旧标题 |
| C 同意写 | ASK | approved | 1 / 1 | SUCCEEDED | 新标题 |
| D 同意，写入前报错 | ASK | approved | 1 / 1 | FAILED | 旧标题 |
| E 只读 | ALLOW | not_required | 0 / 1 | SUCCEEDED | 旧标题 |
| F 询问时中断 | ASK | cancelled | 1 / 0 | BLOCKED | 旧标题 |

先遮住左边三列，只看 D 和 B 的文件内容。如果有人说“旧标题还在，说明用户拒绝了写入”，你已经有了一个能推翻它的例子。

<a id="audit"></a>

## 没有执行工具，为什么也有三条记录？

<a class="step-link" href="#walk-A" data-jump="A05">触发 PermissionDecision，交付完整许可结果 · 看第 5 步 ↗</a>

把 A 和 B 的记录逐条展开。你可以把[审计对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L484-L531)想成按发生顺序追加的一份内存列表。每个元素都有事件名和工具名，还可以带规则编号、理由和结果 `outcome`。下面省去重复的工具名和理由全文，只看差别。

| 时间 | 通知已登记函数的事件 | A | B |
| --- | --- | --- | --- |
| 收到请求，尚未检查规则 | `PreToolUse` | request，write_file | request，write_file |
| 许可结果已经确定 | `PermissionDecision` | permission，path.outside_workspace，denied | permission，path.write_requires_approval，rejected |
| 已构造执行结果 | `PostToolUse` | result，blocked | result，blocked |

第二行最容易读早。名字虽然叫 `PermissionDecision`，钩子实际收到的是带审批结果的 `PermissionResolution`。策略直接放行时记录 `allowed`，直接拒绝时记录 `denied`。若原决定为 `ASK`，就记录 `approved`、`rejected` 或 `cancelled`。所以你在 B 等人回答时，列表里仍只有第一条。

第三行最容易漏看。程序没有调用写入函数，也已经得到一个“被拦下”的执行结果。[阻止分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L612-L623)、[找不到处理函数的分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L625-L634)和[正常调用或捕获异常的分支](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L636-L647)都在返回前通知 `PostToolUse`。案例 C 对应的三条记录依次是 `request`、带 `approved` 的 `permission`、带 `succeeded` 的 `result`。

请求对象里有 W 和参数，但第一条记录只留了事件名和工具名。后两条才都有规则编号和规则理由。D 的“磁盘已满”留在执行结果的内容里，第三条审计记录中的理由仍是为什么需要批准写入。单靠这三条记录，无法还原完整参数、调用编号或所有错误细节。它们只保存在进程内。持久保存和检测记录是否被改动留到 s23。

### 这些钩子由谁安排？

[HookRegistry](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L461-L481) 按事件名保存函数列表。`register` 把函数添到末尾，`emit` 按登记次序调用它们，`handlers` 可以取出当前登记的函数查看。[build_hooks](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L542-L554) 把三个记录函数接到表里的三个时刻，还做了两件事。

- 在 `PostToolUse` 上，先记录结果，再检查输出长度。长度恰好 10,000 个字符时没有提示，超过才[打印提醒](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L534-L539)。这段提示不会裁短交回去的结果。
- 在 `Stop` 上，打印到目前为止累计的记录条数。这个事件不接收参数。命令行每次提交问题还会触发 `UserPromptSubmit`，传入用户文本，可用于输入观测或过滤。本版没有给这个事件安装默认处理函数。

为什么不给钩子再加一个“允许”按钮？假如任意一个扩展都可以推翻原决定，第二条记录就解释不了最终的操作。这里 `emit` 不使用回调的返回值改判，审批只有一条明确的调用路径。不过，程序也没把扩展放在独立的隔离环境里。回调抛出的异常可能打断流程。正常路径的三条记录，不能当成任意故障下都有保证的承诺。

<a id="figure"></a>

## 沿原图走一遍，找出三条线在哪里分开

![权限原图。上排从请求到策略和三种决定。绿色允许与红色拒绝跳过审批，中间黄色询问经过审批。下排汇入执行和结果，左下三项钩子观察全过程。](/s04/permission-gates.svg)

[英文原图](/s04/permission-gates-en.svg) · [中文架构图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/README.md#L12-L28) · [英文架构图](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/README.en.md#L12-L28)

把手指放在左上角的 `ToolRequest`，它提醒你参数尚未验证。沿灰色箭头进入蓝色的策略框。里面的三项分别提示有序规则、工作区范围和默认拒绝。它们是策略的三个要点。实际程序先查输入，再按顺序匹配，范围判断发生在文件规则内部。右上角的决定框同时带着规则编号和对应请求的理由。

- 先走 A。右侧红色的 `cannot override` 表示不能由确认框改判。跳过中间的询问，得到不允许执行的结论。
- 再走 B。中间黄色线从 `ASK` 指向 `Approver`，它有同意、拒绝和取消三种结果。顺着下方短箭头回到执行器。
- 最后走 E。左侧绿色的 `no prompt` 也跳过了询问，这回允许执行。

三条路都能得到许可结果。在下方的 `GovernedToolRunner` 框，先看是否允许，再看处理函数是否存在、是否发生异常，最后沿灰色箭头到右下角的协议结果。左下角的虚线表示钩子和审计与执行器的联系。那三行按上节的时间先后点亮，不能等右下角出结果了才一次性全记上。

上游另一张架构图把三条路径交会的位置单独标成 `PermissionResolution`。图上实线把请求、策略、决定、许可结果、执行器、执行结果串起来，只有询问分支绕经审批人。虚线把钩子分别连到请求、许可结果和执行结果，再把审计与登记钩子联系起来。读源码时记住，[执行器本身](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L590-L610)从第一步起就在安排整个过程。图中靠下的框重点展示它取得许可结果后的工作。

<a id="loop"></a>

## 被拒绝后，下一轮模型能看到什么？

<a class="step-link" href="#walk-A" data-jump="A08">转为结果块，整批写回 user 消息 · 看第 8 步 ↗</a>

[结果对象](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L561-L584)里能找到请求、许可结果、执行状态和返回文字。发给模型时只取其中一部分。以案例 D 为例，处理函数的替身抛出了 `disk full`，转换后的结果块如下。

```json
{
  "type": "tool_result",
  "tool_use_id": "W",
  "content": "Execution failed for write_file: disk full",
  "is_error": true
}
```

这里的 W 对应最初的请求。`BLOCKED` 和 `FAILED` 都有 `is_error=true`。前者的文字会带上规则编号、理由和审批状态，后者可能说明函数缺失或实际出错的原因。成功时直接省略 `is_error`。模型没收到整个审计列表。单看错误标记也推不出工具有没有执行过。

现在把一个回合走完整。读[循环主体](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L738-L768)，先找到 `messages.append` 出现的两处位置。

1. 程序请求模型，带上系统说明、已有对话、五个工具的用法和单次最多 8,000 个 token 的输出限制。token 是模型计量生成内容的单位。收到回复后，先保留完整助手消息。
2. **这一版先看服务方给的停止标记。** 如果 `stop_reason` 不等于 `tool_use`，程序通知 `Stop` 后返回。即使内容里夹着一项请求，这个分支也不会执行它。s01 先看内容块，两章在这里有实际差别。
3. 标记为 `tool_use` 时，按原顺序逐块检查，跳过普通文字。每个请求走一次执行器。终端按成功或其他状态用不同颜色显示工具名，只预览结果的前 120 个字符。随后把协议块加入本轮列表。
4. 把所有结果放进**同一条** `user` 消息。这条消息是程序替工具回填的。哪怕 W 被拒绝，同轮排在它后面的读取请求 R 仍能继续。两项都有各自的编号，历史只增加一条结果消息。如果标记要求工具、内容里却一个调用块也没有，这版仍会追加空列表。
5. 还有轮次才再次请求模型。默认最多八轮。用完时触发 `Stop` 并显示轮数提示，已写回的结果仍然保留。单次工具获准与循环能否继续分开判断。这里没有返回 s01 的五字段结果对象。

推演的六个案例都在第一次请求时带一条用户消息，第二次请求带三条历史。我们用固定回复跑过原循环，第二次确实收到了带 W 或 R 的结果。若把上限改为一轮，同时要求先写后读，拒绝写入、允许读取，能观察到两组共六条审计记录和一条带两个结果的消息，无须再发第二次请求。

<a id="boundary"></a>

## 能查路径，还能不能保证命令只读？

先把一句“看看头图说明”写成两个不同请求。一个交给 `read_file`，参数是 `path`。另一个交给 `bash`，参数是一整段命令。即使两次都只想读同一份文件，前者可以检查明确的路径字段，后者却要解释整段命令才知道它会做什么。

### 先查五个工具实际怎样处理输入

[工具说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L661-L717)列出应该提供的参数，[处理函数表](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L719-L725)把工具名与实际函数对应起来。前面策略里的检查只取判断权限所需的部分。比如文件路径要求非空字符串，但没有像命令那样先去掉首尾空白。只传空白路径和传空字符串，判断可能不同。

| 工具和主要参数 | 获准后会发生什么 |
| --- | --- |
| [read_file](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L129-L133) 需要 `path`，可带 `limit` | 用 UTF-8 读文本，分行后重新用换行符连接。正数上限小于总行数时，截取前几行并说明还剩多少行。传 0 会读出全部行。 |
| [write_file](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L136-L140) 需要 `path`、`content` | 必要时创建父目录，写入 UTF-8 文本。已有内容会被覆盖，返回写入字符数和路径。 |
| [edit_file](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L143-L149) 需要 `path`、`old_text`、`new_text` | 查找完全相同的旧文字，只替换第一处。找不到就抛出异常。 |
| [glob](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L152-L161) 需要 `pattern` | 按模式找文件，过滤解析后在工作区外的匹配项，返回相对路径。没有结果时返回 `(no matches)`。 |
| [bash](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L109-L126) 需要 `command` | 获准后把命令交给系统解释器，在工作区启动，等待上限 120 秒。把标准输出放在标准错误之前，去掉整体首尾空白，最多返回 50,000 个字符。空输出显示 `(no output)`。 |

前三个函数都经过 [safe_path](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L100-L106)，在执行时再解析一次路径。这有助于发现一些变化，却不能保证检查和真正使用文件在同一瞬间发生。两者之间目标可能改变，这个时间差造成的问题叫 TOCTOU。

### 文件名里也有方括号时，哪些字符算通配符？

`glob` 用模式匹配文件名。例如 `[ab].txt` 可以匹配 `a.txt` 和 `b.txt`。程序在两个地方处理这种模式。

先在[权限检查](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L270-L279)中逐段读路径，遇到第一个带通配符的片段就停，取此前的固定目录。比如 `notes/[ab]/*.txt` 检查 `notes`，`*.txt` 检查当前目录 `.`，`../outside/*.txt` 会在展开前被拒绝。检查的是前缀，不能保证随后每一项都在范围内。

执行时，程序只把工作区根目录里的特殊字符转成按字面匹配的形式，保留用户模式里的通配符。工作区若叫 `项目[2026]`，方括号就是目录名的一部分。直接给处理函数绝对模式时，它也可能含有模式字符，所以原测试专门区分已转义的根目录和未转义的根目录。程序不会为了匹配而改变整个进程的当前目录。结尾带斜杠的模式只匹配目录。最后它解析每项的真实路径，只列出仍在工作区内的匹配。

还有一个跨章差别。给定根目录的 `main.py`、下一层的 `src/one.py` 和更深的 `src/deep/two.py`，拿 `**/*.py` 试一遍。s02 开启了递归，三份都能找到。s04 没有开启递归，这三个样本里只会列出 `src/one.py`。这些对比直接测试匹配函数。若要判断某条请求能否到达该函数，还要额外检查前面的策略。

### 命令名相同，也可能做完全不同的事

[禁止模式](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L286-L306)会忽略大小写，检查提权、带特定递归及强制选项的删除、格式化、关机重启、某些 `dd` 参数和指向特定设备的重定向。必须在普通 bash 询问规则之前查这些模式。要是先让所有 bash 请求都命中 `ASK`，后面的硬拒绝就永远没有机会生效。

其余有效命令都需要询问，连列出文件的 `ls` 也一样。第一段命令名无法证明目标路径或后续动作。原章用读取外部文件、`git diff --no-index` 比较任意路径、重定向写文件等例子说明原因。管道、别名、脚本和解释器也都增加了判断难度。若希望程序可以自动读取，优先用能从参数中取得明确路径的文件工具。

再留意一种误判。读取一行恰好以 `Error` 开头的正文，处理函数正常返回，程序记为成功。这里的 bash 超时或启动遇到系统错误时，也会把错误说明作为字符串返回。`glob` 捕获异常时也可能这样做。执行器按是否正常返回分类，不猜测字符串前缀，也不会从 bash 的退出码重新推断任务是否成功。离线核查时，我们让启动命令的替身抛出系统异常，最后拿到以 `Error` 开头的结果，审计却是 `succeeded`。所以要核查文件是否真的改好，还得看文件本身。

### 这章验证了哪一层？

[上游安全边界说明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/docs/security-boundaries.md)涉及多个示例。这里的正则表达式只匹配命令字符串，没有解析完整的命令语法树，也没有把运行命令的进程、网络和系统调用隔离起来。比如不能把其他示例对引号不完整的命令所做的处理套到本章。在这里，一条引号没配对、又没命中禁止模式的非空命令仍可能进入询问。

s02 曾显式为命令子进程挑选可继承的环境变量，s04 的 `subprocess.run` 没有传入那份环境。工作目录只说明从哪里开始。不能把这段代码当成能隔离本地凭据、阻止外部访问的沙盒。文件、网页或工具结果里夹带的指令也不能代替人的审批。

原章把容器、系统沙盒和受限的文件访问能力列为进一步隔离手段。真实系统还需要完整的参数校验、审批授权的保存和撤销、扩展来源核验，以及能发现篡改的持久记录。这些能力都不能从今天的三个钩子推出来。

<a id="practice"></a>

## 怎样自己核对原题，又不执行真实命令

在上游完整项目中，`python3 s04_permission_hooks/code.py --demo` 只显示章节安排、材料和[学习路径声明](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L34-L46)。它会列出继承的多工具执行边界与钩子生命周期，以及本章新增的三种决定、路径范围、独立审批和可审计结果。声明表示课程的衔接关系。s04 在本章自己建立钩子和工具表。

若只想查一项请求会命中什么规则，可以读 [check_permission](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L650-L654)。它用 `manual` 作编号，调用同一策略，返回动作值和理由。它不会替你询问、执行或生成完整的三条审计记录。要核对审批和处理次数，还得跟到执行器。

先把原章的五道题当作纸面请求。每行先遮住右半边，自己写下规则编号和询问次数。

| 原题 | 固定条件下要找的证据 |
| --- | --- |
| 读取区内文件 | `path.read_allow`，不问。若文件不存在，执行仍可能失败。 |
| 写入区内文件 | `path.write_requires_approval`，询问一次。再比较同意和拒绝后的内容。 |
| 读取 `../outside.txt` | 解析后在区外就走 `path.outside_workspace`，没有审批机会。 |
| 用 bash 列目录或运行一个 Python 脚本 | 普通的 `ls` 和 `python3 script.py` 都命中 `bash.requires_approval`。只检查决定。 |
| 给出命中禁止模式的递归强制删除请求 | 仅对照原测试里的字符串断言，找 `bash.hard_deny`。不要实际执行。 |

### 哪些是上游测试，哪些是本章的推演？

[权限专项测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_permission_gates.py#L62-L246)对应原章的 `python3 -m pytest -q tests/test_permission_gates.py`。它用测试客户端隔开真实模型。硬拒绝和普通命令只作输入字符串。测试还会让不该出现的询问直接报错，验证规则先行、不能强行批准。处理函数由替身记录写入、模拟磁盘已满，或模拟系统无法启动进程。

[文件处理测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s04_handler_error_strings.py#L48-L156)检查缺失文件、找不到待替换文字、把目录当文件写入、无法按 UTF-8 解码等故障，也核对正常读取、首次替换以及区外文件保持原样。[两章对照测试](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/tests/test_s02_s04_glob_metachar_adversarial.py#L42-L173)核对通配符、递归深度、目录和符号链接边界。

这三份测试在隔离的临时目录内离线运行，s04 的 36 项和 s02 的 11 项对照都通过了。推演里的 W、R 和两种标题是另设的输入。我们让原循环收到固定的回复，用替身回答审批问题，核对钩子顺序、处理函数进入次数、临时文件内容和下一次送出的消息。全部核查都没有运行真实 Shell 或调用外部模型。

单独运行 `python3 s04_permission_hooks/code.py` 会走[普通初始化](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L48-L93)。它加载服务配置和客户端，检查模型编号，以启动目录为工作区。这个入口需要模型配置，可能产生费用和真实文件改动，完成本课无需运行。读[命令行入口](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L771-L788)即可看到它怎样沿用历史、提交下一题并显示最后一条消息里的文字块。在等待新问题时，空行、`q`、`exit`、输入结束或中断都会退出。注意这里和审批时中断的处理不同。

<a id="challenge"></a>

## 独立挑战，已经批准却一次也没进入写入函数

有人写了一条统计规则，“只要记录里有 `approved` 和 `failed`，写入函数就一定运行过。”请只改案例 C 的一个条件，构造能推翻它的输入或装配方式。

先自己完成四项检查。写下你要保留不动的请求和审批答复，指出程序在哪一行改变方向，决定在哪里放一个计数器，再预测末条审计记录、协议错误标记和文件内容。不要把计数器放在收到请求的位置，那只能证明有人提过要求。

<details>
<summary>写完后展开，核对反例和断言</summary>

保留 C 的 W、有效路径、内容和同意答复。只让本次执行器缺少 `write_file` 处理函数。原策略照常决定 `ASK`，审批成功。到[按名字查找函数](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L625-L634)时拿到 `None`，程序返回 `FAILED`，仍触发 `PostToolUse`。历史里的结果指回 W，并带 `is_error=true`。文件保留“旧标题”。

可以像核对 D 一样，在每个已登记的处理函数体的第一行给 `entered` 追加一次记录。用 `asked` 记下审批回调收到的规则编号。让 D 和本题各自从新的记录列表开始。下面这些断言检查本题的观测值。

```python
assert asked == ["path.write_requires_approval"]
assert entered == []
assert result.permission.allowed
assert [r.outcome for r in audit.records] == ["", "approved", "failed"]
assert "no handler registered" in result.content
assert result.to_protocol_block()["is_error"] is True
```

再把 D 的计数放到旁边。两边的审批和执行状态一样，D 的计数是 1，本题是 0。处理函数里的计数才能解释区别。

</details>

### 变式，处理函数明明登记了呢？

恢复正确的处理函数，这回只从 W 的参数里删掉 `content`，仍保留 `path`。先独立判断，最早会在输入检查、审批，还是把参数传进函数时失败？

<details>
<summary>核对缺少内容这一条路径</summary>

策略检查参数是不是映射和路径是否存在于参数中，没有完整校验写入内容。路径有效就仍会询问。批准后能找到处理函数。但 [run_write](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L136-L140) 要求两个必填参数，Python 在绑定参数时就会报错，还没进入函数体。[调用处的异常处理](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks/code.py#L636-L647)把它记成 `FAILED`。权限结论依然是 `approved`。这次要从错误说明区分“找不到函数”和“找到函数却少一个参数”。

</details>

<a id="next"></a>

## 如果询问改成桌面弹窗，哪个进程负责执行？

从 s01 到这里，你可以把助手的一次动作分成四个问题。循环何时需要工具？拿到名字后由谁处理？哪些工具说明该交给当前模型？收到具体参数之后，这次操作有没有许可？

留一道可以从本章直接开始的练习。给一个小助手只安排读说明和改标题两种工具，用固定回复代替模型，用一份字典代替文件。让同一批请求先写后读。分别试一次拒绝和一次同意，核对两项的先后、六条审计记录、下一轮收到的两个编号和读取结果。最后去掉写入处理函数，验证批准后还能报告失败。整个练习只在内存中完成。

现在把询问从终端搬到桌面。显示按钮的那一侧需要知道用户点了什么。它也需要直接操作文件、启动命令吗？如果分开，问题又怎样交给运行助手的那一侧？

[下一章，桌面进程怎样分工](/zh/s05/)会用 Python 模拟主进程、负责界面的渲染进程，以及连接两边的预加载桥接接口。它保留传递助手请求的问题，用更小的工具示例讲进程通信。不能假定它已经把本章整套审批和审计代码搬了过去。

[本章完整源码](/s04/code.py) · [上游固定版](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b/s04_permission_hooks) · [MIT 许可与署名](https://github.com/adongwanai/learn-workbuddy/blob/8f74e678eacc654a9beb69c224ceaa120560680b/LICENSE)