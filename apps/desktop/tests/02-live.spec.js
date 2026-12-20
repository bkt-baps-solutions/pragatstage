// Running a sabha: the clicker, what comes next, deleting things while live, and the Audience screen.
const { test, expect, size } = require('./app');

// Two presentations in today's playlist: a nine-slide sabha (A) and a short pravachan (B).
async function setUp(w) {
  await w.evaluate(() => {
    while (modalStack.length) modalStack.at(-1).close();
    document.querySelectorAll('.toast, body > .ctx').forEach(x => x.remove()); document.activeElement?.blur();
    const mk = (name, ids) => { const p = makePres(name, '', data.themes[0]); p.slides = ids.map(i => tplSlide(i)); data.presentations[p.id] = p; return p; };
    ui.mode = 'show'; clearLayer('all'); live.presId = live.slideId = null; live.seq = 0; data.settings.previewMode = false;
    data.presentations = {};
    window.A = mk('Satsang Sabha', ['commence', 'welcome', 'programme', 'speaker', 'points', 'discussion', 'notices', 'closing', 'concluded']).id;
    window.B = mk('Pravachan', ['speaker', 'points', 'discussion']).id;
    data.playlists[0].items = [{ id: uid(), type: 'pres', presId: A }, { id: uid(), type: 'pres', presId: B }];
    commit(); openPres(A); renderAll();
  });
  await w.waitForTimeout(250);
}
const onScreen = w => w.evaluate(() => ({ pres: data.presentations[live.presId]?.name || null, slide: liveSlide()?.label || null, on: !!live.slideOn }));
const press = async (w, k) => { await w.keyboard.press(k); await w.waitForTimeout(250); };
const clickSlide = async (w, n) => { await w.click(`.slide-grid .tile[data-seq="${n - 1}"] .thumb`); await w.waitForTimeout(250); };
const toast = w => w.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.innerText.replace(/\s+/g, ' ')).join(' | '));
const nextBox = w => w.evaluate(() => document.querySelector('#next-preview').closest('.section').innerText.replace(/\s+/g, ' ').trim());
const slideCount = w => w.evaluate(() => data.presentations[A].slides.length);

test.beforeEach(async ({ app, w }) => { await size(app, w, 1440, 900); });

test('the clicker always moves the slide on screen', async ({ w }) => {
  for (const [name, sel] of [['slide size', '#zoom'], ['volume', '.a-vol input[type=range]'], ['Loop', '#pres-loop']]) for (const k of ['PageDown', 'ArrowRight']) {
    await setUp(w); await clickSlide(w, 2); await w.click(sel); await w.waitForTimeout(250);
    const before = await w.evaluate(s => document.querySelector(s).value, sel);
    await press(w, k);
    expect((await onScreen(w)).slide, `${k} after touching ${name}`).toBe('Programme');
    expect(await w.evaluate(s => document.querySelector(s).value, sel), `${k} leaves ${name} alone`).toBe(before);
  }
  for (const mode of ['edit', 'reflow']) {
    await setUp(w); await clickSlide(w, 2); await w.evaluate(m => setMode(m), mode); await w.waitForTimeout(250);
    await press(w, 'PageDown'); expect((await onScreen(w)).slide, `PageDown in ${mode}`).toBe('Programme');
    await press(w, 'PageUp'); expect((await onScreen(w)).slide, `PageUp in ${mode}`).toBe('Welcome');
  }
  for (const id of ['tb-kirtan', 'tb-presenters', 'tb-settings', 'tb-themes', 'tb-guide', 'tb-templates', 'tb-help']) {
    await setUp(w); await clickSlide(w, 2); await w.click('#' + id); await w.waitForTimeout(600);
    await press(w, 'PageDown'); expect((await onScreen(w)).slide, `PageDown with ${id} open`).toBe('Programme');
    await press(w, 'F1'); expect((await onScreen(w)).on, `F1 with ${id} open`).toBe(false);
    await press(w, 'Escape');
  }
  await setUp(w); await w.click('#tb-guide'); await w.waitForTimeout(500); await press(w, 'PageDown');
  expect((await onScreen(w)).on, 'a window open and nothing live: PageDown puts nothing up').toBe(false);
  await setUp(w); await clickSlide(w, 2); await w.evaluate(() => { openPres(B); setMode('edit'); }); await w.waitForTimeout(250); await press(w, 'PageDown');
  expect((await onScreen(w)).slide, 'editing another presentation: the clicker stays with the live one').toBe('Programme');
  await setUp(w); await clickSlide(w, 5); await w.evaluate(() => { ui.selSlide = 4; setMode('edit'); }); await w.waitForTimeout(400);
  await w.locator('textarea').first().click(); await press(w, 'PageDown');
  expect((await onScreen(w)).slide, 'typing in a text box: PageDown leaves the screen alone').toBe('Key points');
});

test('Back and Next on the right move through the slides', async ({ w }) => {
  await setUp(w); await clickSlide(w, 2);
  await w.click('#go-next'); await w.waitForTimeout(250); expect((await onScreen(w)).slide).toBe('Programme');
  await w.click('#go-next'); await w.waitForTimeout(250); expect((await onScreen(w)).slide).toBe('Speaker');
  await w.click('#go-prev'); await w.waitForTimeout(250); expect((await onScreen(w)).slide).toBe('Programme');
  await w.click('#clear-all'); await w.waitForTimeout(250); expect((await onScreen(w)).on, 'Clear All').toBe(false);
});

test('Preview first: a click only waits, Take puts it up', async ({ w }) => {
  await setUp(w); await clickSlide(w, 2);
  await w.evaluate(() => { data.settings.previewMode = true; commit(); renderAll(); }); await w.waitForTimeout(250);
  await clickSlide(w, 4); expect((await onScreen(w)).slide, 'still the old slide').toBe('Welcome');
  await w.click('#take-btn'); await w.waitForTimeout(300); expect((await onScreen(w)).slide, 'Take').toBe('Speaker');
});

test('the Next Slide box shows what really comes next', async ({ w }) => {
  await setUp(w);
  expect(await nextBox(w), 'nothing live: the first slide').toMatch(/commence soon/i);
  await clickSlide(w, 2); expect(await nextBox(w)).toMatch(/Today[’']s programme/);
  await w.click('#lib-list .row:has-text("Pravachan")'); await w.waitForTimeout(500);
  const nb = await nextBox(w); expect(nb).toMatch(/Speaker’s name/); expect(nb).toMatch(/starts Pravachan/i);
  await press(w, 'PageDown'); expect(await onScreen(w)).toMatchObject({ pres: 'Pravachan', slide: 'Speaker' });
  await setUp(w); await clickSlide(w, 2); await w.click('#lib-list .row:has-text("Pravachan")'); await w.waitForTimeout(250);
  await w.click('#next-back'); await w.waitForTimeout(250); await press(w, 'PageDown');
  expect((await onScreen(w)).slide, 'its Back button returns to the live one').toBe('Programme');
  await setUp(w); await w.evaluate(() => { data.presentations[A].slides[1].autoAdvance = 1; commit(); }); await clickSlide(w, 2);
  await w.evaluate(() => openPres(B)); await w.waitForTimeout(1500);
  expect(await onScreen(w), 'auto-advance stays with its own presentation').toMatchObject({ pres: 'Satsang Sabha', slide: 'Programme' });
  await setUp(w); await w.evaluate(() => openPres(A, data.playlists[0].id, 0)); await w.waitForTimeout(250); await clickSlide(w, 9);
  expect(await nextBox(w), 'last slide: the next presentation in the playlist').toMatch(/starts Pravachan/i);
  await press(w, 'PageDown'); expect((await onScreen(w)).pres).toBe('Pravachan');
});

test('deleting slides while live never skips or loses the slide on screen', async ({ w }) => {
  await setUp(w); await clickSlide(w, 2); await press(w, 'ArrowRight'); await press(w, 'ArrowRight');
  await w.evaluate(() => { ui.selSlide = 1; }); await press(w, 'Delete');
  expect(await toast(w)).toMatch(/Deleted.*Undo/i);
  expect(await onScreen(w)).toMatchObject({ slide: 'Speaker', on: true });
  await press(w, 'ArrowRight'); expect((await onScreen(w)).slide, 'next press does not skip').toBe('Key points');
  await w.click('.toast button'); await w.waitForTimeout(250); expect(await slideCount(w), 'Undo brings it back').toBe(9);
  await press(w, 'ArrowRight'); expect((await onScreen(w)).slide, 'still right after Undo').toBe('Discussion');

  await setUp(w); await clickSlide(w, 4); await press(w, 'Delete');
  expect(await w.evaluate(() => modalStack.length), 'asks before deleting the live slide').toBe(1); expect(await slideCount(w)).toBe(9);
  await press(w, 'Enter'); expect(await slideCount(w), 'Enter does not delete it').toBe(9);
  await w.evaluate(() => { while (modalStack.length) modalStack.at(-1).close(); });
  await press(w, 'Delete'); await press(w, 'Escape'); expect(await slideCount(w), 'Escape keeps it').toBe(9); expect((await onScreen(w)).on).toBe(true);
  await press(w, 'Delete'); await w.click('.modal button.danger'); await w.waitForTimeout(250); expect(await slideCount(w), 'deletes when told to').toBe(8);
  await press(w, 'ArrowRight'); expect((await onScreen(w)).slide, 'the next press shows the one after it').toBe('Key points');

  await setUp(w); await clickSlide(w, 4); await press(w, 'Delete'); await w.click('.modal button.danger'); await w.waitForTimeout(250);
  await press(w, 'ArrowLeft'); expect((await onScreen(w)).slide, 'Back shows the one before it').toBe('Programme');
  await setUp(w); await clickSlide(w, 4);
  await w.evaluate(() => { const p = data.presentations[A]; const [m] = p.slides.splice(0, 1); p.slides.push(m); commit(); renderAll(); });
  await press(w, 'ArrowRight'); expect((await onScreen(w)).slide, 'moving slides about does not skip').toBe('Key points');
});

test('the Audience screen notice and the slide being edited', async ({ w }) => {
  await setUp(w); await clickSlide(w, 2);
  const off = () => w.evaluate(() => { const e = document.querySelector('#aud-off'); return !!e && e.offsetHeight > 0 && e.innerText.replace(/\s+/g, ' '); });
  expect(await off(), 'says the Audience screen is off').toMatch(/Audience screen is off/);
  await w.evaluate(() => lumen.openWindow('output', null)); await w.waitForTimeout(1500);
  expect(await off(), 'goes away once it is open').toBeFalsy();
  await w.evaluate(() => lumen.closeWindow('output')); await w.waitForTimeout(600);
  expect(await off(), 'comes back when it is closed').toBeTruthy();

  const note = () => w.evaluate(() => { const e = document.querySelector('#ed-live'); return !!e && e.offsetHeight > 0 && e.innerText; });
  await setUp(w); await clickSlide(w, 5); await w.evaluate(() => { ui.selSlide = 4; setMode('edit'); }); await w.waitForTimeout(400);
  expect(await note(), 'Edit says the slide is on screen').toMatch(/on screen/i);
  await w.click('.ed-slides .tile:nth-child(2)'); await w.waitForTimeout(250); expect(await note(), 'not for other slides').toBeFalsy();
  await press(w, 'F2'); expect(await w.evaluate(() => !!live.slideOn)).toBe(false);
});

test('deleting a presentation can be undone, and asks first when it is on screen', async ({ w }) => {
  const del = async n => { await w.click(`#lib-list .row:has-text("${n}")`, { button: 'right' }); await w.waitForTimeout(250); await w.click('.ctx >> text=Delete'); await w.waitForTimeout(250); };
  await setUp(w); await clickSlide(w, 2); await del('Pravachan');
  expect(await toast(w)).toMatch(/Deleted.*Pravachan.*Undo/i);
  await w.click('.toast button'); await w.waitForTimeout(250);
  expect(await w.evaluate(() => [Object.keys(data.presentations).length, data.playlists[0].items.length]), 'Undo brings it and its playlist place back').toEqual([2, 2]);
  await del('Satsang Sabha');
  expect(await w.evaluate(() => [modalStack.length, Object.keys(data.presentations).length]), 'asks first').toEqual([1, 2]);
  await w.evaluate(() => { while (modalStack.length) modalStack.at(-1).close(); });
});
