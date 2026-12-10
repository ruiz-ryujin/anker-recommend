// 接客ナビのホーム画面アイコンと iOS 起動画像（白×青）を作り、index.html にアイコンSVGと起動画像のタグを差し込む。
// 使い方: . ~/workspace/anker-quiz/build/wk-env.sh; node scripts/make-icons.cjs
// 形：青の角丸に白い吹き出し（接客）＋中にチェック。クイズ（店頭ドリル）の電池マークとはホーム画面で見分けがつく形にした。
// 端末サイズの出典: design-study/round2-anker/tools/ref/ の pwa-asset-generator 8.1.7 同梱データ（クイズと同じ）。
const fs = require('fs'), path = require('path');
const { webkit } = require('/home/hatch/workspace/anker-quiz/build/tools/node_modules/playwright');
const APP = path.resolve(__dirname, '..');
const PUB = path.join(APP, 'public');
const SIZES = JSON.parse(fs.readFileSync('/home/hatch/workspace/design-study/round2-anker/tools/ref/apple-splash-sizes-pwa-asset-generator-8.1.7.json', 'utf8'));
const BLUE = '#1262E0', INK = '#0F1B2D', MUTED = '#4E5D70';

// 512 グリッド。maskable の安全域（中心から半径 204.8）に収まる：吹き出しの外形 x104〜408, y128〜406
const mark = (fg = '#fff') =>
  `<path d="M150 128h212a46 46 0 0 1 46 46v128a46 46 0 0 1-46 46H246l-78 58v-58h-18a46 46 0 0 1-46-46V174a46 46 0 0 1 46-46z" fill="none" stroke="${fg}" stroke-width="28" stroke-linejoin="round"/>`
  + `<path d="M190 240l44 42 90-90" fill="none" stroke="${fg}" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>`;
const iconSvg = ({ rounded }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="${BLUE}"/>${mark()}</svg>`;

const fontCss = `
@import url("file://${APP}/node_modules/@fontsource-variable/noto-sans-jp/index.css");
html,body{margin:0;background:#fff}
body{font-family:"Noto Sans JP Variable",sans-serif}`;
function splashHtml(wPt, hPt) {
  const icon = Math.round(Math.min(wPt, hPt) * 0.26);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontCss}
  .wrap{position:fixed;inset:0;display:grid;place-items:center}
  .c{display:grid;justify-items:center;gap:${Math.round(icon * 0.2)}px;transform:translateY(-4%)}
  .i{width:${icon}px;height:${icon}px}
  .n{font-weight:700;font-size:${Math.round(icon * 0.24)}px;letter-spacing:.06em;color:${INK};font-feature-settings:"palt"}
  .f{position:fixed;left:0;right:0;bottom:${Math.round(hPt * 0.06)}px;text-align:center;font-size:12px;color:${MUTED};letter-spacing:.04em}
  </style></head><body><div class="wrap"><div class="c"><div class="i">${iconSvg({ rounded: true })}</div><div class="n">接客ナビ</div></div></div><div class="f">非公式・店頭スタッフ向け</div></body></html>`;
}

(async () => {
  fs.mkdirSync(path.join(PUB, 'splash'), { recursive: true });
  fs.writeFileSync(path.join(PUB, 'icon.svg'), iconSvg({ rounded: true }));
  const b = await webkit.launch();
  const shot = async (html, w, h, scale, file) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
    const p = await ctx.newPage();
    await p.setContent(html, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(120);
    await p.screenshot({ path: file, omitBackground: true });
    await ctx.close();
  };
  const page = (svg, px) => `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block;width:${px}px;height:${px}px}</style></head><body>${svg}</body></html>`;
  for (const px of [192, 512]) await shot(page(iconSvg({ rounded: true }), px), px, px, 1, path.join(PUB, `icon-${px}.png`));
  for (const px of [192, 512]) await shot(page(iconSvg({ rounded: false }), px), px, px, 1, path.join(PUB, `icon-maskable-${px}.png`));
  await shot(page(iconSvg({ rounded: false }), 180), 180, 180, 1, path.join(PUB, 'apple-touch-icon.png'));
  await shot(page(iconSvg({ rounded: true }), 32), 32, 32, 1, path.join(PUB, 'favicon-32.png'));
  const seen = new Set(); const links = [];
  for (const d of SIZES) {
    const { width: W, height: H } = d.portrait; const S = d.scaleFactor;
    const key = `${W}x${H}`; if (seen.has(key)) continue; seen.add(key);
    const wPt = W / S, hPt = H / S;
    const file = `apple-splash-${W}-${H}.png`;
    await shot(splashHtml(wPt, hPt), wPt, hPt, S, path.join(PUB, 'splash', file));
    links.push(`<link rel="apple-touch-startup-image" href="./splash/${file}" media="(device-width: ${wPt}px) and (device-height: ${hPt}px) and (-webkit-device-pixel-ratio: ${S}) and (orientation: portrait)" />`);
  }
  await b.close();
  // index.html に差し込む（目印のコメントを置き換える。2回目以降は前回の差し込みを置き換える）
  const ih = path.join(APP, 'index.html');
  let html = fs.readFileSync(ih, 'utf8');
  html = html.replace(/<!--SPLASH-->[\s\S]*?<!--\/SPLASH-->|<!--SPLASH-->/, `<!--SPLASH-->\n    ${links.join('\n    ')}\n    <!--/SPLASH-->`);
  html = html.replace(/<!--ICON-->[\s\S]*?<!--\/ICON-->|<!--ICON-->/, `<!--ICON-->${iconSvg({ rounded: true })}<!--/ICON-->`);
  fs.writeFileSync(ih, html);
  console.log('icons + splash', seen.size);
})();
