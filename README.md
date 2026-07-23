# ፊልጵስዩስ — የ40 ቀናት ጥናት (Telegram Mini App)

4 files, no build step: `index.html`, `style.css`, `data.js`, `app.js`.

## Why it will work for everyone you share it with
Progress is saved per-person automatically via Telegram's `CloudStorage` API —
each user who opens the mini app gets their own private save data tied to
their own Telegram account. You don't need a database or server for this part.

## 1. Host the 4 files somewhere public over HTTPS
Telegram requires an HTTPS URL (not a raw `file://` path). Easiest free options:

- **GitHub Pages** — push these 4 files to a repo, enable Pages in repo Settings,
  you'll get a URL like `https://yourname.github.io/philippians-study/`.
- **Netlify / Vercel** — drag-and-drop the folder in their dashboard, get an
  instant HTTPS URL.

Any static host works — the app has no backend.

## 2. Register the Mini App with BotFather
1. Open **@BotFather** in Telegram.
2. If you don't have a bot yet: `/newbot` and follow the prompts.
3. Run `/mybots` → select your bot → **Bot Settings** → **Menu Button** →
   **Configure Menu Button** → paste your hosted URL (e.g.
   `https://yourname.github.io/philippians-study/`).
   - This makes a persistent "Open" button next to the message box in your bot's chat.
4. (Optional, for a shareable direct link) Use `/newapp` under the same bot to
   register it as a full Mini App with its own name/icon — BotFather will give
   you a `t.me/yourbot/appname` link you can send directly to anyone.

## 3. Share it
Send people the `t.me/yourbot` link (or the `/newapp` link). When they tap it
inside Telegram, the app opens full-screen and their notes save under their
own account automatically — no login step needed.

## Notes / things you may want to adjust
- The content covers all 4 chapters of Philippians (`data.js`), spread over
  10 days per chapter = 40 days total, matching the app's existing structure.
- If you preview `index.html` directly in a normal desktop browser (outside
  Telegram), it still works, but falls back to in-memory storage that clears
  when the tab closes — this is expected and handled already in `app.js`.
- Colors/fonts adapt to each user's Telegram theme (light/dark) automatically
  via `--tg-theme-*` variables, with a warm ink-and-gold fallback if opened
  outside Telegram.
