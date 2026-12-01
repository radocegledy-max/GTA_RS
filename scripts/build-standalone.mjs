import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
const jsFiles = [
  'src/textures.js',
  'src/city-data.js',
  'src/audio.js',
  'src/webgl-engine.js',
  'src/game.js',
];
const bundledJs = jsFiles
  .map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(root, f), 'utf8'))
  .join('\n\n');

let out = html.replace(
  '<link rel="stylesheet" href="src/styles.css" />',
  `<style>\n${css}\n</style>`
);

const scriptBlockRegex = /\s*<script src="src\/textures\.js"><\/script>[\s\S]*?<script src="src\/game\.js"><\/script>/;
out = out.replace(scriptBlockRegex, `\n  <script>\n${bundledJs}\n  </script>`);

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const outPath = path.join(root, 'dist/gta_rimavska_sobota.html');
fs.writeFileSync(outPath, out, 'utf8');
console.log('Built standalone bundle:', outPath, 'bytes:', Buffer.byteLength(out, 'utf8'));
