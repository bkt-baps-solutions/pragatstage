// electron render.js <html> <out.png> <w> <h> — renders a page to a transparent PNG
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const [html, out, w, h] = process.argv.slice(-4);
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: +w, height: +h, show: false, transparent: true, frame: false, webPreferences: { offscreen: true } });
  win.webContents.setZoomFactor(1);
  await win.loadFile(path.resolve(html));
  await win.webContents.executeJavaScript('document.fonts.ready.then(()=>new Promise(r=>setTimeout(r,600)))');
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: +w, height: +h });
  fs.writeFileSync(out, img.toPNG()); app.quit();
});
