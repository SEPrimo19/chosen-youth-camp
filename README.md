# Teens Camp “Chosen Youth” — invitation website

A one-page invitation for **Teens Camp “Chosen Youth”**, hosted by San Isidro
Nazarene Discipleship International (NDI) at **San Isidro Church of the
Nazarene**, **December 22–23, 2026** (arrival 7:00–7:30 AM).

It is a fast static site (Vite + vanilla JavaScript) with a real-time 3D night
sky made with three.js: twinkling stars, shooting stars, a floating golden
cross, fireflies, and a campfire with pine trees at the bottom of the page.
All text is normal HTML, so the page still works (with a CSS star background)
on phones that can't run 3D, and it honors “reduce motion” settings.

## Edit the event

| What | Where |
| --- | --- |
| Contact buttons (phone, Messenger, Facebook, registration link, note) | `src/config.js` → `CONTACT` |
| Start / end time used by the countdown and calendar file | `src/config.js` → `EVENT` |
| Program (both days) | `src/data/program.js` |
| Youth highlights carousel (photos, tags, captions, alt text) | `src/data/highlights.js` |
| Page text (verse, details cards, footer) and meta tags | `index.html` |
| Colors and fonts | top of `src/styles.css` (`:root`) |

**Contact buttons appear only for values you fill in.** With everything empty,
the page shows “Ask a youth leader at San Isidro Church of the Nazarene for how
to join.” Example:

```js
export const CONTACT = {
  phone: '0917 000 0000',
  messengerUrl: 'https://m.me/yourpage',
  facebookUrl: '',
  registerUrl: 'https://forms.gle/xxxx',
  note: 'Registration closes December 15.'
};
```

**Program rows** use 24-hour Philippine time:

```js
{ start: '08:15', end: '08:30', title: 'Words of Welcome', speaker: 'Jean' },
{ start: '12:00', end: '13:00', title: 'Lunch', meal: true },
{ start: '22:00', title: 'Lights Off' } // no end = a single moment
```

`speaker` shows in orange, `detail` in grey, and `meal: true` makes the row
orange. During the camp the current item is highlighted automatically.

### Photos

**Where they come from:** all photos are from the church's own youth
activities (the camp group photo, the close-up, and the "Youth highlights" set
from past camps and youth events). The poster (`public/poster.jpg`, also used
for `public/og.jpg`) is the official camp poster.

**Originals are not in the repository.** The full-size originals live in
`assets-src/` on the organizer's computer only; that folder is listed in
`.gitignore` because the repository is public and the photos show minors. Only
the optimized, web-sized copies in `public/images/` are committed.

`npm run images` rebuilds everything in `public/` from `assets-src/`:

```
assets-src/group.jpg, closeup.jpg      -> public/images/group-*.webp, closeup-*.webp
assets-src/title.png                   -> public/images/title-*.webp (navy panel keyed out)
assets-src/poster-preview.jpg          -> public/poster.jpg, public/og.jpg
assets-src/highlights/*.jpg            -> public/images/highlights/<name>-600.webp, -1000.webp
```

If `assets-src/` is missing it stops with a clear message and changes nothing
(the committed images keep working).

**Change the highlight photos**

1. Put the new `.jpg` files in `assets-src/highlights/` (about 1800 px wide is
   plenty), e.g. `10-worship.jpg`. Delete files you no longer want there.
2. Run `npm run images`.
3. Edit `src/data/highlights.js`: one line per photo with its `file` name
   (without extension), `w`/`h` of the 1000 px version (printed by
   `npm run images`), a `tag` (Worship, Games, Fellowship, Word or Community),
   a short `caption`, and an `alt` description. **Never put names in captions
   or alt text.**
4. Delete old files from `public/images/highlights/` that are no longer listed.

To swap the gallery photos, replace `group.jpg` / `closeup.jpg` in
`assets-src/` with the same names and run `npm run images`.

> **Photo consent:** the photos show minors. Only publish them if their parents
> or guardians have agreed, and don't add names or tags. To take a photo down,
> remove its line from `src/data/highlights.js` (or its `<figure>` in the
> Gallery section of `index.html`) and delete its files in `public/images/`.

## Run it on your computer

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev       # live-reloading dev server → http://localhost:5173
npm run build     # production build into dist/
npm run preview   # serve the build → http://localhost:4173
npm test          # countdown / program-time unit tests
```

### Test the countdown at another time

Add `?now=` with a date and time to the address to pretend it is that moment
(the clock keeps ticking from there):

- Before: `http://localhost:4173/?now=2026-12-20T18:00:00%2B08:00`
- Day 1: `http://localhost:4173/?now=2026-12-22T09:00:00%2B08:00`
- Day 2: `http://localhost:4173/?now=2026-12-23T14:45:00%2B08:00`
- After: `http://localhost:4173/?now=2026-12-23T17:00:00%2B08:00`

(`%2B` is a `+` sign. A plain `+08:00` works too.)

## Put it online

### GitHub

```bash
git init
git add .          # assets-src/ is ignored on purpose
git commit -m "Chosen Youth invitation site"
git branch -M main
git remote add origin https://github.com/<your-account>/<repo-name>.git
git push -u origin main
```

### Vercel

1. Sign in at [vercel.com](https://vercel.com) and choose **Add New → Project**.
2. Import the GitHub repository. Vercel detects Vite (build `npm run build`,
   output `dist`, both also set in `vercel.json`).
3. Click **Deploy**.

Or from the command line: `npx vercel` (preview) and `npx vercel --prod`.

`vercel.json` adds security headers (including a strict Content-Security-Policy)
and long-term caching for the hashed files in `/assets/`.

**Link previews (Facebook/Messenger):** the share image needs a full web
address. On Vercel the production domain is filled in automatically at build
time. For another host or a custom domain, build with
`SITE_URL=https://your-domain.example npm run build`. After deploying, paste the
link into the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/)
and click “Scrape Again” to refresh the preview.

## How it's built

```
index.html            all page content (semantic HTML) + meta/Open Graph/JSON-LD
src/main.js           boots the page; lazy-loads the 3D scene after first paint
src/scene.js          three.js night sky, cross, fireflies, campfire, scroll camera
src/countdown.js      3D flip-card countdown, camp status, .ics calendar file
src/program.js        Day 1 | Day 2 tabs and timeline with live highlight
src/gallery.js        tilt cards and the shared accessible lightbox
src/highlights.js     "Youth highlights" 3D coverflow carousel (grid with reduced motion)
src/time.js           time logic (Manila time, ?now= override) — unit-tested
src/config.js         CONTACT and EVENT settings
src/data/program.js   the program
src/data/highlights.js  the highlights photos, tags and captions
src/styles.css        all styles
public/               og.jpg, poster.jpg, favicon.svg, images/ (+ images/highlights/)
scripts/build-images.mjs  makes the optimized images from assets-src/
tests/time.test.js    countdown / program tests (node --test)
```

- The page's text, countdown and program load first (about 8 KB of
  JavaScript, gzipped). The 3D scene (three.js, ~150 KB gzipped) is
  downloaded afterwards, so it never delays the content.
- If WebGL isn't available the page keeps a CSS starry sky and a CSS campfire.
- With “reduce motion” turned on, the countdown doesn't flip, nothing tilts
  or floats, and the 3D scene stays still.
