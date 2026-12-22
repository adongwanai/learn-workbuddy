<h1 align="center">Learn WorkBuddy</h1>

<p align="center">
  <strong>Follow a desktop agent from its first file read to a task it can resume after a restart.</strong><br>
  24 chapters in Chinese · Step through examples alongside Python source · Free, no API key required
</p>

<p align="center">
  <a href="https://learn-workbuddy.vercel.app/zh/"><strong>Open the course ↗</strong></a>　·　<a href="https://learn-workbuddy.vercel.app/zh/timeline/">Learning path</a>　·　<a href="https://learn-workbuddy.vercel.app/zh/layers/">Architecture</a>　·　<a href="./README.md">中文</a>
</p>

<p align="center">
  <a href="https://learn-workbuddy.vercel.app/zh/s01/#diagram"><img src="./docs/agent-loop.webp" width="864" alt="Chapter 1 walkthrough. With two turns the model names the project. With one turn the loop stops after recording the tool result. The final frame shows the Python code that stops the loop."></a><br>
  <sub>Chapter 1 · The agent loop　｜　<a href="https://learn-workbuddy.vercel.app/zh/s01/#diagram">Try it yourself</a>　·　<a href="https://learn-workbuddy.vercel.app/zh/s01/#source/s01/C/6/0/271">See where the loop stops</a></sub>
</p>

## Follow one request

This is the interactive companion to the [Learn WorkBuddy textbook](../README.en.md). You ask the assistant to read `README.md` and tell you the project name. The file has been read. Why does the reply still say “Let me check”?

In [Chapter 1](https://learn-workbuddy.vercel.app/zh/s01/), switch from **A** (read one file) to **C** (allow just one turn). Both runs add the file contents to the conversation. **The model needs another turn to see that result** and tell you the project is called 星桥.

Try this in any chapter. Pause at a decision, click **源码** to see the Python behind it, then use **返回原位** to pick up where you left off. Change the scenario and watch the branches diverge. To see how the agent grows from one tool to five, [compare Chapters 1 and 2](https://learn-workbuddy.vercel.app/zh/compare/?A=s01&B=s02).

## Seven modules, from tool calls to a desktop assistant

If you know Python lists, dictionaries and loops, you can [start at the beginning](https://learn-workbuddy.vercel.app/zh/timeline/). Or jump straight to a question.

| Chapters | Module | Open a walkthrough |
| --- | --- | --- |
| 01–04 | Agent loop | [When two reads run together, does the faster result come first?](https://learn-workbuddy.vercel.app/zh/s02/#diagram) |
| 05–09 | Desktop runtime | [The messages survived a restart. Did the listener survive too?](https://learn-workbuddy.vercel.app/zh/s07/#diagram) |
| 10–12 | Memory | [Can one project's rules leak into another workspace?](https://learn-workbuddy.vercel.app/zh/s10/#diagram) |
| 13–15 | Context | [If summarization fails, where can you find the original messages?](https://learn-workbuddy.vercel.app/zh/s14/#diagram) |
| 16–18 | Extensions | [The MCP server is connected. Why can't the agent call the tool?](https://learn-workbuddy.vercel.app/zh/s17/#diagram) |
| 19–20 | Visualization and delivery | [The tool returned data. What still has to happen before a chart appears?](https://learn-workbuddy.vercel.app/zh/s19/#diagram) |
| 21–24 | Persistence and automation | [Is it safe to retry a write if the first outcome is unknown?](https://learn-workbuddy.vercel.app/zh/s24/#diagram) |

<details>
<summary><strong>What runs in the browser? Where is progress saved?</strong></summary>

All 24 chapters offer step-by-step examples, source code and exercises. Chapters 1, 2, 3, 7, 14 and 24 also let you run selected Python checks in an isolated browser environment on Chrome 159 for macOS. The first check downloads about 12 MB. Chapter 1 simulates a file read without running shell commands on your computer.

Progress, drafts and check results stay in your browser by default and do not sync across domains. On a shared device, use **本机记录** in the lower right to turn off saving or clear your records.

</details>

## Develop locally

<details>
<summary>Show setup, build steps and architecture</summary>

> Run the [upstream tests](../CONTRIBUTING.md) before installing npm packages. They scan the whole tree, including `node_modules/`. Use separate checkouts for the two test suites.

Keep the full repository checkout. Use Node.js 24.24.x, npm and Python 3.14. From the repository root, run

```sh
cd website
npm ci
npm run dev
```

Open `/zh/` on the local server printed in the terminal. Components support live updates. Restart the dev server after changing lessons, fixtures or runtime scripts to refresh the source index and integrity checks.

```sh
npm run check
npm run build
npm test
npm run preview
```

Preview defaults to [127.0.0.1:4321/zh/](http://127.0.0.1:4321/zh/). The static output is in `dist/`. Browser computation is enabled only on loopback and the course domain above. Serve `.py` files as plain text and never execute them on the server.

## Architecture

```mermaid
flowchart LR
  A["24 chapters and diagrams"] --> C["Verify and index"]
  B["Lessons and events"] --> C
  C --> D["Static Astro pages"]
  D --> E["React walkthroughs and source"]
  E -->|Run a check| F["Isolated Python examples"]
```

</details>

See [Contributing](./CONTRIBUTING.md) to edit a lesson or diagram. This independent teaching project follows a [pinned textbook revision](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b). See the [site MIT license](./LICENSE), [textbook license](../LICENSE), [icons](./licenses/lucide.txt) and [runtime notices](./licenses/runtime.txt).
