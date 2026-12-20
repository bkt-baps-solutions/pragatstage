// The template slides follow the brand rules, and your own photo can be moved without being stretched.
const { test, expect, size } = require('./app');

test('every template: the wordmark is at the top, above the words, with header and footer in place', async ({ w }) => {
  const report = await w.evaluate(async () => {
    await WM_READY;
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;width:1920px;height:1080px;visibility:hidden'; document.body.append(host);
    const out = [];
    for (const id of Object.keys(TEMPLATES)) for (const clean of [false, true]) {
      const s = tplSlide(id, { clean }); host.replaceChildren(slideNode(s)); await new Promise(r => setTimeout(r, 30));
      const o = host.getBoundingClientRect(), box = e => { const b = e.getBoundingClientRect(); return { t: b.top - o.top, b: b.bottom - o.top }; };
      const wm = host.querySelector('.tpl-mark .announce-wm'), words = [...host.querySelectorAll('.el-text')].filter(e => e.textContent.trim()).map(box);
      const imgs = [...host.querySelectorAll('.tpl-brand > img')].map(i => ({ src: i.getAttribute('src'), ...box(i) }));
      out.push({ id, clean, wm: wm && box(wm), words, header: imgs.find(i => /header-/.test(i.src)), footer: imgs.find(i => /footer-/.test(i.src)), mark: tplMark(s.tpl) });
    }
    host.remove();
    return out;
  });
  expect(report.length).toBeGreaterThan(20);
  expect(report.filter(r => r.words.length).length, 'the check really found words on the slides').toBeGreaterThan(15);
  for (const r of report) {
    const n = `${r.id}${r.clean ? ' (clean)' : ''}`;
    if (r.clean && !r.mark) { expect(r.wm, `${n}: clean has no wordmark`).toBeFalsy(); expect(r.header, `${n}: clean has no header`).toBeFalsy(); continue; }
    expect(r.wm, `${n}: has a wordmark`).toBeTruthy();
    expect(r.wm.t, `${n}: the wordmark is in the top half`).toBeLessThan(540);
    for (const t of r.words) expect(t.t, `${n}: the words sit below the wordmark`).toBeGreaterThanOrEqual(r.wm.b - 1);
    if (r.mark) continue; // wordmark-above layouts have no header or footer
    expect(r.header?.t, `${n}: the header is at the very top`).toBeLessThan(r.wm.t);
    expect(r.footer?.t, `${n}: the footer is at the bottom`).toBeGreaterThan(900);
    for (const t of r.words) expect(t.b, `${n}: no words run into the footer`).toBeLessThanOrEqual(r.footer.t + 1);
  }
});

test('“Jay Swaminarayan” is always spelt J-A-Y', async ({ w }) => {
  const words = await w.evaluate(() => JSON.stringify([TEMPLATES, GUIDE, TOUR]));
  expect(words).not.toMatch(/Jai Swaminarayan/i);
});

test('your own photo moves left, right, up and down and is never stretched', async ({ app, w }) => {
  await size(app, w, 1440, 900);
  for (const [shape, W, H] of [['tall', 900, 1600], ['wide', 2400, 900], ['square', 1200, 1200]]) for (const layout of ['commence', 'phototext', 'photo']) {
    await w.evaluate(async ([W, H, layout]) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#f00'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const b = await new Promise(r => c.toBlob(r, 'image/png')), id = await storeBlob(new File([b], 'p.png', { type: 'image/png' }));
      const p = makePres('P', '', data.themes[0]); p.slides = [tplSlide(layout, { set: 'sky' })]; p.slides[0].tpl.photo = { mediaId: id, name: 'p.png', x: 50, y: 35 }; tplBuild(p.slides[0]);
      data.presentations = { [p.id]: p }; commit(); openPres(p.id); ui.selSlide = 0; setMode('edit');
    }, [W, H, layout]);
    await w.waitForTimeout(350);
    const at = () => w.evaluate(() => { const img = document.querySelector('.ed-stage .el-image img'), i = img.getBoundingClientRect(), b = img.parentElement.getBoundingClientRect(); return { l: (b.left - i.left) / b.width, r: (i.right - b.right) / b.width, t: (b.top - i.top) / b.height, b: (i.bottom - b.bottom) / b.height, shape: i.width / i.height }; });
    const set = async (label, v) => { await w.locator('.inspector .irow', { hasText: label }).locator('input').evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await w.waitForTimeout(200); };
    const n = `${shape} photo, ${layout}`;
    const mid = await at(); await set('Left / right', 0); const L = await at(); await set('Left / right', 100); const R = await at(); await set('Left / right', 50);
    await set('Up / down', 0); const U = await at(); await set('Up / down', 100); const D = await at(); await set('Up / down', 35); const back = await at();
    // A photo moves only along the side it's too big on; the other way it already fits exactly.
    expect(Math.max(R.l - L.l, D.t - U.t), `${n}: Left/right or Up/down moves it`).toBeGreaterThan(0.1);
    for (const x of [mid, L, R, U, D]) {
      expect([x.l, x.r, x.t, x.b].every(v => v > -0.002), `${n}: always fills its space`).toBe(true);
      expect(Math.abs(x.shape - W / H), `${n}: never stretched`).toBeLessThan(0.02);
    }
    expect(Math.abs(back.l - mid.l) < 0.003 && Math.abs(back.t - mid.t) < 0.003, `${n}: comes back to where it started`).toBe(true);
  }
});
