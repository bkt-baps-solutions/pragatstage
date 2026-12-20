// What the audience sees: Commencing and Concluded, announcements, timers, props and the stage screen.
const { test, expect, size, sabha, hiddenWindow, launch, skipSetup } = require('./app');

const layer = (out, name) => out.evaluate(n => { const l = document.querySelector('.layer-' + n); return l ? { kids: l.childElementCount, text: l.innerText.replace(/\s+/g, ' ').trim() } : null; }, name);

test('Commencing and Concluded go up, come down, and give way to a slide', async ({ app, w, errors }) => {
  await size(app, w, 1512, 918); await sabha(w, ['welcome', 'programme', 'speaker'], 0);
  const out = await hiddenWindow(app, errors, 'output', 1280, 720);
  await w.click('#go-commence'); await w.waitForTimeout(900);
  expect(await w.evaluate(() => live.commence), 'Commencing is on').toBeTruthy();
  expect((await layer(out, 'commence')).kids, 'and on the big screen').toBeGreaterThan(0);
  expect(await w.evaluate(() => !!live.slideOn), 'it clears the slide first').toBe(false);
  await expect(w.locator('#go-commence')).toHaveClass(/active/);
  await w.click('#go-commence'); await w.waitForTimeout(700);
  expect(await w.evaluate(() => !!live.commence), 'a second click takes it off').toBe(false);
  await expect.poll(async () => (await layer(out, 'commence')).kids, { message: 'gone from the big screen once it has faded' }).toBe(0);

  await w.click('#go-concluded'); await w.waitForTimeout(700);
  await expect(w.locator('#go-concluded')).toHaveClass(/active/);
  await w.click('.slide-grid .tile[data-seq="1"] .thumb'); await w.waitForTimeout(700);
  expect(await w.evaluate(() => !!live.commence), 'showing a slide replaces it').toBe(false);
  expect(await w.evaluate(() => !!live.slideOn)).toBe(true);

  // The same from the Commencing setup tab, for each style.
  await w.click('#bin-tabs [data-tab=commence]');
  for (const style of ['Simple', 'Bold', 'Photo']) {
    await w.locator('#bin-body .toggle-group button', { hasText: style }).first().click(); await w.waitForTimeout(250);
    await w.click('.cm-show'); await w.waitForTimeout(600);
    await expect(w.locator('.cm-show'), `${style}: Show on Screen`).toHaveText('Hide Screen');
    expect((await layer(out, 'commence')).kids).toBeGreaterThan(0);
    await w.click('.cm-show'); await w.waitForTimeout(400);
    await expect(w.locator('.cm-show')).toHaveText('Show on Screen');
  }
});

test('an announcement shows over everything until it is hidden', async ({ app, w, errors }) => {
  await size(app, w, 1512, 918); await sabha(w, ['welcome', 'programme'], 0);
  const out = await hiddenWindow(app, errors, 'output', 1280, 720);
  await w.click('#bin-tabs [data-tab=announce]');
  await w.fill('.an-text', 'Mahaprasad will be served in the hall after the arti');
  await w.click('.cm-show'); await w.waitForTimeout(700);
  await expect(w.locator('.cm-show')).toHaveText('Hide Announcement');
  expect((await layer(out, 'announce')).text).toContain('Mahaprasad will be served');
  await w.click('#go-next'); await w.waitForTimeout(500);
  expect((await layer(out, 'announce')).text, 'a new slide does not hide it').toContain('Mahaprasad');
  await w.click('.cm-show'); await w.waitForTimeout(500);
  await expect.poll(async () => (await layer(out, 'announce')).kids, { message: 'Hide Announcement takes it off' }).toBe(0);
  // The keyboard way: ⌘Enter on a Mac, Ctrl+Enter on Windows.
  await w.click('.an-text'); await w.keyboard.press('ControlOrMeta+Enter'); await w.waitForTimeout(600);
  expect((await layer(out, 'announce')).text).toContain('Mahaprasad');
  await w.click('.cm-show');
});

test('timers on the big screen: full screen, corner, counting, clearing', async ({ app, w, errors }) => {
  await size(app, w, 1440, 900);
  const out = await hiddenWindow(app, errors, 'output', 1280, 720);
  await w.evaluate(() => { const p = makePres('Satsang Sabha', '', data.themes[0]); p.slides = ['welcome', 'programme', 'discussion'].map(i => tplSlide(i)); data.presentations = { [p.id]: p }; data.timers = []; commit(); openPres(p.id); setMode('show'); renderQuickTimers(); goLive(p.id, 2); });
  await w.click('#bin-tabs [data-tab=timers]'); await w.click('text=New Stopwatch'); await w.click('text=New Timer'); await w.waitForTimeout(300);
  const shown = () => out.evaluate(() => { const n = [...document.querySelectorAll('.layer-timer .layer-node')].at(-1); return n ? { name: n.querySelector('.tm-name').textContent, num: n.querySelector('.tm-num').textContent, corner: !!n.querySelector('.tm-corner') } : null; });
  const row = n => w.locator('#bin-body tr').nth(n);

  await row(1).locator('button:has-text("Show")').click(); await w.waitForTimeout(800);
  expect(await shown(), 'Show puts the stopwatch up').toEqual({ name: 'Stopwatch', num: '00:00', corner: false });
  await row(1).locator('button[title=Start]').click(); await w.waitForTimeout(2300);
  expect((await shown()).num, 'it counts up').toMatch(/00:0[23]/);
  const widths = await out.evaluate(() => { const n = document.querySelector('.layer-timer .tm-num'); return ['11:11', '00:00', '08:58', '44:44'].map(t => { const c = n.cloneNode(); c.style.width = 'max-content'; c.textContent = t; n.parentElement.append(c); const x = c.offsetWidth; c.remove(); return x; }); });
  expect(new Set(widths).size, 'the numbers do not jump about as they change').toBe(1);

  await w.click('#timer-where button:has-text("Corner")'); await w.waitForTimeout(800);
  expect((await shown()).corner, 'Corner').toBe(true);
  await w.click('#go-prev'); await w.waitForTimeout(800);
  expect((await shown())?.corner, 'a corner timer stays when the slide changes').toBe(true);
  await w.click('#timer-where button:has-text("Full")'); await w.waitForTimeout(600); await w.click('#go-next'); await w.waitForTimeout(800);
  expect(await shown(), 'showing a slide takes off a full-screen timer').toBeNull();
  expect(await w.evaluate(() => data.timers[0].running), 'and the stopwatch keeps running').toBe(true);

  await w.evaluate(() => { data.timers[1].duration = 1; commit(); timerStart(data.timers[1]); });
  await w.locator('#quick-timers .tm-show').nth(1).click(); await w.waitForTimeout(2600);
  expect((await shown()).num, 'a countdown stops at 00:00 on the big screen').toBe('00:00');
  expect(await w.locator('#quick-timers .v').nth(1).innerText(), 'the operator still sees it run over').toMatch(/^-/);
  await w.keyboard.press('F1'); await w.waitForTimeout(700); expect(await shown(), 'Clear All takes it off').toBeNull();
  await row(1).locator('button:has-text("Show")').click(); await w.waitForTimeout(300);
  await row(1).locator('button[title="Delete this timer"]').click(); await w.waitForTimeout(700);
  expect(await shown(), 'deleting a timer takes it off').toBeNull();
});

test('a countdown to a time that has passed shows 00:00', async ({ w }) => {
  const v = await w.evaluate(() => { const t = data.timers.find(x => x.type === 'totime'), d = new Date(), p = n => String(n).padStart(2, '0'); const past = new Date(d - 3 * 3600e3), fut = new Date(+d + 2 * 3600e3); t.target = p(past.getHours()) + ':' + p(past.getMinutes()); const a = timerValue(t); t.target = p(fut.getHours()) + ':' + p(fut.getMinutes()); const b = timerValue(t); return { a, b, shown: fmtDur(a) }; });
  expect(v.a).toBe(0); expect(v.shown).toBe('00:00'); expect(v.b, 'a later time still counts').toBeGreaterThan(3600);
});

test('props have plain names, and an older library gets them once', async ({ w, userData, app }) => {
  expect(await w.evaluate(() => data.props.map(p => p.name))).toEqual(['Corner Logo', 'Speaker’s Name', 'Corner Countdown']);
  await w.evaluate(() => { data.props[0].name = 'Logo Bug'; data.props[1].name = 'Speaker Lower Third'; data.props[2].name = 'My own countdown'; delete data.propNames2; commit(); save(); });
  await w.waitForTimeout(1200); await w.reload(); await w.waitForTimeout(1500);
  expect(await w.evaluate(() => data.props.map(p => p.name)), 'a prop the user renamed is left alone').toEqual(['Corner Logo', 'Speaker’s Name', 'My own countdown']);
});

test('the stage screen: a message never covers the slides', async ({ app, w, errors }) => {
  await size(app, w, 1512, 918); await sabha(w);
  const st = await hiddenWindow(app, errors, 'stage');
  const geo = () => st.evaluate(() => {
    const c = document.querySelector('.stage-canvas'), k = c.getBoundingClientRect().width / 1920;
    const r = e => { const b = e.getBoundingClientRect(), o = c.getBoundingClientRect(); return { t: Math.round((b.top - o.top) / k), b: Math.round((b.bottom - o.top) / k), l: Math.round((b.left - o.left) / k), r: Math.round((b.right - o.left) / k) }; };
    return { boxes: [...c.querySelectorAll('.st-box')].map(r), mini: c.querySelector('.st-mini:not([hidden])') ? r(c.querySelector('.st-mini')) : null, msg: c.querySelector('.st-msg') ? r(c.querySelector('.st-msg')) : null };
  });
  for (const lay of ['current-next', 'current-next-notes', 'lyrics', 'clock']) {
    await w.evaluate(l => { data.settings.stageLayout = l; live.stageMsgOn = false; broadcast(); }, lay); await w.waitForTimeout(500);
    if (lay === 'current-next') { const a = await geo(); expect([a.boxes[0].b - a.boxes[0].t, a.boxes[1].t, a.mini.l], 'without a message it looks as before').toEqual([520, 710, 1370]); }
    await w.evaluate(() => { live.stageMsg = '5 minutes left'; live.stageMsgOn = true; broadcast(); }); await w.waitForTimeout(500);
    const g = await geo();
    expect(g.msg?.t, `${lay}: the message is there`).toBe(930);
    expect(g.boxes.every(b => b.b <= g.msg.t) && (!g.mini || g.mini.b <= g.msg.t), `${lay}: nothing sits under the message`).toBe(true);
    expect(!g.mini || g.boxes.every(b => b.r <= g.mini.l || b.l >= g.mini.r || b.b <= g.mini.t || b.t >= g.mini.b), `${lay}: the Audience picture covers no slide`).toBe(true);
  }
  // Typing a message in the Stage tab and pressing Show sends it.
  await w.evaluate(() => { live.stageMsgOn = false; live.stageMsg = ''; data.settings.stageLayout = 'current-next'; broadcast(); });
  await w.click('#bin-tabs [data-tab=stage]'); await w.fill('.stage-tab input:not([type=checkbox])', 'Please wrap up'); await w.click('#bin-body .stage-tab .irow .small-btn'); await w.waitForTimeout(700);
  expect(await st.evaluate(() => document.querySelector('.st-msg')?.innerText)).toContain('Please wrap up');
});
