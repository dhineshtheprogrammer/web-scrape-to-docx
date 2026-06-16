# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Install all dependencies (run once from root)
npm run install:all
cd server && npx playwright install chromium && cd ..

# Start both server and client in dev mode
npm run dev          # runs both concurrently; server on :4000, client on :5173

# Start individually
npm run dev --prefix server   # node --watch-path=src src/index.js
npm run dev --prefix client   # vite
```

There is no test suite. Verification is done by running the app and issuing curl requests against `http://localhost:4000`.

### Important dev-mode quirk

`node --watch-path=src` watches only `server/src/` for restarts. Editing any file under `server/src/` restarts the server and wipes all in-memory state (`browserManager`, `sessionStore`). After a restart you must re-open the browser session (`POST /api/session/open`) before testing extraction or picking. Do **not** use the old `node --watch` (without `--watch-path`) — it would watch the entire `server/` tree including `server/browser-profile/`, causing constant spurious restarts as Chromium writes profile data.

## Architecture

Two processes communicate over HTTP + Socket.IO:

```
client (Vite/React, :5173)  ──HTTP──▶  server (Express, :4000)
                            ◀──Socket.IO──  (real-time events)
```

### Server (`server/src/`)

**Singleton browser (`browserManager.js`)** — owns the one persistent Playwright Chromium context (`launchPersistentContext`, profile at `server/browser-profile/`, headed). Exposes `openUrl`, `getPage`, `getContext`, `isOpen`. The `context.on('close')` handler resets state and emits `browser:closed` via Socket.IO. The profile dir persists logins between runs.

**Extraction pipeline:**
1. `routes/extract.js` receives `POST /api/extract { selector }`.
2. `extraction/extractor.js` calls `page.evaluate(extractContent, selector)` with the self-contained `extractionScript.js` function (serialized and injected into the page — it must have zero external references).
3. `extractionScript.js` walks the DOM, producing a `{ blocks, images }` JSON payload using the intermediate schema below.
4. `extraction/imageDownloader.js` fetches each image via `context.request.get()` (shares cookies/auth with the page) → base64.
5. `sessionStore.js` stores the full result in a `Map`; returns a lightweight summary to the client.

**Picker (`picker/`):**
- `pickerController.js` calls `page.exposeFunction` to wire `__reportPickedSelector` / `__reportPickerCancelled` → Socket.IO emits, then `page.evaluate(activatePicker)`.
- `pickerScript.js` is injected into the page: draws a fixed-position highlight overlay on hover, computes a CSS selector on click (prefers `#id`, otherwise `tag.classes:nth-of-type(n)` path), calls the exposed function, self-removes.
- `exposeFunction` is idempotent via the `exposedPage` guard (throws if called twice on the same page object).

**DOCX generation (`docx/`):**
- `buildDocument.js` → entry point: `buildCombinedDoc(items)` / `buildSeparateDocs(items)`.
- `blockMappers.js` → dispatches each `BlockNode` type to a `docx` constructor (`Paragraph`, `Table`, `ImageRun`, etc.).
- `runMapper.js` → maps `RunNode` → `TextRun`(s); splits on embedded `\n` → `break: 1`; wraps links in `ExternalHyperlink`.
- `numberingConfig.js` → `createNumbering()` returns a plain `{ config: [...] }` object (NOT `new Numbering()`), passed as `Document({ numbering: ... })`. Two abstract list refs: `bullet-list` and `ordered-list`, 4 levels each.

Key constraints:
- `Document({ numbering: createNumbering() })` — must pass the plain options object, not a `Numbering` instance (docx v9 wraps it internally).
- Font size: `halfPoints = Math.round(px * 1.5)`.
- Images: only `png/jpg/gif/bmp` supported; `webp`/`svg`/`avif` → placeholder paragraph `[Image: alt]`.
- Image width capped at `MAX_IMAGE_WIDTH_PX = 600`, aspect-ratio preserved.

### Intermediate content schema

Produced by `extractionScript.js`, consumed by `docx/`. All plain JSON-serializable objects:

```js
// BlockNode union
{ type: 'paragraph', alignment, runs: [RunNode] }
{ type: 'heading',   level: 1-6, alignment, runs: [RunNode] }
{ type: 'list',      ordered: bool, items: [{ runs, children: [ListBlock] }] }
{ type: 'table',     rows: [{ cells: [{ blocks, colspan?, rowspan? }], isHeader }] }
{ type: 'image',     imageId, alt }

// RunNode
{ text, bold, italic, underline, strikethrough, color, fontFamily, fontSizePx, link? }

// ImageAsset (after download)
{ id, absoluteUrl, widthPx, heightPx, mimeType, alt, dataBase64 }
```

### Client (`client/src/`)

Single global state managed by `context/AppContext.jsx` (`useReducer`). All state lives there; components only call `dispatch`. Key state fields: `browserOpen`, `pickerActive`, `items[]`, `selectedItemIds (Set)`, `exportMode`, `loading.{opening,extracting,exporting}`, `error`, `notice`.

`api/http.js` — thin `fetch` wrapper (`get`/`post`/`del`), throws on `!res.ok` or `data.ok === false`.  
`api/socket.js` — single `socket.io-client` instance; connected at module load.

Socket.IO events the client handles (in `App.jsx`):
- `picker:selected { selector }` → `PICKER_SELECTOR_RECEIVED`
- `picker:cancelled` → `PICKER_STOP`
- `browser:closed` → `BROWSER_CLOSED`

The on-mount `useEffect` in `App.jsx` syncs `browserOpen` and `items` from the server, so a page refresh after a restart correctly reflects current state.

### Export flow

`POST /api/export { mode, itemIds }` → server builds docx buffer(s) in memory, returns `{ files: [{ filename, dataBase64 }] }`. Client (`ExportPanel.jsx`) decodes each file and calls `window.showSaveFilePicker` (native Save-As, Chrome/Edge only); falls back to `<a download>` auto-download on other browsers.
