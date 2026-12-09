// Prints manual.html to "PragatStage User Guide.pdf" with Chromium (run: electron build <html> <pdf>)
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const [html, out] = process.argv.slice(-2);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1200, height: 1600 });
  await win.loadFile(html);
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))))');
  const pdf = await win.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
  fs.writeFileSync(out, pdf);
  app.quit();
});
