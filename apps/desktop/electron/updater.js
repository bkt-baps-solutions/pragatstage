'use strict';
/* PragatStage updates itself. The PragatStage website's update.json names the newest version, what's new, and for each kind of
   computer a file to install ("install": { "mac-arm64": { url, sha256 }, … }).
   - Mac: the .zip of Lumen.app is downloaded, checked against its SHA-256, unpacked, and — when the operator says
     so — a small helper waits for PragatStage to quit, puts the new Lumen.app where the old one was (the old one is
     deleted), and opens it.
   - Windows: the installer is downloaded, checked, and run silently; it replaces the old version and starts PragatStage.
   If anything isn't possible (no internet, PragatStage running from a disk image or a read-only place), PragatStage falls back to
   opening the download page. */
const { app, ipcMain, net, shell } = require('electron');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

// Testing only: a copy of PragatStage can be pointed at a test server on this same computer (never anywhere else).
const LOCAL_TEST = /^http:\/\/127\.0\.0\.1:\d+\//.test(process.env.LUMEN_UPDATE_URL || '') ? process.env.LUMEN_UPDATE_URL : null;
// The newest version is the update.json attached to the latest release in the BKT repo. If GitHub can't be reached,
// PragatStage's own server (which serves the same file) is tried instead.
const UPDATE_URLS = LOCAL_TEST ? [LOCAL_TEST] : ['https://github.com/bkt-baps-solutions/pragatstage/releases/latest/download/update.json', 'https://app.pragatstage.workers.dev/update.json'];
const UPDATE_URL = UPDATE_URLS[0];
const key = () => (process.platform === 'win32' ? 'win-' : 'mac-') + (process.arch === 'arm64' ? 'arm64' : 'x64');
let ready = null; // { version, kind: 'mac'|'win', file|app } once downloaded and checked
let fromUs, getWin;

const newer = (a, b) => {
  const pa = String(a).split('.').map(n => parseInt(n, 10) || 0), pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};
// Where this Lumen.app lives on a Mac (…/Lumen.app), and whether we can replace it.
function macBundle() {
  const b = path.resolve(process.execPath, '../../..');
  if (!/\.app$/.test(b) || /AppTranslocation|^\/Volumes\//.test(b)) return null; // running from a disk image or quarantine: can't replace
  try { fs.accessSync(path.dirname(b), fs.constants.W_OK); fs.accessSync(b, fs.constants.W_OK); } catch { return null; }
  return b;
}
const canSelfUpdate = () => app.isPackaged && (process.platform === 'win32' || (process.platform === 'darwin' && !!macBundle()));

async function fetchManifest() {
  let err;
  for (const url of UPDATE_URLS) {
    try {
      const r = await net.fetch(url + '?v=' + app.getVersion(), { cache: 'no-store', redirect: 'follow' });
      if (!r.ok) throw new Error('The update server answered ' + r.status);
      const u = await r.json();
      if (u && u.version) return u;
      throw new Error('The update file was empty');
    } catch (e) { err = e; }
  }
  throw err;
}
async function download(url, dest, onPct) {
  const r = await net.fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error('Download failed (' + r.status + ')');
  const total = +r.headers.get('content-length') || 0, out = fs.createWriteStream(dest), reader = r.body.getReader(), h = crypto.createHash('sha256');
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    h.update(value); got += value.length;
    if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res));
    if (total) onPct(got / total);
  }
  await new Promise((res, rej) => out.end(err => (err ? rej(err) : res())));
  return h.digest('hex');
}
const run = (cmd, args) => new Promise((res, rej) => execFile(cmd, args, { maxBuffer: 1e8 }, (err, out, errOut) => (err ? rej(new Error(String(errOut || err.message).trim())) : res(out))));

// Download and check the new version (PragatStage keeps running meanwhile).
async function prepare(send) {
  const u = await fetchManifest();
  if (!newer(u.version, app.getVersion())) throw new Error('You already have the newest PragatStage');
  const item = u.install?.[key()];
  if (!item?.url || !/^[a-f0-9]{64}$/.test(item.sha256 || '')) throw new Error('This update has to be downloaded by hand');
  const dir = path.join(os.tmpdir(), 'lumen-update-' + u.version);
  await fsp.rm(dir, { recursive: true, force: true }); await fsp.mkdir(dir, { recursive: true });
  const file = path.join(dir, process.platform === 'win32' ? 'Lumen-Setup.exe' : 'Lumen.zip');
  send({ stage: 'download', pct: 0 });
  const sum = await download(item.url, file, pct => send({ stage: 'download', pct }));
  if (sum !== item.sha256) throw new Error('The download was damaged — please try again');
  if (process.platform === 'win32') { ready = { version: u.version, kind: 'win', file }; return { ready: true, version: u.version }; }
  send({ stage: 'unpack' });
  await run('/usr/bin/ditto', ['-x', '-k', file, dir]);
  // The bundle inside is PragatStage.app (or Lumen.app in the zip made for Lumen 1.4); its program is still called Lumen.
  const newApp = path.join(dir, fs.readdirSync(dir).find(n => /\.app$/.test(n)) || 'PragatStage.app');
  if (!['Lumen', 'sLab', 'PragatStage'].some(x => fs.existsSync(path.join(newApp, 'Contents/MacOS', x)))) throw new Error('The update didn’t contain PragatStage');
  await run('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', newApp]).catch(() => {});
  ready = { version: u.version, kind: 'mac', app: newApp };
  return { ready: true, version: u.version };
}

// Swap in the new version and restart.
function install() {
  if (!ready) throw new Error('Nothing downloaded yet');
  if (ready.kind === 'win') {
    // NSIS: /S = silent; --force-run starts PragatStage again when it's done. It replaces the installed version.
    spawn(ready.file, ['/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 300);
    return;
  }
  const bundle = macBundle(); if (!bundle) throw new Error('PragatStage can’t replace itself from here');
  const script = path.join(path.dirname(ready.app), 'swap.sh');
  fs.writeFileSync(script, `#!/bin/sh
# Wait for PragatStage to quit, put the new version in place of the old one, and open it.
while kill -0 "$1" 2>/dev/null; do sleep 0.3; done
OLD="$2"; NEW="$3"
rm -rf "$OLD.old"
if mv "$OLD" "$OLD.old" && mv "$NEW" "$OLD"; then rm -rf "$OLD.old"; else rm -rf "$OLD"; mv "$OLD.old" "$OLD"; fi
/usr/bin/open "$OLD"
`, { mode: 0o755 });
  spawn('/bin/sh', [script, String(process.pid), bundle, ready.app], { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => app.quit(), 300);
}

function init(opts) {
  ({ fromUs, getWin } = opts);
  ipcMain.handle('update:can', e => (fromUs(e) ? canSelfUpdate() : false));
  ipcMain.handle('update:prepare', async e => {
    if (!fromUs(e)) throw new Error('Not allowed');
    const send = msg => getWin()?.webContents.send('update:progress', msg);
    return prepare(send);
  });
  ipcMain.handle('update:install', e => { if (fromUs(e)) install(); });
  // Testing only (needs the local test server above): update straight away, as if Update Now had been clicked.
  if (LOCAL_TEST && process.env.LUMEN_UPDATE_AUTOTEST === '1') setTimeout(() => prepare(() => {}).then(install).catch(err => fs.writeFileSync(path.join(os.tmpdir(), 'lumen-update-test.log'), String(err.stack || err))), 6000);
}

module.exports = { init, canSelfUpdate, fetchManifest, get UPDATE_URL() { return UPDATE_URL; } };
