/* Google Play listing graphics for Note Garden: the 512×512 store icon and the 1024×500 feature
 * graphic (the banner at the top of the Play page). Drawn from assets/icon.svg, so they match the
 * app icon exactly.
 *
 *   node scripts/play-graphics.cjs
 *
 * Output: C:/Users/<you>/Downloads/NoteGarden-GooglePlay-Screenshots/ (or OUT=<folder>).
 * Same overrides as shoot-screenshots.cjs: PW_MODULE, PW_BROWSER. */
const { chromium } = require(process.env.PW_MODULE || 'playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.OUT || path.join(os.homedir(), 'Downloads', 'NoteGarden-GooglePlay-Screenshots');
const BROWSER = process.env.PW_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const svg = fs.readFileSync(path.join(ROOT, 'assets', 'icon.svg'), 'utf8');
const art = svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ');
// The character alone (no sky/grass), for the banner.
const defs = svg.match(/<defs>[\s\S]*?<\/defs>/)[0];
const group = svg.match(/<g filter="url\(#sh\)">[\s\S]*?<\/g>/)[0];
const character = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="270 120 600 870" style="height:100%;display:block">${defs}${group}</svg>`;

const ICON = `<html><body style="margin:0">${art}</body></html>`;
// Text sits well inside the edges: Play crops and overlays a play button on some layouts.
const BANNER = `<html><body style="margin:0;font-family:'Nunito','Avenir Next','Segoe UI',system-ui,sans-serif">
<div style="position:relative;width:1024px;height:500px;overflow:hidden;background:linear-gradient(#D6F1FF,#86D4FF)">
  <svg width="1024" height="500" style="position:absolute;left:0;top:0"><path d="M0 430 Q512 395 1024 430 L1024 500 L0 500 Z" fill="#63C96B"/></svg>
  <div style="position:absolute;left:96px;top:46px;height:420px">${character}</div>
  <div style="position:absolute;left:430px;top:150px;width:520px;color:#2A2350">
    <div style="font-size:76px;font-weight:900;letter-spacing:-1.5px;line-height:1">Note Garden</div>
    <div style="font-size:31px;font-weight:700;margin-top:18px;line-height:1.25;color:#3b3270">Learn to read music,<br>one note at a time.</div>
  </div>
</div></body></html>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: BROWSER });
  const page = await browser.newPage();
  const shots = [
    ['play-icon-512.png', ICON, 512, 512],
    ['play-feature-graphic-1024x500.png', BANNER, 1024, 500],
  ];
  for (const [name, html, w, h] of shots) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(html);
    await page.waitForTimeout(200);
    const file = path.join(OUT, name);
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: w, height: h } });
    console.log('OK ', file);
  }
  await browser.close();
})();
