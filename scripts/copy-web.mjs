import { cp, mkdir, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';

const root = process.cwd();
const out = join(root, 'www');
await mkdir(out, { recursive: true });
const allowed = new Set(['.html', '.js', '.css', '.webmanifest', '.json', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.ico', '.woff', '.woff2', '.ttf']);
const skip = new Set(['node_modules', '.git', '.github', 'android', 'www', 'scripts']);
async function copyTree(src, dest) {
  for (const entry of await readdir(src, { withFileTypes: true })) {
    if (skip.has(entry.name) && src === root) continue;
    const from = join(src, entry.name), to = join(dest, entry.name);
    if (entry.isDirectory()) {
      await mkdir(to, { recursive: true });
      await copyTree(from, to);
    } else if (allowed.has(extname(entry.name).toLowerCase()) || entry.name === 'CNAME') {
      await cp(from, to);
    }
  }
}
await copyTree(root, out);
console.log('Copied ZIPMM web app into www/');
