# Permission Justifications

These are the exact texts to paste into the Chrome Web Store developer dashboard
under "Permission justifications" during submission.

---

## `activeTab`

> "activeTab is used to access the page the user is currently viewing when they
> click the Extract or Pick Element button. It is only exercised on explicit user
> action — never automatically or in the background."

---

## `scripting`

> "The scripting permission is required to inject two scripts on demand:
> (1) a lightweight element-picker overlay that highlights elements as the user
> hovers over them and reports the selected CSS selector back to the extension,
> and (2) a content extraction script that reads the visible DOM of the selected
> element and returns structured JSON (headings, paragraphs, lists, tables,
> images). Both scripts are injected only when the user explicitly clicks
> 'Pick element' or 'Extract'. No script runs automatically."

---

## `tabs`

> "The tabs permission is used for three narrow purposes:
> (1) reading the active tab's URL and title so they can be included as metadata
> in the exported document and used to generate a default filename,
> (2) listening for tab navigation events so the side panel can update its status
> indicator when the user moves to a new page,
> (3) sending a deactivation message to the picker content script when the user
> cancels element picking.
> The extension does not access any tab's URL or content passively."

---

## `sidePanel`

> "The sidePanel permission is required to register and open the extension's
> user interface inside Chrome's native side panel, so users can interact with
> the extension while keeping the target web page fully visible in the same
> window."

---

## `host_permissions` — `<all_urls>`

> "Broad host access is required because users may want to extract content from
> any website — news articles, documentation, research papers, internal tools,
> or any other http/https page. It is not possible to predict which domains a
> user will browse to, so a site-specific whitelist is not feasible.
>
> Importantly, the extension never accesses any page automatically. Scripts are
> injected only when the user actively clicks 'Extract' or 'Pick element' while
> viewing a specific page. No background fetching, no cross-site tracking, and
> no data is transmitted off the device."

---

## Single-purpose description (required by Google policy)

> "This extension has a single purpose: to extract structured content
> (text, headings, lists, tables, and images) from a user-selected element
> on the current web page and export it as a Microsoft Word (.docx) document."
