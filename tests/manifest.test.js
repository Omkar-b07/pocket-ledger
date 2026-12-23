import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));

test('manifest meets Chrome Web Store limits', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.name.length <= 75, 'name <= 75 chars');
  assert.ok(manifest.description.length <= 132, `description is ${manifest.description.length} chars`);
  assert.equal(manifest.version, pkg.version, 'manifest and package.json versions match');
});

test('privacy: only the storage permission, no hosts, no network', () => {
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.optional_permissions, undefined);
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/);
  assert.match(manifest.content_security_policy.extension_pages, /script-src 'self'/);
});

test('every referenced file exists', () => {
  const files = [manifest.action.default_popup, ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon)];
  for (const f of files) assert.ok(existsSync(new URL(f, root)), `${f} missing`);
});

test('no remote code, inline scripts or innerHTML', () => {
  const html = readFileSync(new URL('popup.html', root), 'utf8');
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(html), 'no inline <script>');
  assert.ok(!/\son[a-z]+=/i.test(html), 'no inline event handlers');
  assert.ok(!/https?:\/\/(?!github\.com\/)/i.test(html), 'no remote resources');
  for (const f of ['popup.js', 'lib/categorize.js', 'lib/stats.js', 'lib/storage.js', 'lib/io.js', 'lib/model.js', 'lib/crypto.js', 'lib/format.js']) {
    const src = readFileSync(new URL(f, root), 'utf8');
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/.test(src), `${f} uses an unsafe API`);
    assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(src), `${f} makes network requests`);
  }
});
