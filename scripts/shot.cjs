// Screenshot each .card of a gallery HTML file into PNGs:  node scripts/shot.cjs <gallery.html> <outDir> [id,id]
// Dev only: uses a local Playwright install with the system Chrome.
const { chromium } = require('/Users/apple/steven/_local-run/backup-home/node_modules/playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const [file, out, only] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  const p = await b.newPage({ viewport: { width: 760, height: 900 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(file));
  const want = only ? only.split(',') : null;
  for (const c of await p.$$('.card')) {
    const id = await c.getAttribute('id');
    if (want && !want.some((w) => id.startsWith(w + '-'))) continue;
    await c.screenshot({ path: path.join(out, `${id}.png`) });
  }
  await b.close();
  console.log('saved to', out);
})();
