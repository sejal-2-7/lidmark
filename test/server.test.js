import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { fileFor, makeServer } from '../src/server/server.js';

const CLI = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = promisify(execFile);

/** @param {number} port @param {string} path @param {{host?: string, method?: string}} [options] */
function ask(port, path, { host = `127.0.0.1:${port}`, method = 'GET' } = {}) {
  return new Promise((resolve, reject) => {
    const r = request({ port, host: '127.0.0.1', path, method, headers: { host } }, async (response) => {
      let body = '';
      for await (const part of response) body += part;
      resolve({ status: response.statusCode, headers: response.headers, body });
    });
    r.on('error', reject);
    r.end();
  });
}

test('the server gives out the page and nothing else', async (t) => {
  const server = makeServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  const home = await ask(port, '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /<title>Lidmark<\/title>/);
  assert.match(home.headers['content-security-policy'], /default-src 'none'/);
  assert.equal((await ask(port, '/src/run.js')).status, 200);
  assert.equal((await ask(port, '/', { method: 'HEAD' })).body, '');
  assert.equal((await ask(port, '/', { method: 'POST' })).status, 405);
  assert.equal((await ask(port, '/', { host: 'evil.example' })).status, 421);
  for (const path of ['/package.json', '/web/../package.json', '/web/%2e%2e/package.json', '/src/..%2fpackage.json', '/.git/config', '/web', '/web/missing.js', '/%', '/web/%00.js']) {
    assert.equal((await ask(port, path)).status, 404, path);
  }
});

test('addresses never lead outside the open folders', () => {
  assert.match(fileFor('/web/app.js?x=1') ?? '', /web.app\.js$/);
  for (const path of ['/../etc/passwd.js', '/web/../../x.js', '/webby/x.js', '/web\\..\\x.js', '/test/day.test.js']) assert.equal(fileFor(path), undefined);
});

test('the command line runs a day, follows a box and reads its own files', async () => {
  const { stdout } = await run('node', [CLI, 'day', '--size', 'town']);
  assert.match(stdout, /All 240 boxes reached the right desk/);
  const file = join(await mkdtemp(join(tmpdir(), 'lidmark-')), 'my.json');
  await run('node', [CLI, 'city', '--size', 'town', '--out', file]);
  assert.match(await readFile(file, 'utf8'), /"format": "lidmark-city"/);
  assert.equal((await run('node', [CLI, 'day', '--city', file])).stdout, stdout);
  assert.match((await run('node', [CLI, 'follow', 'T5', '--city', file])).stdout, /Right\. It was meant for/);
  assert.match((await run('node', [CLI, 'day', '--size', 'town', '--without', 'to'])).stdout, /ambiguous in \d+ places/);
});

test('mistakes on the command line are explained', async () => {
  /** @type {[string[], RegExp][]} */
  const mistakes = [
    [['dya'], /no command called "dya"/],
    [['day', '--size', 'huge'], /no city size called "huge"/],
    [['day', '--seed', '-1'], /--seed/],
    [['day', '--without', 'smell'], /no mark called "smell"/],
    [['follow'], /Which box/],
    [['follow', 'T99999'], /no box called T99999/],
    [['card', 'platform:S99'], /no card called platform:S99/],
  ];
  for (const [args, message] of mistakes) {
    await assert.rejects(run('node', [CLI, ...args]), (/** @type {any} */ e) => e.code === 1 && message.test(e.stderr));
  }
});
