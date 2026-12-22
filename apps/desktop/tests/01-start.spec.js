// The app opens, every part of it opens, and nothing breaks along the way.
const { test, expect, APP, sabha } = require('./app');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

test('every code file can be read without a mistake', () => {
  const files = [...fs.readdirSync(APP).filter(f => f.endsWith('.js')).map(f => path.join(APP, f)),
    ...fs.readdirSync(path.join(APP, 'electron')).filter(f => f.endsWith('.js')).map(f => path.join(APP, 'electron', f))];
  expect(files.length).toBeGreaterThan(20);
  for (const f of files) execFileSync(process.execPath, ['--check', f]);
});

test.describe('first launch', () => {
  test.use({ skipSetup: false });
  test('the setup assistant appears and can be skipped', async ({ w }) => {
    await expect(w.locator('.setup-modal')).toBeVisible();
    await w.click('text=Skip Setup');
    await expect(w.locator('.setup-modal')).toBeHidden();
    await expect(w.locator('#tb-templates')).toBeVisible();
  });
});

test('every tab along the bottom opens', async ({ w }) => {
  await sabha(w);
  for (const tab of ['media', 'audio', 'props', 'messages', 'timers', 'stage', 'commence', 'announce']) {
    await w.click(`#bin-tabs [data-tab=${tab}]`);
    await expect(w.locator(`#bin-tabs [data-tab=${tab}]`)).toHaveClass(/on|active/);
    expect(await w.locator('#bin-body').innerText(), `${tab} tab has something in it`).not.toBe('');
  }
});

test('every toolbar window opens and Escape closes it', async ({ w }) => {
  await sabha(w);
  for (const id of ['tb-kirtan', 'tb-youtube', 'tb-templates', 'tb-themes', 'tb-presenters', 'tb-settings', 'tb-guide', 'tb-help']) {
    await w.click('#' + id);
    await expect.poll(() => w.evaluate(() => modalStack.length), { message: `${id} opens a window` }).toBe(1);
    await w.keyboard.press('Escape');
    await expect.poll(() => w.evaluate(() => modalStack.length), { message: `Escape closes ${id}` }).toBe(0);
  }
});

test('Show, Edit and Reflow switch over', async ({ w }) => {
  await sabha(w);
  for (const mode of ['edit', 'reflow', 'show']) {
    await w.click(`#modes [data-mode=${mode}]`);
    await expect.poll(() => w.evaluate(() => ui.mode)).toBe(mode);
  }
});

test('every “Show me” in the Guide points at something real', async ({ w }) => {
  await sabha(w);
  const missing = await w.evaluate(() => {
    const at = [...TOUR.map(t => t.at), ...GUIDE.flatMap(([, items]) => items.map(i => i.at))].filter(Boolean);
    return [...new Set(at)].filter(s => !document.querySelector(s));
  });
  expect(missing, 'Guide steps that point at nothing').toEqual([]);
});
