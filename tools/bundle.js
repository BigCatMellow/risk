// Packs the game into one self-contained file: dist/risk.html
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const pack = async (entry, options) => (await build({ entryPoints: [entry], bundle: true, minify: true, write: false, ...options })).outputFiles[0].text;
const js = await pack('src/main.js', { format: 'iife' });
const css = await pack('styles.css', { loader: { '.woff2': 'dataurl' } });
const html = readFileSync('index.html', 'utf8')
  .replace(/<link rel="(manifest|icon)".*\n/g, '')
  .replace('<title>Risk</title>', '<title>Risk</title>\n<meta name="claude:search" content="A turn-based world conquest board game against computer players. Three games: Crowns, a quick race for points, Conquest, about sweeping and holding ground, and Strategy, about joining your lands and cutting rivals in two. Tap to place armies and attack with dice on a simple colourful world map. Made for a phone held sideways. Classic Risk, strategy, war game.">')
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="src/main.js"></script>', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/risk.html', html);
console.log(`dist/risk.html ${(html.length / 1024).toFixed(0)} KB`);
