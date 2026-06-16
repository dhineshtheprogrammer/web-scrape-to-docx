# Web Scraper → DOCX — Chrome Extension Installation Guide

Extract content from any webpage and export it as a formatted Word (.docx) document, directly from your browser — no server required.

---

## Requirements

| Requirement | Details |
|---|---|
| **Google Chrome** | Version 114 or later (required for Side Panel support) |
| **Node.js 18+** | Only needed if you want to build from source |

> This extension uses Chrome's **Side Panel** API. It does **not** work in Firefox, Safari, or older Chrome versions.

---

## Option A — Load the pre-built extension (no build step needed)

The `dist/` folder in this repository is already built and ready to load directly into Chrome. This is the fastest way to get started.

### Step 1 — Download or clone the repository

**Download as ZIP:**
1. Click the green **Code** button on the GitHub repository page.
2. Click **Download ZIP**.
3. Extract the ZIP file to a folder on your computer (e.g. `C:\Projects\web-scraper`).

**Or clone with Git:**
```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
```

### Step 2 — Open Chrome Extensions page

Open a new Chrome tab and navigate to:

```
chrome://extensions
```

Or go to: **Chrome menu (⋮) → Extensions → Manage Extensions**

### Step 3 — Enable Developer Mode

In the top-right corner of the Extensions page, toggle on **Developer mode**.

![Developer mode toggle in top-right corner]

### Step 4 — Load the unpacked extension

1. Click the **Load unpacked** button that appears on the left.
2. In the file picker, navigate to the folder where you extracted/cloned the repo.
3. Open the `extension` folder, then select the **`dist`** subfolder.

   ```
   web-scraper/
   └── extension/
       └── dist/          ← select THIS folder
           ├── manifest.json
           ├── background.js
           ├── sidepanel.html
           ├── assets/
           └── content/
   ```

4. Click **Select Folder**.

### Step 5 — Confirm installation

The extension **"Web Scraper → DOCX"** will appear on the Extensions page with a blue toggle indicating it is enabled.

You will also see a puzzle-piece icon in the Chrome toolbar. Click it and pin **Web Scraper → DOCX** to keep it visible.

---

## Option B — Build from source (for developers)

Follow this path if you want to modify the extension code before loading it.

### Step 1 — Install dependencies

```bash
cd extension
npm install
```

### Step 2 — Build the extension

```bash
npm run build
```

This compiles the React UI and copies all required files into the `extension/dist/` folder.

### Step 3 — Load into Chrome

Follow **Option A, Steps 2–5** above, loading the `extension/dist/` folder.

### Rebuilding after changes

Any time you edit source files under `extension/src/`, `extension/background.js`, or `extension/content/`, run:

```bash
npm run build
```

Then go to `chrome://extensions` and click the **refresh icon** (↺) on the Web Scraper → DOCX card to reload the extension with your changes.

For continuous development, use watch mode:
```bash
npm run dev
```

This automatically rebuilds on every file save. You still need to manually click the refresh icon in `chrome://extensions` after each rebuild.

---

## Using the extension

### Opening the side panel

Click the **Web Scraper → DOCX** icon in the Chrome toolbar. A side panel slides open on the right side of your browser window.

> If you don't see the icon: click the puzzle-piece icon (🧩) in the toolbar, find **Web Scraper → DOCX**, and click the pin icon next to it.

### Step-by-step workflow

**1. Navigate to any webpage**

Browse to the page you want to extract content from in the normal Chrome tab. The side panel shows the current tab's URL automatically.

> The extension works on `http://` and `https://` pages. It cannot inject into Chrome's own pages (`chrome://`, `chrome-extension://`), the New Tab page, or the Chrome Web Store.

---

**2. Select an element**

You have two options:

**Option A — Visual picker (recommended)**
1. Click **Pick element** in the side panel.
2. Move your mouse over the page — a **blue highlight** appears over each element as you hover.
3. Click the element you want to extract.
4. The selector is automatically filled into the selector field in the side panel.

Press **Esc** at any time to cancel picking.

**Option B — Type a CSS selector**

Type a selector manually into the selector input field, for example:

| Selector | What it targets |
|---|---|
| `#main-content` | Element with id `main-content` |
| `.article-body` | Element with class `article-body` |
| `article` | The `<article>` tag |
| `main > div.content` | A `div.content` directly inside `<main>` |

---

**3. Extract**

Click **Extract**. The extension will:
- Walk the DOM of the selected element.
- Capture text with full formatting (bold, italic, headings, lists, tables, colors, fonts).
- Download images from the page using your current browser session (so authenticated images work too).
- Add the result to the **Session list** in the side panel.

You can repeat this process — navigate to different pages, pick different elements — and all extractions accumulate in the session list.

---

**4. Export to DOCX**

1. In the **Session list**, check the boxes next to the items you want to export.
2. Choose an export mode:
   - **Combine into one .docx** — all selected items merged into a single Word document.
   - **Export as separate .docx files** — one `.docx` per extraction.
3. Click **Export selected**.
4. A **Save As** dialog opens for each file (Chrome supports the native file picker). Choose where to save it.

---

## What gets exported

| Content | Word output |
|---|---|
| `<h1>` – `<h6>` headings | Word Heading 1–6 styles |
| Bold, italic, underline, strikethrough | Character formatting |
| Font family, font size, color | Preserved inline |
| Text alignment | Paragraph alignment |
| Hyperlinks (`<a>`) | Clickable links in the document |
| Bullet lists (`<ul>`) | Bulleted list, up to 4 nesting levels |
| Numbered lists (`<ol>`) | Numbered list, up to 4 nesting levels |
| Tables | Word table with header rows, colspan, rowspan |
| PNG / JPG / GIF / BMP images | Embedded inline, max 600 px wide |
| WebP / SVG / AVIF images | Placeholder text `[Image: alt text]` |

---

## Troubleshooting

**The side panel doesn't open**
Make sure you are on Chrome 114 or later. Go to `chrome://settings/help` to check your version and update if needed.

**"Cannot extract from this page" message**
The extension cannot run on Chrome internal pages (`chrome://`, `chrome-extension://`), the New Tab page, or the Chrome Web Store. Navigate to any normal `http://` or `https://` website.

**Picker highlights nothing**
Some pages block script injection or use very aggressive CSP headers. Try typing a CSS selector manually instead. You can find the right selector by right-clicking the element on the page, choosing **Inspect**, and reading the element's id or class in DevTools.

**Images are missing from the exported file**
- WebP, SVG, and AVIF images are not supported by the DOCX format and become placeholder text.
- Some images protected by hotlinking or signed URLs may fail to download even within an authenticated session.

**Extractions disappeared after closing Chrome**
Session data is stored in the extension's **service worker memory** and is cleared when the service worker becomes inactive (typically after a few minutes of inactivity or when Chrome is closed). Export your extractions before closing the browser.

**The Load unpacked button is missing**
Developer mode must be turned on. Go to `chrome://extensions` and enable the **Developer mode** toggle in the top-right corner.

**Changes to source files are not reflected**
After rebuilding (`npm run build`), go to `chrome://extensions` and click the **refresh icon (↺)** on the extension card. Then reload any open tabs you are testing on.

---

## Permissions explained

The extension requests the following permissions:

| Permission | Why it is needed |
|---|---|
| `activeTab` | Access the current tab to read its URL and title |
| `scripting` | Inject the element picker and content extractor into the page |
| `tabs` | Detect when you navigate to a new tab or URL |
| `sidePanel` | Open the control panel as a Chrome side panel |
| `host_permissions: <all_urls>` | Allow extraction on any `http`/`https` website |

No data is sent to any server. All processing happens locally in your browser.

---

## Uninstalling

1. Go to `chrome://extensions`.
2. Find **Web Scraper → DOCX**.
3. Click **Remove**, then confirm.
