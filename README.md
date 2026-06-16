# Web Scraper → DOCX

Extract content from any webpage and export it as a formatted Word (.docx) document — preserving headings, bold/italic text, lists, tables, images, links, font sizes, and colors.

> **Not a Chrome extension.** This is a local app that runs on your machine. It opens its own Chromium browser window (via Playwright) for scraping, while you control it from a web UI at `http://localhost:5173`.

---

## Features

- Visual **point-and-click element picker** — no CSS knowledge required
- Captures **rich formatting**: headings, bold, italic, underline, strikethrough, font size, font family, color, alignment, hyperlinks
- Exports **lists** (bulleted and numbered, up to 4 nesting levels)
- Exports **tables** with header rows, colspan, and rowspan
- Exports **images** inline (PNG, JPG, GIF, BMP)
- Works on **login-protected pages** — log in once in the Chromium window and cookies persist
- **Multi-extract sessions** — scrape multiple elements/pages, then export them all at once, either combined into one document or as separate files

---

## How it works

```
Control panel (localhost:5173)
         │
         ▼
 Node.js server (localhost:4000)
         │
         ▼
 Playwright Chromium window  ←── you browse here
```

The server controls a real, headed Chromium browser. You navigate pages inside that browser, use the control panel to pick elements and trigger extractions, and then export the results.

---

## Prerequisites

| Requirement | Notes |
|---|---|
| **Node.js 18+** | Download from [nodejs.org](https://nodejs.org/) |
| **Chrome or Edge** | Recommended for the control panel (for native Save As dialogs). Firefox/Safari work but files auto-download instead. |

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
cd YOUR_REPO_NAME
```

### 2. Install dependencies

```bash
npm run install:all
```

This installs all packages for the root, server (`Express`, `Playwright`, `docx`), and client (`React`, `Vite`) in one command.

### 3. Download the Chromium browser

```bash
cd server && npx playwright install chromium && cd ..
```

This downloads a dedicated Chromium build (~150 MB) used only by this tool. It will not affect your regular Chrome installation. You only need to do this once.

---

## Starting the app

```bash
npm run dev
```

This starts both the backend server and the React control panel at the same time.

| What | URL |
|---|---|
| **Control panel** (open this in your browser) | `http://localhost:5173` |
| API server | `http://localhost:4000` |

Keep the terminal open while using the app.

---

## Step-by-step usage

### Step 1 — Open a webpage

1. Open `http://localhost:5173` in Chrome or Edge.
2. Type or paste a URL into the URL bar at the top (e.g. `https://en.wikipedia.org/wiki/Web_scraping`).
3. Click **Open**. A separate headed Chromium window will appear and navigate to the page.

**Login-protected pages:** If the site requires a login, log in directly inside the Chromium window. Your session (cookies, local storage) is saved to `server/browser-profile/` and persists across restarts. You only need to log in once.

---

### Step 2 — Select an element to extract

You have two methods:

#### Method A — Visual picker (easiest)

1. Click the **Pick element** button in the control panel.
2. Switch to the Playwright Chromium window.
3. Move your mouse over the page — a **blue highlight** shows the element under your cursor.
4. Click the element you want to extract.
5. The CSS selector is automatically filled into the selector field.

Press **Esc** inside the Chromium window to cancel picking.

#### Method B — Type a CSS selector

Type a CSS selector directly into the input field:

| Example selector | What it targets |
|---|---|
| `#main-content` | Element with id `main-content` |
| `.article-body` | Element with class `article-body` |
| `article` | First `<article>` tag |
| `main > div.content` | `div.content` that is a direct child of `<main>` |

---

### Step 3 — Extract the content

Click **Extract**. The server will:

1. Walk the DOM of the selected element.
2. Download all images (using the same authenticated session as the browser).
3. Store the result in your session.

The extraction appears as a card in the **Session list** below the controls, showing the selector and a text preview.

Repeat steps 1–3 as many times as you like, across different pages and selectors. All extractions accumulate in the session list.

---

### Step 4 — Export to DOCX

1. **Select items** — tick the checkboxes next to the extractions you want to export. Use **Select all** / **Clear selection** if available.
2. **Choose export mode**:
   - **Combine into one .docx** — all selected items are merged into a single Word document, separated by page breaks.
   - **Export as separate .docx files** — each extraction becomes its own `.docx` file.
3. Click **Export selected**.
4. A native **Save As** dialog opens for each file (Chrome/Edge). In other browsers, files download automatically to your Downloads folder.

---

## What gets exported

| Content | Word output |
|---|---|
| `<h1>` – `<h6>` headings | Word Heading 1–6 styles |
| Bold, italic, underline, strikethrough | Inline character formatting |
| Font family, font size, color | Preserved as-is in the document |
| Text alignment (left/center/right/justify) | Paragraph alignment |
| `<a>` hyperlinks | Clickable hyperlinks |
| Bullet lists (`<ul>`) | Bulleted list, up to 4 nesting levels |
| Numbered lists (`<ol>`) | Numbered list, up to 4 nesting levels |
| Tables | Word table with header row support, colspan, rowspan |
| PNG / JPG / GIF / BMP images | Embedded inline, max 600 px wide |
| WebP / SVG / AVIF images | Placeholder text `[Image: alt text]` |

---

## Known limitations

- **No `<iframe>` content** — content inside iframes is not accessible to the extractor.
- **Dynamic/lazy-loaded content** — let the page finish loading inside the Chromium window before extracting. There is no automatic wait for JavaScript-rendered content.
- **WebP/SVG/AVIF images** — the `.docx` format does not support these; they become placeholder text.
- **Session is in-memory** — restarting the server clears all extractions. Export before restarting.
- **One browser at a time** — only one Playwright Chromium window is open at a time; opening a new URL reuses it.
- **Picker selectors can be brittle** on sites with randomized class names (e.g. CSS Modules hash suffixes). Use the manual selector field as an override in those cases.
- **`::before`/`::after` pseudo-element content**, letter-spacing, line-height, and background colors are not exported.
- **`white-space: pre`** content is not specially handled; whitespace collapses per normal HTML rules.

---

## Project structure

```
web-scraper/
├── client/                  # React + Vite control panel (port 5173)
│   └── src/
│       ├── components/      # UrlBar, SelectorPanel, ExtractButton, SessionList, ExportPanel
│       ├── context/         # AppContext.jsx — global state (useReducer)
│       └── api/             # http.js (fetch wrapper), socket.js (Socket.IO client)
│
├── server/                  # Express + Playwright backend (port 4000)
│   ├── browser-profile/     # Persistent Chromium profile (gitignored — keeps logins)
│   └── src/
│       ├── browserManager.js        # Singleton Playwright browser/context
│       ├── picker/                  # Visual picker injection and Socket.IO events
│       ├── extraction/              # DOM walker (extractionScript.js) + image downloader
│       ├── docx/                    # DOCX builder (blockMappers, runMapper, numbering)
│       ├── routes/                  # /api/session, /api/picker, /api/extract, /api/export
│       └── store/sessionStore.js    # In-memory Map of extraction results
│
├── package.json             # Root scripts: dev, install:all
└── README.md
```

---

## Troubleshooting

**The Chromium window does not open**
Make sure you ran `npx playwright install chromium` inside the `server/` folder. Re-run it if unsure.

**"Browser already open" or status indicator is wrong**
Restart the server (`Ctrl+C` in the terminal, then `npm run dev`) and click **Open** again in the control panel.

**Picker highlights nothing / selector is wrong**
Some sites use dynamic class names. Switch to the manual selector field and inspect the element using your browser's DevTools on the same page to find a stable selector.

**Images are missing from the exported document**
- WebP/SVG/AVIF images are not supported — they become placeholder text.
- Some images with hotlink protection or signed URLs may fail to download.

**Port conflict: `EADDRINUSE :4000` or `:5173`**
Another process is using that port. Find and stop it, or change `PORT` in `server/src/index.js` and the `proxy` target in `client/vite.config.js`.

**Extractions disappeared**
The session is in-memory. If the server restarted (e.g. you edited a file in `server/src/`), the session was cleared. Always export before making server-side edits.

**Export downloads instead of showing Save As**
The native Save As dialog requires the [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API), which is only available in Chrome and Edge. In Firefox or Safari, files will auto-download to your Downloads folder instead.

---

## Development

The server runs with `node --watch-path=src`, so it **automatically restarts when you edit files under `server/src/`**. After a restart the Playwright browser connection is reset — click **Open** again in the control panel before continuing.

To reset your login sessions, delete `server/browser-profile/` and restart.

---

## License

MIT
