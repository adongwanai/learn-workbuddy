<h1 align="center">Learn WorkBuddy · Interactive Companion</h1>

<p align="center">
  <a href="./README.md">中文</a> · <strong>English</strong> · <a href="../README.en.md">English textbook</a>
</p>

<p align="center">
  <a href="https://learn-workbuddy.vercel.app/zh/"><strong>Open the course ↗</strong></a>　·　<a href="https://learn-workbuddy.vercel.app/zh/timeline/">Learning path</a>　·　<a href="https://learn-workbuddy.vercel.app/zh/compare/?A=s01&amp;B=s02">Compare chapters</a>
</p>

### A starts first. B finishes first. Which result does the model see first?

At step 7, B has already read “Chapter One” while A is still waiting. Click the image, choose **双读 · B 先完成** (two reads, B finishes first), and follow the last three steps. Watch when the result list fills in and which item comes first.

<p align="center">
  <a href="https://learn-workbuddy.vercel.app/zh/s02/#simulate"><img src="./docs/dispatch.webp" width="768" alt="Step 7 of tool dispatch. B has returned, A is still reading, and the batch result is pending."></a><br>
  <sub>s02　Tool dispatch　·　<a href="https://learn-workbuddy.vercel.app/zh/s02/source/#L226">Jump to the handler call</a></sub>
</p>

| Change one condition | What to watch |
| --- | --- |
| [s02 · Missing path](https://learn-workbuddy.vercel.app/zh/s02/#simulate) | Compare a read and a write with the same missing argument. Why does the dispatch strategy change? |
| [s14 · Context compression](https://learn-workbuddy.vercel.app/zh/s14/#diagram) | Follow the working copy through four layers. Check what happens to the original messages. |
| [s24 · Retrying a task](https://learn-workbuddy.vercel.app/zh/s24/#diagram) | Compare replaying evidence with granting approval again. Count the calls to the simulated write handler. |

The website is in Chinese. All 24 chapters include free walkthroughs and source views with no API key. Playback uses teaching examples. In s01, s02, s03, s07, s14 and s24, an explicit check runs a fixed Python example in the browser. This downloads about 12 MB on first use and requires Chrome 159 on macOS. Reading and playback remain available elsewhere. Progress and drafts stay in the browser and do not follow you across domains.

## Develop locally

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

See [Contributing](./CONTRIBUTING.md) to edit a lesson or diagram. This independent teaching project follows a [pinned textbook revision](https://github.com/adongwanai/learn-workbuddy/tree/8f74e678eacc654a9beb69c224ceaa120560680b). See the [site MIT license](./LICENSE), [textbook license](../LICENSE), [icons](./licenses/lucide.txt) and [runtime notices](./licenses/runtime.txt).
