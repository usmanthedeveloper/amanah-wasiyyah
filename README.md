# Amanah: final wishes, kept private

A website for recording final wishes from an Islamic perspective: who to inform, janazah wishes, religious obligations, debts, wasiyyah, assets, digital accounts, and personal messages.

## Privacy model

- **No backend, no database, no accounts.** The site is three static files (`index.html`, `app.js`, `styles.css`).
- **Auto-save:** every change is kept as a draft in the browser's `localStorage` (key `amanah.draft.v1`), on that device only. It is never sent anywhere. It stays until the user clicks **Wipe** or clears browser data. The draft is not encrypted, so the UI recommends wiping on shared computers.
- **Wipe** warns if there are changes not yet saved to a file, and offers **Save file, then wipe**.
- **The page cannot make network requests.** The Content-Security-Policy in `index.html` sets `default-src 'none'`, so the browser itself blocks any attempt to send data anywhere.
- **Save file** creates one `.amanah.html` file: a small web page with the data in a `<script type="application/json" id="amanah-data">` block. It opens in any browser, including phone previews and WhatsApp.
  - **Built-in reader:** the file contains a small reader script (`amanahReader` in `app.js`, copied in as source). With the passphrase it decrypts and shows everything read-only, with print and contacts download, offline and even if the website no longer exists. The file's CSP allows only that exact script (by SHA-256 hash) and blocks all network access. Where scripts don't run (e.g. iPhone previews), the page still shows the button and steps below.
  - Protected files get an **Open in Amanah** button linking to `https://<site>/#open=<base64url encrypted file>`. The part after `#` is never sent to the server, and the site removes it from the address bar on arrival. Links over ~1.5 MB fall back to "open the site and choose this file".
  - Unprotected files get the fallback steps only, never a link containing the data.
  - Older plain-JSON `.amanah` files still open.
- The user chooses:
  - **Protect with a passphrase** (default, recommended): `"encrypted": true`, data encrypted with PBKDF2-SHA256 (600,000 iterations) → AES-256-GCM via the browser's Web Crypto API.
  - **Don't protect**: `"encrypted": false`, data stored as readable JSON.
- Users keep the file wherever they like (Google Drive, Dropbox, USB, email).
- **Open my file** detects which kind of file it is and asks for a passphrase only when needed. A wrong passphrase is rejected, and a lost passphrase cannot be recovered.
- **Importing contacts** into "People to inform" happens on the device:
  - **Pick from my phone contacts** uses the browser's Contact Picker API (Chrome on Android). The user picks specific contacts and only those reach the page. The button only appears where the API exists.
  - **Import from contacts file & choose who to add** reads a vCard export (iPhone, Android, Google Contacts) in the browser. The user ticks which people to add, and duplicates are skipped.
- Print / PDF uses the browser's print dialog and produces a plain, unencrypted copy (the user is warned).

## Run locally

Web Crypto requires `https://` or `localhost`:

```
python serve.py
```

(`serve.py` is a tiny static server that disables browser caching, so edits show up on refresh.)

Then open http://localhost:8000.

## Hosting

Any static host works: GitHub Pages, Cloudflare Pages, Netlify. Upload the three files. Keep analytics and third-party scripts off the site.
