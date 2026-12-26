// What people asked for after 1.7.0: change every slide at once, any auto-advance time, undo all the edits, and find a file.
const { test, expect, size, sabha } = require('./app');
const fs = require('fs');
const path = require('path');

const slides = (w, f) => w.evaluate(f => { const p = curPres(); return p.slides.map(s => s[f] ?? null); }, f);
// A presentation as saved, leaving out the empty lists Edit adds to a slide when it opens.
const saved = (w, id) => w.evaluate(id => JSON.stringify(data.presentations[id], (k, v) => (Array.isArray(v) && !v.length ? undefined : v)), id);
const toast = w => w.locator('.toast').last().innerText();
const sub = (w, name) => w.locator('body > .ctx > .ctx-item', { has: w.locator(`:scope > .ctx-label:text-is("${name}")`) });
// Right-click slide n and open one of its submenus.
async function openSub(w, n, name, tiles = '#center-body .tile') {
  await w.locator(tiles).nth(n - 1).click({ button: 'right' });
  await sub(w, name).hover(); await w.waitForTimeout(120);
  return sub(w, name).locator('> .sub');
}
const pick = async (w, n, name, item, tiles) => { await (await openSub(w, n, name, tiles)).locator('.ctx-item', { hasText: item }).first().click(); await w.waitForTimeout(150); };

test('one slide’s transition can go on every slide, and one Undo takes it back', async ({ w }) => {
  await sabha(w);
  await w.evaluate(() => { const s = curPres().slides; Object.assign(s[1], { transition: 'push', transitionDur: 1.5, transitionDir: 'l' }); Object.assign(s[2], { transition: 'split', transitionOpt: { orient: 'vert' } }); commit(); renderAll(); });
  const before = await w.evaluate(() => JSON.stringify(curPres().slides));
  await pick(w, 2, 'Transition', /^Apply to All Slides \(Push\)$/);
  expect(await slides(w, 'transition')).toEqual(['push', 'push', 'push', 'push']);
  expect(await slides(w, 'transitionDur'), 'its length goes too').toEqual([1.5, 1.5, 1.5, 1.5]);
  expect(await slides(w, 'transitionDir'), 'and its direction').toEqual(['l', 'l', 'l', 'l']);
  expect(await slides(w, 'transitionOpt'), 'nothing is left over from the old one').toEqual([null, null, null, null]);
  expect(await toast(w)).toMatch(/all 4 slides.*Undo/is);
  await w.click('.toast button'); await w.waitForTimeout(200);
  expect(await w.evaluate(() => JSON.stringify(curPres().slides))).toBe(before);
  // Back to the usual transition everywhere, such as after a PowerPoint import.
  await pick(w, 1, 'Transition', /^Apply to All Slides \(Default\)$/);
  expect(await slides(w, 'transition')).toEqual([null, null, null, null]);
});

test('auto-advance takes any time, and can go on every slide', async ({ w }) => {
  await sabha(w, undefined, null);
  await pick(w, 2, 'Auto-Advance', 'Custom Time…');
  await w.fill('.modal input', '12.5'); await w.click('.modal button:has-text("Set Time")'); await w.waitForTimeout(150);
  expect(await slides(w, 'autoAdvance')).toEqual([0, 12.5, 0, 0]);
  expect(await (await openSub(w, 2, 'Auto-Advance')).innerText(), 'the menu shows a time of your own').toMatch(/✓\s*12\.5 seconds/);
  await w.mouse.click(5, 5);
  for (const bad of ['', '-4']) {
    await pick(w, 2, 'Auto-Advance', 'Custom Time…'); await w.fill('.modal input', bad); await w.click('.modal button:has-text("Set Time")'); await w.waitForTimeout(150);
    expect((await slides(w, 'autoAdvance'))[1], `“${bad}” changes nothing`).toBe(12.5);
  }
  await pick(w, 2, 'Auto-Advance', /^Apply to All Slides \(12\.5 seconds\)$/);
  expect(await slides(w, 'autoAdvance')).toEqual([12.5, 12.5, 12.5, 12.5]);
});

test('auto-advance set on the slide on screen starts now, and Off stops it', async ({ w }) => {
  await sabha(w, undefined, 0);
  await w.evaluate(() => { curPres().slides[0].autoAdvance = 1; commit(); renderAll(); });
  await pick(w, 1, 'Auto-Advance', /^Apply to All Slides \(1 second\)$/);
  await expect.poll(() => w.evaluate(() => live.seq), { timeout: 6000, message: 'the slides move on by themselves' }).toBeGreaterThan(0);
  const at = await w.evaluate(() => { goLive(curPres().id, 1); return live.seq; });
  await pick(w, 2, 'Auto-Advance', /^Off$/); const stopped = await w.evaluate(() => live.seq);
  await w.waitForTimeout(1600);
  expect(stopped).toBe(at); expect(await w.evaluate(() => live.seq), 'Off cancels the timer already running').toBe(at);
  await w.evaluate(() => { curPres().slides.forEach(s => { s.autoAdvance = 0; }); commit(); curPres().slides[3].autoAdvance = 1; commit(); goLive(curPres().id, 1); });
  await pick(w, 4, 'Auto-Advance', /^Apply to All Slides/); await w.evaluate(() => undo()); await w.waitForTimeout(1600);
  expect(await w.evaluate(() => live.seq), 'and so does Undo').toBe(1);
});

test('every submenu can be reached on a small screen', async ({ app, w }) => {
  await sabha(w, ['commence', 'welcome', 'programme', 'speaker', 'commence', 'welcome', 'programme', 'speaker']);
  for (const [W, H] of [[1100, 680], [1240, 800], [1512, 950]]) {
    await size(app, w, W, H);
    for (const n of [1, 4]) {
      const s = await openSub(w, n, 'Transition');
      const b = await s.evaluate(e => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, H: innerHeight, W: innerWidth, last: e.lastElementChild.innerText }; });
      const at = `${W}×${H}, slide ${n}`;
      expect(b.t, at).toBeGreaterThanOrEqual(0); expect(b.b, at).toBeLessThanOrEqual(b.H); expect(b.l, at).toBeGreaterThanOrEqual(0); expect(b.r, at).toBeLessThanOrEqual(b.W);
      await s.locator('.ctx-item').last().click(); await w.waitForTimeout(100);
      expect(await w.evaluate(n => curPres().slides[n - 1].transition === TRANSITIONS.at(-1)[0], n), `${at}: the last transition can be picked`).toBe(true);
    }
  }
});

test('Undo All Changes puts the presentation back to how it was when you clicked Edit', async ({ w }) => {
  const id = await sabha(w);
  await w.evaluate(() => { const o = makePres('Other', '', data.themes[0]); o.id = 'other'; data.presentations.other = o; commit(); });
  await w.evaluate(() => { curPres().slides[0].notes = 'before Edit'; commit(); });
  const pres = () => saved(w, id);
  const start = await pres();
  await w.click('#modes [data-mode="edit"]'); await w.waitForTimeout(200);
  await w.click('#ed-undo-all'); expect(await toast(w)).toMatch(/No changes to undo/i); expect(await w.evaluate(() => modalStack.length)).toBe(0);

  await w.click('.ed-tools button:has-text("Text")'); await w.click('.ed-slides .add-tile'); await w.waitForTimeout(150);
  await w.evaluate(() => { curPres().slides[0].notes = 'changed'; commit(); curPres().slides.splice(1, 1); commit(); });
  await w.evaluate(() => { openPres('other'); data.presentations.other.slides[0].notes = 'keep me'; commit(); }); await w.evaluate(id => openPres(id), id);
  const edited = await pres(); expect(edited).not.toBe(start);

  await w.click('#ed-undo-all'); await w.click('.modal button:has-text("Cancel")'); expect(await pres(), 'Cancel changes nothing').toBe(edited);
  await w.click('#ed-undo-all'); await w.click('.modal button:has-text("Undo All Changes")'); await w.waitForTimeout(200);
  expect(await pres()).toBe(start);
  expect(await w.evaluate(() => data.presentations.other.slides[0].notes), 'other presentations are left alone').toBe('keep me');
  expect(await w.evaluate(() => ui.mode)).toBe('edit');
  await w.click('.toast button'); await w.waitForTimeout(200); expect(await pres(), 'one Undo brings the edits back').toBe(edited);

  // Leaving Edit keeps the changes; the next Edit starts from there.
  await w.click('#modes [data-mode="show"]'); await w.click('#modes [data-mode="edit"]'); await w.waitForTimeout(200);
  await w.click('#ed-undo-all'); await w.waitForTimeout(100); expect(await pres()).toBe(edited);
});

test('every button above the slide can be reached in Edit', async ({ app, w }) => {
  await sabha(w); await w.click('#modes [data-mode="edit"]');
  for (const [W, H] of [[1240, 800], [1440, 900], [1512, 900], [1920, 1080]]) {
    await size(app, w, W, H);
    const cut = await w.evaluate(() => {
      const box = document.querySelector('.ed-tools').getBoundingClientRect();
      return [...document.querySelectorAll('.ed-tools button')].filter(b => { const r = b.getBoundingClientRect(); return r.right > box.right + 1 || r.bottom > box.bottom + 1; }).map(b => b.innerText.trim());
    });
    expect(cut, `${W}×${H}: buttons cut off`).toEqual([]);
  }
});

test('Undo All Changes includes words still being typed, and never puts the wrong slide on screen', async ({ w }) => {
  const id = await sabha(w, ['welcome', 'programme'], 0);
  const pres = () => saved(w, id), start = await pres();
  await w.click('#modes [data-mode="edit"]'); await w.waitForTimeout(200);
  await w.click('.ed-tools button:has-text("Text")'); await w.waitForTimeout(200);
  await w.locator('.ed-screen .el-text').last().dblclick(); await w.keyboard.type('half typed');
  await w.click('#ed-undo-all'); await w.click('.modal button:has-text("Undo All Changes")'); await w.waitForTimeout(250);
  expect(await pres(), 'words still being typed go too').toBe(start);
  await w.click('.toast button'); await w.waitForTimeout(200); expect(await pres(), 'and Undo brings them back').toContain('half typed');

  await w.click('.ed-slides .add-tile'); await w.waitForTimeout(150); expect(await w.evaluate(() => curPres().slides.length)).toBe(3);
  await w.evaluate(() => goLive(curPres().id, 1)); // the slide just added is on the big screen
  await w.click('#ed-undo-all'); expect(await w.locator('.modal').innerText()).toMatch(/on screen now/i);
  await w.click('.modal button:has-text("Undo All Changes")'); await w.waitForTimeout(250);
  expect(await pres()).toBe(start);
  expect(await w.evaluate(() => live.slideOn), 'the slide that is gone comes off the screen').toBe(false);
  await w.evaluate(() => next()); expect(await w.evaluate(() => live.slideId === curPres().slides[1].id), 'Next carries on from there').toBe(true);
});

test('right-click a video, picture or track to see its file', async ({ app, w, userData }) => {
  await app.evaluate(({ shell }) => { global.shown = []; shell.showItemInFolder = p => { global.shown.push(p); }; });
  const dir = path.join(userData, 'Library', 'Media'); fs.writeFileSync(path.join(dir, 'Kirtan [abc].mp4'), 'x'); fs.writeFileSync(path.join(dir, 'Dhun.m4a'), 'x');
  await w.evaluate(() => {
    data.media.push({ id: 'v1', type: 'video', name: 'Kirtan', file: 'Kirtan [abc].mp4', thumb: 'data:,' }, { id: 'c1', type: 'color', name: 'Blue', color: '#123456' }, { id: 'g1', type: 'image', name: 'Gone', file: 'gone.png' });
    data.audio.push({ id: 'a1', name: 'Dhun', file: 'Dhun.m4a', dur: 10 }); ui.binTab = 'media'; commit(); renderAll();
  });
  const label = process.platform === 'darwin' ? 'Show in Finder' : 'Show in Explorer', item = w.locator('body > .ctx > .ctx-item', { hasText: label });
  await w.click('.media-item[data-id="v1"]', { button: 'right' }); await item.click(); await w.waitForTimeout(200);
  await w.click('.media-item[data-id="c1"]', { button: 'right' }); expect(await item.count(), 'a colour has no file').toBe(0); await w.mouse.click(5, 5);
  await w.click('.media-item[data-id="g1"]', { button: 'right' }); await item.click(); await w.waitForTimeout(200);
  expect(await toast(w), 'a file that is gone says so').toMatch(/isn’t in the Media folder/);
  await w.evaluate(() => { ui.binTab = 'audio'; renderBin(); });
  await w.click('tr[data-aid="a1"]', { button: 'right' }); await item.click(); await w.waitForTimeout(200);
  expect((await app.evaluate(() => global.shown)).map(p => path.basename(p))).toEqual(['Kirtan [abc].mp4', 'Dhun.m4a']);
  // Only files in PragatStage's own folder can be shown.
  expect(await w.evaluate(() => lumen.showMedia('../library.json').then(() => 'shown', () => 'refused'))).toBe('refused');
});
