<h1 align="center">Learn WorkBuddy</h1>

<p align="center">
  <strong>从读一份文件开始，看懂桌面 Agent 怎样调用工具、记住对话、恢复任务。</strong><br>
  24 章中文教程　·　逐步播放，随时对照 Python 源码　·　免费，无需 API Key
</p>

<p align="center">
  <a href="https://learn-workbuddy.vercel.app/zh/"><strong>打开交互教学站 ↗</strong></a>　·　<a href="https://learn-workbuddy.vercel.app/zh/timeline/">学习路径</a>　·　<a href="https://learn-workbuddy.vercel.app/zh/layers/">架构层</a>　·　<a href="./README.en.md">English</a>
</p>

<p align="center">
  <a href="https://learn-workbuddy.vercel.app/zh/s01/#diagram"><img src="./docs/agent-loop.webp" width="864" alt="第 1 章实录。同样的读文件请求，允许两轮时模型能说出项目名，只给一轮时程序停在工具结果写回之后。最后打开对应的 Python 源码。"></a><br>
  <sub>第 1 章 · Agent 循环　｜　<a href="https://learn-workbuddy.vercel.app/zh/s01/#diagram">亲手试一遍</a>　·　<a href="https://learn-workbuddy.vercel.app/zh/s01/#source/s01/C/6/0/271">查看停止条件</a></sub>
</p>

## 读懂一次请求

这是[《从 0 手搓桌面 AI 助手》](../README.md)的交互版。在第 1 章，你让助手读一下 `README.md`，告诉你项目叫什么。文件已经读完，为什么屏幕上还只有一句「我先查一下」？

把[推演案例](https://learn-workbuddy.vercel.app/zh/s01/#diagram)从「读一份说明」换成「只给一轮」。两次推演中，程序都把文件内容写进了对话记录。**只有再问模型一次，它才有机会读到结果，答出「星桥」。**

每章都可以这样学。播放推演，停在你没看懂的一步，点「源码」看程序做了哪个判断。点「返回原位」，换个条件再试。想知道下一章增加了什么？[对比前两章](https://learn-workbuddy.vercel.app/zh/compare/?A=s01&B=s02)，看看程序怎样从调用一个工具，变成管理五个工具。

## 七个模块，从一次调用到完整的桌面助手

会读 Python 的列表、字典和循环，就可以[从头学起](https://learn-workbuddy.vercel.app/zh/timeline/)。也可以直接点开你在做项目时遇到的问题。

| 章节 | 模块 | 选一个问题，打开推演 |
| --- | --- | --- |
| 01–04 | Agent 核心循环 | [并发读两份文件，先读完的那份会排在前面吗？](https://learn-workbuddy.vercel.app/zh/s02/#diagram) |
| 05–09 | 桌面运行时 | [重新打开会话，消息还在，原来的监听器也还在吗？](https://learn-workbuddy.vercel.app/zh/s07/#diagram) |
| 10–12 | 记忆系统 | [换个项目，助手还会套用上个项目的规则吗？](https://learn-workbuddy.vercel.app/zh/s10/#diagram) |
| 13–15 | 上下文管理 | [对话太长，生成摘要又失败了，去哪里找原始消息？](https://learn-workbuddy.vercel.app/zh/s14/#diagram) |
| 16–18 | 能力扩展 | [MCP 服务已经连上，为什么助手还不能调用工具？](https://learn-workbuddy.vercel.app/zh/s17/#diagram) |
| 19–20 | 可视化与交付 | [工具已经返回数据，为什么还看不到图表？](https://learn-workbuddy.vercel.app/zh/s19/#diagram) |
| 21–24 | 持久化与自动化 | [上次写入有没有成功还不清楚，能直接重试吗？](https://learn-workbuddy.vercel.app/zh/s24/#diagram) |

<details>
<summary><strong>哪些步骤可以用 Python 核对？进度存在哪里？</strong></summary>

24 章都可以逐步播放固定案例、查源码和做练习。第 1、2、3、7、14、24 章还可以点击核对，在浏览器的隔离环境中运行指定的 Python 样例。首次加载约 12 MB，目前限 macOS 上的 Chrome 159。第 1 章用模拟工具读示例文件，不会执行你电脑上的命令。

进度、草稿和核对结果默认保存在当前浏览器，换域名后不会自动同步。共用设备时，可在右下角「本机记录」中关闭保存或清除记录。

</details>

## 本地开发

<details>
<summary>查看安装命令、构建步骤与代码架构</summary>

> 建议先在干净的检出目录里跑[教材测试](../CONTRIBUTING.md)。安装依赖后，教材测试还会扫描 `node_modules/`，建议另用一份检出目录开发网站。

保留完整仓库目录。使用 Node.js 24.24.x、npm 和 Python 3.14。从仓库根目录运行下列命令。

```sh
cd website
npm ci
npm run dev
```

在终端显示的地址后打开 `/zh/`。修改组件可即时预览。修改教材、案例或运行脚本后重启开发服务，重新生成源码索引和文件摘要。

```sh
npm run check
npm run build
npm test
npm run preview
```

预览默认为 [127.0.0.1:4321/zh/](http://127.0.0.1:4321/zh/)。构建产物在 `dist/`。网站核对仅在本机回环地址和上述体验站启用。部署静态文件时请将 `.py` 作为纯文本提供，勿在服务端执行。

## 代码架构图

```mermaid
flowchart LR
  A["上游 24 章源码与图"] --> C["校验与索引"]
  B["正文和事件"] --> C
  C --> D["Astro 静态网页"]
  D --> E["React 推演与源码"]
  E -->|点击核对| F["隔离的 Python 示例"]
```

</details>

想改一段讲解或一张图？从[贡献指南](./CONTRIBUTING.md)开始。正文和图解基于[固定版教材](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b)，与商业产品无隶属关系。网站代码采用 [MIT](./LICENSE)，另见[原教材许可](../LICENSE)、[图标许可](./licenses/lucide.txt)和[运行包声明](./licenses/runtime.txt)。
