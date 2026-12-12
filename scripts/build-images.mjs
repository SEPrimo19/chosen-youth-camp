// Generates optimized images in public/ from the originals in assets-src/.
// Run with: npm run images   (only needed when the source images change)
import sharp from 'sharp';
import { mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => path.join(root, 'assets-src', f);
const out = (f) => path.join(root, 'public', f);

// The original photos are NOT in the public repository (they show minors).
// Without them there is nothing to rebuild — the committed public/images are used as-is.
const REQUIRED = ['group.jpg', 'closeup.jpg', 'title.png', 'poster-preview.jpg'];
const missing = REQUIRED.filter((f) => !existsSync(src(f)));
if (missing.length) {
  console.error(
    `\nCannot build images: ${existsSync(path.join(root, 'assets-src')) ? `missing ${missing.map((f) => `assets-src/${f}`).join(', ')}` : 'the assets-src/ folder is not here'}.\n` +
      'The original photos are kept out of the repository on purpose. The optimized images already in\n' +
      'public/ still work — you only need assets-src/ to change or re-create them (see README, "Photos").\n'
  );
  process.exit(1);
}

await mkdir(out('images'), { recursive: true });

async function photo(name, widths) {
  for (const w of widths) {
    const info = await sharp(src(`${name}.jpg`))
      .rotate()
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 78, effort: 6 })
      .toFile(out(`images/${name}-${w}.webp`));
    console.log(`images/${name}-${w}.webp`, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`);
  }
}

await photo('group', [800, 1400]);
await photo('closeup', [700, 1200]);

// Hero wordmark: key out the navy backing panel so only the white/gold lettering,
// the cross and its glow remain (alpha from the red/green channels — navy has little of either).
async function keyedTitle() {
  const { data, info } = await sharp(src('title.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const smooth = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < data.length; i += 4) {
    const m = Math.max(data[i], data[i + 1]) / 255;
    data[i + 3] = Math.round(data[i + 3] * smooth(0.2, 0.55, m));
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}
const titleKeyed = await keyedTitle();

for (const w of [800, 1400]) {
  const info = await sharp(titleKeyed)
    .resize({ width: w })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(out(`images/title-${w}.webp`));
  console.log(`images/title-${w}.webp`, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`);
}

// Downloadable poster
{
  const info = await sharp(src('poster-preview.jpg'))
    .resize({ width: 1200, withoutEnlargement: true })
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(out('poster.jpg'));
  console.log('poster.jpg', `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`);
}

// Open Graph image 1200x630: blurred poster background + poster card + title
{
  const W = 1200, H = 630;
  const bg = await sharp(src('poster-preview.jpg'))
    .resize(W, H, { fit: 'cover', position: 'top' })
    .blur(28)
    .modulate({ brightness: 0.45, saturation: 1.1 })
    .toBuffer();
  const posterH = 590;
  const poster = await sharp(src('poster-preview.jpg'))
    .resize({ height: posterH })
    .toBuffer();
  const pMeta = await sharp(poster).metadata();
  const title = await sharp(titleKeyed).resize({ width: 640 }).toBuffer();
  const tMeta = await sharp(title).metadata();
  const shade = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#04102e" stop-opacity=".85"/><stop offset=".62" stop-color="#04102e" stop-opacity=".55"/><stop offset="1" stop-color="#04102e" stop-opacity=".2"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <rect x="${W - pMeta.width - 22}" y="${(H - posterH) / 2 - 2}" width="${pMeta.width + 4}" height="${posterH + 4}" rx="6" fill="#f6b932"/>
    </svg>`
  );
  const text = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <style>
        .a{font:700 34px 'Segoe UI',Arial,sans-serif;fill:#ff9a2e;letter-spacing:1px}
        .b{font:600 24px 'Segoe UI',Arial,sans-serif;fill:#ffffff}
        .c{font:700 20px 'Segoe UI',Arial,sans-serif;fill:#ffe08a;letter-spacing:5px}
      </style>
      <text x="48" y="478" class="a">DECEMBER 22–23, 2026</text>
      <text x="48" y="518" class="b">San Isidro Church of the Nazarene</text>
      <text x="48" y="574" class="c">COME • GROW • LIVE YOUR FAITH</text>
    </svg>`
  );
  const info = await sharp(bg)
    .composite([
      { input: shade, left: 0, top: 0 },
      { input: poster, left: W - pMeta.width - 20, top: (H - posterH) / 2 },
      { input: title, left: 24, top: 40 },
      { input: text, left: 0, top: 0 }
    ])
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(out('og.jpg'));
  console.log('og.jpg', `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`, 'title h', tMeta.height);
}

// Highlights carousel: assets-src/highlights/*.jpg -> public/images/highlights/<name>-600|1000.webp
{
  const dir = path.join(root, 'assets-src', 'highlights');
  if (!existsSync(dir)) {
    console.warn('Skipping highlights: assets-src/highlights/ not found.');
  } else {
    await mkdir(out('images/highlights'), { recursive: true });
    let total = 0;
    const files = (await readdir(dir)).filter((f) => /\.jpe?g$/i.test(f)).sort();
    for (const f of files) {
      const name = f.replace(/\.jpe?g$/i, '');
      for (const [w, q] of [[600, 68], [1000, 66]]) {
        const info = await sharp(path.join(dir, f))
          .rotate()
          .resize({ width: w, withoutEnlargement: true })
          .webp({ quality: q, effort: 6 })
          .toFile(out(`images/highlights/${name}-${w}.webp`));
        total += info.size;
        console.log(`images/highlights/${name}-${w}.webp`, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`);
      }
    }
    console.log(`highlights total: ${(total / 1024).toFixed(0)} KB (${files.length} photos)`);
  }
}
