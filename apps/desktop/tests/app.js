// What every app test shares: open PragatStage with an empty library, skip the setup assistant,
// and fail the test if anything goes wrong inside a window.
const { test: base, expect, _electron } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const APP = path.join(__dirname, '..');
const ELECTRON = require('electron');

// Open the app with its own library folder (LUMEN_USER_DATA), so tests never touch real presentations.
const launch = dir => _electron.launch({ executablePath: ELECTRON, args: [APP], env: { ...process.env, LUMEN_USER_DATA: dir } });

// The main window (the Audience and Stage windows have ?view= in their address).
const mainWindow = app => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(b => !/view=/.test(b.webContents.getURL())).id);

async function skipSetup(w) {
  await w.waitForSelector('.setup-modal');
  await w.click('text=Skip Setup');
  await w.waitForTimeout(300);
  if (await w.isVisible('text=Not now')) await w.click('text=Not now');
  await w.waitForTimeout(200);
}

const test = base.extend({
  skipSetup: [true, { option: true }],
  errors: async ({}, use) => { const list = []; await use(list); expect(list, 'errors inside the app').toEqual([]); },
  userData: async ({}, use, info) => { const d = info.outputPath('library'); fs.mkdirSync(d, { recursive: true }); await use(d); },
  app: async ({ userData }, use) => { const app = await launch(userData); await use(app); await app.close().catch(() => {}); },
  w: async ({ app, errors, skipSetup: skip }, use) => {
    const w = await app.firstWindow();
    w.on('pageerror', e => errors.push(e.message));
    w.setDefaultTimeout(8000);
    if (skip) await skipSetup(w);
    await use(w);
  },
});

// Make the main window's inside this many pixels, like a laptop or a big monitor.
async function size(app, w, W, H) {
  await app.evaluate(({ BrowserWindow }, [W, H]) => BrowserWindow.getAllWindows().find(b => !/view=/.test(b.webContents.getURL())).setContentSize(W, H), [W, H]);
  await w.waitForTimeout(450);
}

// A presentation made from the sabha templates, open in Show, with slide `liveAt` on the big screen.
function sabha(w, slides = ['commence', 'welcome', 'programme', 'speaker'], liveAt = 1) {
  return w.evaluate(([ids, at]) => {
    const p = makePres('Satsang Sabha', '', data.themes[0]);
    p.slides = ids.map(i => tplSlide(i));
    data.presentations = { [p.id]: p };
    commit(); openPres(p.id); setMode('show');
    if (at != null) goLive(p.id, at);
    return p.id;
  }, [slides, liveAt]);
}

// A hidden Audience ('output') or Stage window, the same as the app makes, so tests can look at the big screen.
async function hiddenWindow(app, errors, view, W = 1920, H = 1080) {
  const opened = app.waitForEvent('window');
  await app.evaluate(({ BrowserWindow }, [pre, view, W, H]) => {
    const b = new BrowserWindow({ show: false, width: W, height: H, useContentSize: true, frame: false, webPreferences: { preload: pre, backgroundThrottling: false, contextIsolation: true } });
    b.setContentSize(W, H);
    b.loadURL('app://lumen/index.html?view=' + view);
  }, [path.join(APP, 'electron/preload.js'), view, W, H]);
  const page = await opened;
  page.on('pageerror', e => errors.push(view + ': ' + e.message));
  await page.waitForLoadState();
  await page.waitForTimeout(600);
  return page;
}

module.exports = { test, expect, APP, launch, skipSetup, size, sabha, hiddenWindow, mainWindow };
