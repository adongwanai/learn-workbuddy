import { readFile, writeFile, mkdir } from 'node:fs/promises';
const notices = ['Learn WorkBuddy Tutorial · 教学项目，与商业产品无隶属关系。',
  await readFile("LICENSE", "utf8"),
  'Lucide · lucide-react 0.564.0 · RotateCcw, SkipBack, SkipForward, Play, Pause',
  'https://www.npmjs.com/package/lucide-react/v/0.564.0',
  await readFile("licenses/lucide.txt", "utf8"),
  'Learn WorkBuddy · 8f74e678eacc654a9beb69c224ceaa120560680b',
  'https://github.com/adongwanai/learn-workbuddy',
  await readFile('../LICENSE', 'utf8')];

for (const pkg of ['astro', '@astrojs/markdown-satteri', '@astrojs/react', '@astrojs/react-renderer', 'react', 'react-dom', 'scheduler', 'shiki', '@shikijs/themes', 'rolldown']) {
  const root = 'node_modules/' + pkg;
  const {version} = JSON.parse(await readFile(root + '/package.json', 'utf8'));
  notices.push(pkg + ' ' + version, await readFile(root + '/LICENSE', 'utf8'));
  if (pkg === 'rolldown') notices.push(await readFile(root + '/THIRD-PARTY-LICENSE', 'utf8'));
}
await mkdir('.tmp/public', {recursive: true});
await writeFile('.tmp/public/notices.txt', notices.join('\n\n'));
