<h1 align="center">Learn WorkBuddy · 交互式工程教材</h1>

<p align="center">
  <strong>中文</strong> · <a href="./README.en.md">English</a> · <a href="../README.md">回到教材</a>
</p>

<p align="center">
  <a href="https://learn-workbuddy.vercel.app/zh/"><strong>开始学习 ↗</strong></a>　·　<a href="https://learn-workbuddy.vercel.app/zh/timeline/">学习路径</a>　·　<a href="https://learn-workbuddy.vercel.app/zh/compare/?A=s01&amp;B=s02">对比两章</a>
</p>

### A 先发出请求，B 先读完。模型先看到谁的结果？

下图停在第 7 步。B 已经读到「第一章」，A 还在等文件。点图打开模拟器，选「双读 · B 先完成」，再往后走三步。看底部的结果列表，试着解释为什么先读完的文件要等一等。

<p align="center">
  <a href="https://learn-workbuddy.vercel.app/zh/s02/#simulate"><img src="./docs/dispatch.webp" width="768" alt="工具分发第 7 步，B 已返回，A 仍在读取，结果列表等待整批返回"></a><br>
  <sub>s02　工具分发　·　<a href="https://learn-workbuddy.vercel.app/zh/s02/source/#L226">查看处理函数的调用位置</a></sub>
</p>

| 换一个条件试试 | 怎么看 |
| --- | --- |
| [s02 · 缺少路径](https://learn-workbuddy.vercel.app/zh/s02/#simulate) | 分别选「读取 · 缺路径」和「写入 · 缺路径」。两次都少了路径，为什么分发方式会变？ |
| [s14 · 上下文压缩](https://learn-workbuddy.vercel.app/zh/s14/#diagram) | 跟着工作副本走完四层压缩，再看原始消息有没有变化。 |
| [s24 · 重新执行](https://learn-workbuddy.vercel.app/zh/s24/#diagram) | 对照回放证据和再次批准，数一数写入函数被调用了几次。 |

24 章都能免费阅读、逐步推演和查阅源码，无需 API Key。推演展示教学样本。只有点击核对时，s01、s02、s03、s07、s14、s24 才会运行固定的 Python 案例。首次运行约加载 12 MB，限 Mac 版 Chrome 159。其他浏览器仍可阅读和推演。进度与草稿保存在当前浏览器，换网址后不会自动迁移。

## 本地开发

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

想改一段讲解或一张图？从[贡献指南](./CONTRIBUTING.md)开始。正文和图解基于[固定版教材](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b)，与商业产品无隶属关系。网站代码采用 [MIT](./LICENSE)，另见[原教材许可](../LICENSE)、[图标许可](./licenses/lucide.txt)和[运行包声明](./licenses/runtime.txt)。
