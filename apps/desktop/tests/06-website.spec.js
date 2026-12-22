// The website and the printed guides: pages load cleanly at phone and computer sizes, every link goes somewhere,
// the download buttons match the release files, and the wording follows the house rules.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const REPO = path.join(__dirname, '..', '..', '..');
const SITE = path.join(REPO, 'apps', 'website');
const PAGES = ['index.html', 'guide.html'];
const WIDTHS = [[390, 844], [820, 1180], [1440, 900]];

for (const page of PAGES) for (const [W, H] of WIDTHS) {
  test(`${page} at ${W} wide: no errors and nothing sticks out sideways`, async ({ page: p }) => {
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.setViewportSize({ width: W, height: H });
    await p.goto(pathToFileURL(path.join(SITE, page)).href);
    await p.waitForLoadState('load');
    expect(errs, 'script errors').toEqual([]);
    expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sideways scrolling').toBeLessThanOrEqual(0);
    const wide = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[hidden], details:not([open])'); }).map(e => e.tagName + '.' + e.className).slice(0, 5));
    expect(wide, 'parts wider than the screen').toEqual([]);
  });
}

test('every link and picture on the website points at a file that exists', async () => {
  const missing = [];
  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(SITE, page), 'utf8');
    for (const [, url] of html.matchAll(/(?:href|src)="([^"#][^"]*)"/g)) {
      if (/^(https?:|mailto:)/.test(url)) continue;
      if (!fs.existsSync(path.join(SITE, url.split(/[?#]/)[0]))) missing.push(`${page}: ${url}`);
    }
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) if (!ids.has(id)) missing.push(`${page}: #${id}`);
  }
  expect(missing).toEqual([]);
});

test('the download buttons use the file names in RELEASING.md', async () => {
  const listed = new Set([...fs.readFileSync(path.join(REPO, 'apps', 'desktop', 'RELEASING.md'), 'utf8').matchAll(/`(PragatStage-[\w-]+\.(?:dmg|exe|zip))`/g)].map(m => m[1]));
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const links = [...html.matchAll(/releases\/latest\/download\/([^"]+)"/g)].map(m => m[1]);
  expect(links.length).toBeGreaterThanOrEqual(3);
  for (const f of links) expect(listed.has(f), `${f} is a release file`).toBe(true);
});

test('the Mac and Windows install steps switch over', async ({ page: p }) => {
  await p.goto(pathToFileURL(path.join(SITE, 'index.html')).href);
  await p.click('#tab-win');
  await expect(p.locator('#panel-win')).toBeVisible(); await expect(p.locator('#panel-mac')).toBeHidden();
  await p.click('#tab-mac');
  await expect(p.locator('#panel-mac')).toBeVisible(); await expect(p.locator('#panel-win')).toBeHidden();
});

test('wording: no long dashes and “Jay Swaminarayan” spelt J-A-Y, on the website, guides and README', async () => {
  const files = [path.join(REPO, 'README.md'), ...PAGES.map(f => path.join(SITE, f)), path.join(SITE, 'script.js'),
    path.join(REPO, 'guides', 'manual.html'), path.join(REPO, 'guides', 'onepagers', 'quickstart.html'), path.join(REPO, 'guides', 'onepagers', 'install.html')];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    expect(text.includes('—'), `${path.relative(REPO, f)} has a long dash (—); use – to divide text or - to join words`).toBe(false);
    expect(text, path.relative(REPO, f)).not.toMatch(/Jai Swaminarayan/i);
  }
});
