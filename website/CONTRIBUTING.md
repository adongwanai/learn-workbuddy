# 参与网站开发 · Contributing

| 目标 / Task | 入口 / Start here |
| --- | --- |
| 修改讲解 / Revise a lesson | `content/sXX/lesson.md` |
| 核对事件和源码行 / Check event references | `content/sXX/events.json` · `src/components/pilot/sXX.ts` |
| 工具分发特例 / Tool dispatch | `src/components/s02/trace.ts` · `scripts/dispatch.py` |
| 修改目录或跨章导航 / Navigation | `src/navigation.ts` · `src/book/` |
| 调整核对案例 / Fixed Python examples | `scripts/prepare.py` · `lab/` |

1. 在干净检出中先执行[根目录检查](../CONTRIBUTING.md)。上游会扫描整个目录，包括安装的 npm 包。建议将网站开发与上游验证分在两个工作树中。
2. 按[本地开发](README.md#本地开发)运行。保持章节锚点和源码引用一致。上游代码若有变化，先逐条复核案例和行号，确认后再更新 `content/upstream.json` 的 SHA-256 完整性值。不要跳过校验。
3. 提交前运行 `npm run check`、`npm run build` 和 `npm test`，在预览页检查播放、暂停、查源码后返回。涉及实算时验证成功与失败分支。附修改前后截图或复现步骤，不提交生成目录或个人记录。

Run the [upstream checks](../CONTRIBUTING.md) in a clean checkout before installing npm packages. The upstream tests scan the whole tree, so use a separate checkout for web development. Follow [local setup](README.en.md#develop-locally), preserve anchors and verify line references before updating integrity values. Run `npm run check`, `npm run build` and `npm test`, test playback and source navigation, and include steps or screenshots. Keep generated output and personal records out of commits.
