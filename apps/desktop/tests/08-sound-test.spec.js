// The sound test (Settings, Screen and Sound Test): a marker crosses 0 on the big screen as a beep plays, to show how late the sound is.
const { test, expect, sabha, hiddenWindow } = require('./app');

const CYCLE = 4000, ZERO = 1000; // it repeats every 4 seconds by the computer's clock, and the marker is at 0 one second in

// Keep the computer running the checks quiet; the sound still runs, it just isn't heard.
test.beforeEach(async ({ app, w }) => { await app.evaluate(({ webContents }) => webContents.getAllWebContents().forEach(c => c.setAudioMuted(true))); });

// Note down when each beep in this window will sound, by the computer's clock.
const listen = page => page.evaluate(() => {
  window.beeps = []; window.contexts = [];
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (t = 0) { beeps.push(Date.now() + (t - this.context.currentTime) * 1000); if (!contexts.includes(this.context)) contexts.push(this.context); return start.call(this, t); };
});
const beeps = page => page.evaluate(() => beeps);
const settings = async w => { await w.click('#tb-settings'); await w.waitForSelector('#test-sound'); };
// How far the marker is from where the clock says it should be, in each of the next few pictures drawn (minus is behind).
// Each picture is compared with the time it was drawn for, so a computer that draws slowly is judged fairly.
const markerOut = page => page.evaluate(async CYCLE => {
  const out = [];
  for (let i = 0; i < 12; i++) out.push(await new Promise(res => requestAnimationFrame(ts => {
    const a = document.querySelector('.layer-test .snd-mark').getAnimations()[0], clock = Date.now() - (performance.now() - ts);
    res(Math.round((((a.currentTime - clock) % CYCLE) + CYCLE * 1.5) % CYCLE - CYCLE / 2));
  })));
  return out;
}, CYCLE);
const showing = page => page.evaluate(() => ({ sound: !!document.querySelector('.layer-test .sound-test'), any: !!document.querySelector('.layer-test')?.children.length }));

test('the beep plays as the marker crosses 0 on the big screen, from one window only', async ({ app, w, errors }) => {
  await sabha(w);
  const out = await hiddenWindow(app, errors, 'output', 1280, 720);
  await listen(w); await listen(out);
  await settings(w); await w.click('#test-sound');
  expect(await w.innerText('#test-sound')).toBe('Hide Sound Test');
  await out.waitForSelector('.layer-test .sound-test');
  await w.waitForTimeout(8600);
  const at = await beeps(w);
  expect(at.length, 'one beep every four seconds').toBeGreaterThanOrEqual(2);
  expect(at.length).toBeLessThanOrEqual(3);
  for (const t of at) expect(Math.abs((t % CYCLE) - ZERO), 'milliseconds between the beep and 0').toBeLessThan(25);
  expect(await beeps(out), 'the big screen’s own window stays silent, or it would beep twice').toEqual([]);
  // Where the marker is on the big screen, against the same clock.
  for (const [name, page] of [['big screen', out], ['operator’s window', w]]) {
    const n = await page.evaluate(() => { const n = document.querySelector('.layer-test .sound-test'); return [n.querySelectorAll('.snd-mark').length, n.querySelector('.snd-mark').getAnimations()[0].playState, +n.dataset.zero]; });
    expect(n).toEqual([1, 'running', ZERO]);
    const ms = await markerOut(page);
    expect(Math.max(...ms.map(Math.abs)), `${name}: milliseconds the marker is out (${ms})`).toBeLessThan(25);
  }
});

test('the marker stays with the clock on a slow computer', async ({ app, w, errors }) => {
  await sabha(w);
  const out = await hiddenWindow(app, errors, 'output', 1280, 720);
  await w.evaluate(() => soundTest(true)); await out.waitForSelector('.sound-test');
  // Keep the window so busy that it only draws about five times a second.
  await out.evaluate(() => { window.busy = setInterval(() => { const end = performance.now() + 180; while (performance.now() < end); }, 185); });
  await out.waitForTimeout(2500);
  const ms = await markerOut(out);
  await out.evaluate(() => clearInterval(busy));
  expect(Math.max(...ms.map(Math.abs)), `milliseconds the marker is out (${ms})`).toBeLessThan(25);
});

test('the marker really is over the 0 on the ruler one second in', async ({ app, w, errors }) => {
  await sabha(w);
  const out = await hiddenWindow(app, errors, 'output', 1280, 720);
  await w.evaluate(() => soundTest(true)); await out.waitForSelector('.sound-test');
  const gaps = await out.evaluate(() => {
    const n = document.querySelector('.sound-test'), m = n.querySelector('.snd-mark'), a = m.getAnimations()[0]; a.pause();
    const mid = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
    return [[1000, '0'], [2000, '1'], [3000, '2']].map(([t, l]) => { a.currentTime = t; return Math.abs(mid(m) - mid([...n.querySelectorAll('.snd-num')].find(x => x.textContent === l))); });
  });
  for (const g of gaps) expect(g, 'pixels from the number').toBeLessThan(2);
});

test('hiding it stops the beep, and only one test shows at a time', async ({ app, w, errors }) => {
  await sabha(w);
  const out = await hiddenWindow(app, errors, 'output', 1280, 720);
  await listen(w); await settings(w);
  await w.click('#test-sound'); await w.waitForTimeout(4300);
  expect((await beeps(w)).length).toBeGreaterThan(0);
  await w.click('#test-picture'); await w.waitForTimeout(300);
  expect(await showing(out), 'the picture test takes over').toEqual({ sound: false, any: true });
  expect(await w.innerText('#test-sound')).toBe('Show Sound Test');
  expect(await w.innerText('#test-picture')).toBe('Hide Test Pattern');
  expect(await w.evaluate(() => contexts.map(c => c.state)), 'its sound is switched off').toEqual(['closed']);
  await w.click('#test-sound'); await w.waitForTimeout(300);
  expect(await showing(out)).toEqual({ sound: true, any: true });
  expect(await w.innerText('#test-picture')).toBe('Show Test Pattern');
  await w.click('#test-sound'); await w.waitForTimeout(300);
  expect(await showing(out)).toEqual({ sound: false, any: false });
  const n = (await beeps(w)).length; await w.waitForTimeout(4300);
  expect((await beeps(w)).length, 'no more beeps').toBe(n);
});

test('Clear All and F6 stop the sound test, so it can’t be left on in a sabha', async ({ app, w, errors }) => {
  await sabha(w);
  const out = await hiddenWindow(app, errors, 'output', 1280, 720);
  for (const key of ['F1', 'F6']) {
    await settings(w); await w.click('#test-sound'); await out.waitForSelector('.sound-test');
    await w.keyboard.press(key); await w.waitForTimeout(300);
    expect((await showing(out)).sound, key).toBe(false);
    expect(await w.innerText('#test-sound'), key + ' updates the button').toBe('Show Sound Test');
    await w.keyboard.press('Escape'); await w.waitForTimeout(200);
  }
});
