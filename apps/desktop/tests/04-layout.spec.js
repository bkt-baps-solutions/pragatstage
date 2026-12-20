// The window fits together at every common size: from a small laptop (1100 × 680) to a big monitor (1920 × 1080).
// Nothing is cut off, buttons stay in view, and the panels can be made bigger and smaller.
const { test, expect, size, sabha, launch } = require('./app');

const SIZES = [[1100, 680], [1280, 720], [1512, 918], [1920, 1080]];
const overflow = (w, sel) => w.evaluate(s => { const e = document.querySelector(s); return e.scrollWidth - e.clientWidth; }, sel);

test('panels: drag to resize, double-click to put back, remembered, and reset', async ({ app, w, userData, errors }) => {
  const m = () => w.evaluate(() => {
    const r = q => document.querySelector(q).getBoundingClientRect(), bs = [...document.querySelectorAll('.layers button')];
    const over = q => { const e = document.querySelector(q); return e ? e.scrollWidth - e.clientWidth : 0; };
    const grip = (q, axis) => { const e = document.querySelector(q), c = getComputedStyle(e, '::after'), b = e.getBoundingClientRect(); return axis === 'y' ? b.top + parseFloat(c.top) + parseFloat(c.height) / 2 : b.left + parseFloat(c.left) + parseFloat(c.width) / 2; };
    return {
      left: r('#sidebar').width, right: r('#right').width, mid: r('#center').width,
      btn: bs.map(b => [b.offsetWidth, b.offsetHeight]), spare: bs.map(b => (b.clientWidth - b.querySelector('span').offsetWidth) / 2),
      gaps: [[r('#deck').bottom, r('#bin').top, grip('#bin-resize', 'y')], [r('#sidebar').right, r('#center').left, grip('[data-side=left]', 'x')], [r('#center').right, r('#right').left, grip('[data-side=right]', 'x')]],
      over: [over('#bin-tabs'), over('#pres-bar'), over('#right'), over('.bin-toolbar'), document.documentElement.scrollWidth - innerWidth],
      next: r('#go-next').bottom, h: innerHeight, out: r('#preview').width / r('#preview').height,
    };
  });
  const drag = async (side, d) => { const b = await w.locator(side === 'y' ? '#bin-resize' : `[data-side=${side}]`).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await w.mouse.move(x, y); await w.mouse.down(); await w.mouse.move(side === 'y' ? x : x + d, side === 'y' ? y + d : y, { steps: 6 }); await w.mouse.up(); await w.waitForTimeout(250); };
  const sane = (n, s) => {
    expect(s.btn.every(b => Math.abs(b[0] - s.btn[0][0]) <= 1 && b[1] === s.btn[0][1]), `${n}: the six small Clear buttons are the same size`).toBe(true);
    expect(Math.min(...s.spare), `${n}: every button name fits`).toBeGreaterThanOrEqual(1.5);
    expect(Math.max(...s.over), `${n}: nothing is cut off`).toBeLessThanOrEqual(0);
    expect(s.mid, `${n}: the slides keep their room`).toBeGreaterThanOrEqual(539);
    for (const g of s.gaps) expect(Math.abs(g[2] - (g[0] + g[1]) / 2), `${n}: each handle sits in the middle of its gap`).toBeLessThan(0.26);
    expect(s.next, `${n}: Next is in view`).toBeLessThan(s.h);
    expect(Math.abs(s.out - 16 / 9), `${n}: the big screen picture keeps its shape`).toBeLessThan(0.02);
  };
  await sabha(w, ['commence', 'welcome', 'programme', 'speaker', 'points', 'discussion']);
  for (const [W, H] of [[1100, 680], [1240, 800], [1512, 648], [1512, 950], [1920, 1080]]) {
    await size(app, w, W, H); const n = `${W}×${H}`, base = await m(); sane(n, base);
    await drag('right', -900); sane(n + ', Output as wide as it goes', await m());
    await drag('left', 900); sane(n + ', both wide', await m());
    await drag('right', 900); let s = await m(); sane(n + ', Output as narrow as it goes', s); expect(s.right, `${n}: Output stops at 300`).toBe(300);
    await drag('left', -900); s = await m(); sane(n + ', Library as narrow as it goes', s); expect(s.left, `${n}: Library stops at 180`).toBe(180);
    for (const d of ['left', 'right']) await w.locator(`[data-side=${d}]`).dblclick();
    await w.waitForTimeout(200); s = await m(); expect([s.left, s.right], `${n}: double-click puts each one back`).toEqual([base.left, base.right]);
  }
  await size(app, w, 1512, 950); const base = await m(); const binH0 = await w.evaluate(() => document.querySelector('#bin').offsetHeight);
  await drag('right', -150); await drag('left', 80); await drag('y', -60); const big = await m();
  expect([big.left, big.right], 'a drag follows the pointer').toEqual([base.left + 80, base.right + 150]);
  for (const mode of ['edit', 'reflow', 'show']) {
    await w.click(`#modes [data-mode=${mode}]`); await w.waitForTimeout(250);
    expect(await w.evaluate(() => [document.querySelector('#sidebar').offsetWidth, document.querySelector('#right').offsetWidth]), `${mode}: the sizes hold`).toEqual([big.left, big.right]);
  }
  const before = await w.evaluate(() => JSON.stringify([live.presId, live.slideId, live.slideOn]));
  await drag('right', 20); await drag('right', -20);
  expect(await w.evaluate(() => JSON.stringify([live.presId, live.slideId, live.slideOn])), 'dragging a panel leaves the live slide alone').toBe(before);
  await size(app, w, 1100, 680); sane('shrunk with wide panels', await m());
  await size(app, w, 1512, 950); expect([(await m()).left, (await m()).right], 'the sizes come back when the window grows').toEqual([big.left, big.right]);

  // Close and open again: still the same.
  await w.waitForTimeout(400);
  const gone = app.waitForEvent('close'); await app.evaluate(({ app }) => setTimeout(() => app.quit(), 50)); await gone;
  const app2 = await launch(userData);
  try {
    const w2 = await app2.firstWindow(); w2.on('pageerror', e => errors.push(e.message)); w2.setDefaultTimeout(8000); await w2.waitForTimeout(1800);
    await size(app2, w2, 1512, 950);
    expect(await w2.evaluate(() => [document.querySelector('#sidebar').offsetWidth, document.querySelector('#right').offsetWidth]), 'remembered after closing and opening again').toEqual([big.left, big.right]);
    await w2.click('#tb-settings'); await w2.waitForSelector('#reset-panels'); await w2.click('#reset-panels'); await w2.waitForTimeout(300);
    expect(await w2.evaluate(() => [document.querySelector('#sidebar').offsetWidth, document.querySelector('#right').offsetWidth, document.querySelector('#bin').offsetHeight]), 'Settings › Reset Panel Sizes puts all three back').toEqual([base.left, base.right, binH0]);
  } finally { await app2.close(); }
});

test('Back and Next are the same size at every width', async ({ app, w }) => {
  await sabha(w);
  for (const [W, H] of SIZES) for (const out of [300, 346, 640]) {
    await size(app, w, W, H); await w.evaluate(o => { localStorage.setItem('ps.outputWidth', o); window.dispatchEvent(new Event('resize')); }, out); await w.waitForTimeout(350);
    const m = await w.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(), p = r('go-prev'), n = r('go-next'), bar = document.getElementById('go-prev').parentElement.getBoundingClientRect(); return { p: [p.width, p.height, p.top, p.left], n: [n.width, n.height, n.top, n.right], bar: [bar.left, bar.right] }; });
    const n = `${W}×${H}, Output ${out}`;
    expect([m.p[0], m.p[1]], `${n}: same size`).toEqual([m.n[0], m.n[1]]);
    expect(Math.abs(m.p[2] - m.n[2]), `${n}: same line`).toBeLessThan(1);
    expect(m.p[3] >= m.bar[0] - 0.5 && m.n[3] <= m.bar[1] + 0.5, `${n}: inside the panel`).toBe(true);
  }
});

test('the Show buttons in Commencing setup and Announcements sit under the picture, in view', async ({ app, w }) => {
  await sabha(w, ['commence', 'welcome', 'programme'], null);
  for (const [W, H] of [...SIZES, [1440, 900]]) {
    await size(app, w, W, H);
    for (const [tab, styles] of [['commence', ['Simple', 'Bold', 'Photo']], ['announce', ['']]]) for (const style of styles) {
      await w.click(`#bin-tabs [data-tab=${tab}]`); if (style) await w.locator('#bin-body .toggle-group button', { hasText: style }).first().click(); await w.waitForTimeout(250);
      const s = await w.evaluate(() => { const r = q => document.querySelector('#bin-body ' + q).getBoundingClientRect(), b = r(''), sh = r('.cm-show'), p = r('.cm-mini'); return { body: b.bottom, show: [sh.left, sh.right, sh.top, sh.bottom], pic: [p.left, p.right, p.bottom] }; }).catch(() => w.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), b = r('#bin-body'), sh = r('#bin-body .cm-show'), p = r('#bin-body .cm-mini'); return { body: b.bottom, show: [sh.left, sh.right, sh.top, sh.bottom], pic: [p.left, p.right, p.bottom] }; }));
      const n = `${W}×${H} ${tab} ${style}`;
      expect(Math.abs(s.show[0] - s.pic[0]) < 1 && Math.abs(s.show[1] - s.pic[1]) < 1 && s.show[2] > s.pic[2], `${n}: under the picture, the same width`).toBe(true);
      expect(s.show[3], `${n}: in view`).toBeLessThanOrEqual(s.body + 0.5);
      expect(await overflow(w, '#bin-body'), `${n}: no sideways scrolling`).toBeLessThanOrEqual(0);
    }
  }
});

test('the Music box lines up, plays, and keeps its buttons still', async ({ app, w }) => {
  await w.click('#bin-tabs [data-tab=commence]');
  const check = async n => { for (const [W, H] of SIZES) {
    await size(app, w, W, H);
    const s = await w.evaluate(() => { const c = document.querySelector('.cm-music').getBoundingClientRect(); return [...document.querySelectorAll('.cm-music > *')].filter(e => e.offsetHeight).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left - c.left - parseFloat(getComputedStyle(e.parentElement).paddingLeft)), Math.round(c.right - r.right - parseFloat(getComputedStyle(e.parentElement).paddingRight))]; }); });
    expect(s.every(r => Math.abs(r[0]) <= 1 && Math.abs(r[1]) <= 1), `${n} ${W}: every row shares both edges`).toBe(true);
    expect(await overflow(w, '#bin-body'), `${n} ${W}: no sideways scrolling`).toBeLessThanOrEqual(0);
  } };
  await check('one track');
  // Three made-up tracks, one with a very long name.
  const wav = Buffer.alloc(44 + 8000 * 20); wav.write('RIFF', 0); wav.writeUInt32LE(36 + 160000, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(160000, 40); wav.fill(128, 44);
  await w.evaluate(async b64 => { const b = new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'audio/wav' }); data.commenceTracks = []; for (const n of ['Quiet santoor', 'Arti instrumental, long version for the hall before the sabha', 'Flute']) data.commenceTracks.push({ id: await storeBlob(new File([b], n + '.wav', { type: 'audio/wav' })), name: n }); commenceSet().trackId = data.commenceTracks[1].id; commit(); refreshCommence(); }, wav.toString('base64'));
  await w.waitForTimeout(400); await check('three tracks');
  await size(app, w, 1512, 918);
  const play = w.locator('.cm-play .small-btn'), w0 = (await play.boundingBox()).width;
  await play.click(); await w.waitForTimeout(700);
  await expect(play, 'Play starts it').toHaveText('Stop');
  expect((await play.boundingBox()).width, 'the button does not change size').toBe(w0);
  await play.click(); await w.waitForTimeout(300);
  await w.locator('.cm-vol input').evaluate(e => { e.value = 40; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); });
  await expect(w.locator('.cm-vol-num')).toHaveText('40%');
  await w.click('.cm-music-head input'); expect(await w.evaluate(() => commenceSet().music), 'Play with the screen switches off').toBe(false);
});

test('Announcements, the Stage tab and the Messages hint fit at every size', async ({ app, w }) => {
  await sabha(w);
  for (const withPic of [false, true]) for (const [W, H] of SIZES) {
    await size(app, w, W, H);
    await w.evaluate(p => { announceSet().image = p ? { id: 'none', name: 'Mahaprasad poster for the hall, final version.png', alpha: true } : null; announceSet().text = 'Mahaprasad will be served in the hall after the arti'; commit(); }, withPic);
    await w.click('#bin-tabs [data-tab=announce]'); await w.waitForTimeout(350);
    const a = await w.evaluate(() => { const col = document.querySelector('.an-edit').getBoundingClientRect(), rows = [...document.querySelectorAll('.an-edit > *')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left - col.left), Math.round(col.right - b.right)]; }); const box = document.querySelector('.an-image-box'), btn = box.querySelector('.small-btn').getBoundingClientRect(), bb = box.getBoundingClientRect(); return { rows, inView: bb.bottom <= document.querySelector('#bin-body').getBoundingClientRect().bottom + 0.5, inBox: btn.right <= bb.right && btn.left >= bb.left, oneLine: bb.height < 50 }; });
    const n = `${W}×${H} Announcements ${withPic ? 'with' : 'without'} a picture`;
    expect(a.rows.every(r => r[0] === 0 && r[1] === 0), `${n}: rows share both edges`).toBe(true);
    expect(a.inView && a.inBox && a.oneLine, `${n}: the picture box is on one line and in view`).toBe(true);
    expect(await overflow(w, '#bin-body'), `${n}: no sideways scrolling`).toBeLessThanOrEqual(0);

    await w.click('#bin-tabs [data-tab=stage]'); await w.waitForTimeout(300);
    const v = await w.evaluate(() => { const b = [...document.querySelectorAll('#bin-body button')].find(x => /Open Stage Window/.test(x.textContent)).getBoundingClientRect(), body = document.querySelector('#bin-body').getBoundingClientRect(), p = document.querySelector('.stage-prev').getBoundingClientRect(); return { inView: b.bottom <= body.bottom + 0.5, sameW: Math.abs(b.width - p.width) < 1, under: b.top > p.bottom, oneLine: b.height <= 40 }; });
    expect(v, `${W}×${H} Stage tab: Open Stage Window under the picture, in view`).toEqual({ inView: true, sameW: true, under: true, oneLine: true });

    await w.click('#bin-tabs [data-tab=messages]'); await w.waitForTimeout(300);
    const mh = await w.evaluate(() => { const e = document.querySelector('#bin-body .bin-toolbar .hint'); return { t: e.textContent, cut: e.scrollWidth > e.clientWidth + 1 }; });
    expect(mh.cut, `${W}×${H} Messages hint is not cut off`).toBe(false); expect(mh.t).not.toMatch(/Tokens/);
  }
});

test('small wording and fit checks', async ({ app, w }) => {
  await size(app, w, 1512, 918); await sabha(w);
  await w.click('#tb-kirtan'); await w.waitForTimeout(800);
  const ph = await w.evaluate(() => { const q = [...document.querySelectorAll('input[type=search]')].find(e => /kirtans/i.test(e.placeholder)); const c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(q); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return { need: c.measureText(q.placeholder).width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), have: q.clientWidth }; });
  expect(ph.need, 'the kirtan search hint fits its box').toBeLessThanOrEqual(ph.have);
  await w.keyboard.press('Escape'); await w.waitForTimeout(300);
  await w.click('#tb-youtube'); await w.waitForTimeout(700);
  expect(await w.evaluate(() => modalStack.at(-1)?.el?.innerText || document.querySelector('.modal')?.innerText || ''), 'the YouTube window says “Media tab”, not “bin”').not.toMatch(/\bbin\b/i);
  await w.keyboard.press('Escape'); await w.waitForTimeout(300);
  await w.click('#modes [data-mode=reflow]'); await w.waitForTimeout(400); await w.click('text=Open in Edit'); await w.waitForTimeout(400);
  expect(await w.evaluate(() => ui.mode), 'Reflow’s Open in Edit goes to Edit').toBe('edit');
});
