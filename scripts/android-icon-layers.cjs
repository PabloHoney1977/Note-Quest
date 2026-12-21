// Renders Note Garden's Android adaptive-icon layers from assets/icon.svg into assets/android/.
// Run from the repo root:  node scripts/android-icon-layers.cjs   then   python3 scripts/android-icons.py
// The character is shrunk to 62% and centred so it stays inside the circle every launcher keeps;
// the grass line is raised so it still shows once the launcher trims the edges.
// Needs Playwright with Chromium (used only to draw the SVG; nothing here ships in the app).
const { chromium } = require('playwright');
const fs = require('fs');
const src = fs.readFileSync('assets/icon.svg', 'utf8');
const defs = src.match(/<defs>[\s\S]*?<\/defs>/)[0];
const group = src.match(/<g filter="url\(#sh\)">[\s\S]*?<\/g>/)[0];
const s = 0.62, tx = 512 - s * 566, ty = 512 - s * 556;
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${defs}${body}</svg>`;
const layers = {
  'icon-background': svg(`<rect width="1024" height="1024" fill="url(#bg)"/><path d="M0 735 Q512 700 1024 735 L1024 1024 L0 1024 Z" fill="#63C96B"/>`),
  'icon-foreground': svg(`<g transform="translate(${tx} ${ty}) scale(${s})">${group}</g>`),
};

(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  for (const [n, s] of Object.entries(layers)) {
    await p.setContent(`<html><body style="margin:0;background:transparent">${s}</body></html>`);
    await p.screenshot({ path: `assets/android/${n}.png`, omitBackground: n === 'icon-foreground', clip: { x: 0, y: 0, width: 1024, height: 1024 } });
  }
  await b.close();
})();
