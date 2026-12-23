import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';

const read = path => readFileSync(path);
const chapters = JSON.parse(read('content/upstream.json'));

test('each chapter has an HTML page and the same code as its textbook', () => {
  assert.equal(Object.keys(chapters).length, 24);
  for (const [dir, pin] of Object.entries(chapters)) {
    const key = dir.slice(0, 3);
    const code = read('dist/' + key + '/code.py');
    assert.ok(code.equals(read('../' + dir + '/code.py')), key);
    assert.equal('sha256-' + createHash('sha256').update(code).digest('base64'), pin);
    const page = read('dist/zh/' + key + '/index.html').toString();
    assert.match(page, /id="diagram"/);
    assert.doesNotMatch(page, /其余章节链接到教材原仓/);
  }
});

test('only fixed lessons ship Python programs, with licensed runtime assets', () => {
  assert.deepEqual(readdirSync('dist/lab').filter(n => n.endsWith('.py')).sort(),
    ['s01.py','s02.py','s03.py','s07.py','s14.py','s24.py']);
  for (const name of ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'])
    assert.ok(read('dist/lab/' + name).equals(read('node_modules/pyodide/' + name)), name);
  assert.match(read('dist/runtime-notices.txt').toString(), /Pyodide 0\.29\.3/);
  assert.ok(read('dist/notices.txt').includes(read('../LICENSE')));
});
