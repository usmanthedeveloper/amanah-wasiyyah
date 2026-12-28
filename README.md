# Amanah: final wishes, kept private

A website for recording final wishes from an Islamic perspective: who to inform, janazah wishes, religious obligations, debts, wasiyyah, assets, digital accounts, and personal messages.

## Privacy model

- **No backend, no database, no accounts.** The site is three static files (`index.html`, `app.js`, `styles.css`).
- **Auto-save:** every change is kept as a draft in the browser's `localStorage` (key `amanah.draft.v1`), on that device only. It is never sent anywhere. It stays until the user clicks **Clear draft** or clears browser data. The draft is not encrypted, so the UI recommends clearing it on shared computers.
- **Clear draft** never touches saved files, and says so. It warns if there are changes not yet saved to a file, and offers **Save file, then clear**.
- **The page cannot make network requests.** The Content-Security-Policy in `index.html` sets `default-src 'none'`, so the browser itself blocks any attempt to send data anywhere.
- **Save file** creates one `.amanah.html` file: a small web page with the data in a `<script type="application/json" id="amanah-data">` block. It opens in any browser, including phone previews and WhatsApp.
  - **Built-in reader:** the file contains a small reader script (`amanahReader` in `app.js`, copied in as source). With the passphrase it decrypts and shows everything read-only, with print and contacts download, offline and even if the website no longer exists. The file's CSP allows only that exact script (by SHA-256 hash) and blocks all network access. Where scripts don't run (e.g. iPhone previews), the page still shows the button and steps below.
  - Protected files get an **Open in Amanah** button linking to `https://<site>/#open=<base64url encrypted file>`. The part after `#` is never sent to the server, and the site removes it from the address bar on arrival. Links over ~1.5 MB fall back to "open the site and choose this file".
  - Unprotected files get the fallback steps only, never a link containing the data.
  - Older plain-JSON `.amanah` files still open.
- The user chooses:
  - **Protect with a passphrase** (default, recommended): `"encrypted": true`, data encrypted with PBKDF2-SHA256 (600,000 iterations) → AES-256-GCM via the browser's Web Crypto API.
  - **Don't protect**: `"encrypted": false`, data stored as readable JSON.
- **Saving again** starts from how the open file is protected: a protected file offers **Keep the same passphrase** (preselected), a different passphrase, or no protection; an unprotected file starts on **Don't protect**. The passphrase is held in memory only while the document is open. It is never written to the browser draft, so after a reload or going Home it must be typed again.
- **Updating the same file:** in Chrome and Edge on computers, **Save** writes back to the opened file, using the browser's File System Access API and its permission prompt. The file is accessed only on the device.
  - **Save as a new file** makes a separate copy and leaves the opened file and document unchanged.
  - The user is asked first if the file changed on disk since it was opened, or if saving would remove its earlier versions.
  - The link to the file is held in memory only, so after a reload the app asks where to save. Other browsers, and older `.amanah` files, save a new file.
- Users keep the file wherever they like (Google Drive, Dropbox, USB, email).
- **Open my file** detects which kind of file it is and asks for a passphrase only when needed. A wrong passphrase is rejected, and a lost passphrase cannot be recovered.
- **Importing contacts** into "People to inform" happens on the device:
  - **Pick from my phone contacts** uses the browser's Contact Picker API (Chrome on Android). The user picks specific contacts and only those reach the page. The button only appears where the API exists.
  - **Import from contacts file & choose who to add** reads a vCard export (iPhone, Android, Google Contacts) in the browser. The user ticks which people to add, and duplicates are skipped.
- **Version history:** each **Save file** with changes keeps the previously saved version inside the new file (up to 10 earlier versions), encrypted with the rest if the file is protected.
  - **History** lists the versions with what changed, and can view or restore one. Viewing highlights the answers that differ from the document now, or from the version before it. Restoring changes only the draft until the user saves.
  - Deleted information stays readable in earlier versions. Untick **Include version history** when saving to leave them out of that file, or use **Delete earlier versions** to remove them from the document.
  - A kept contacts file is not versioned. The built-in reader shows only the latest version and says how many earlier ones exist.
- Print / PDF uses the browser's print dialog and produces a plain, unencrypted copy (the user is warned). It can include a QR code beside each person to inform (name, phone and email; never for “Do NOT contact”), which adds them to a phone when scanned, and optionally a list of everyone in the kept contacts file. A **contact sheet** (name, number and QR code, four to a row) is added by default, or can be printed on its own, for the people to inform or for everyone; it leaves out anyone marked “Do NOT contact”. The QR codes are generated on the device by code in `app.js`.

## Run locally

Web Crypto requires `https://` or `localhost`:

```
python serve.py
```

(`serve.py` is a tiny static server that disables browser caching, so edits show up on refresh.)

Then open http://localhost:8000.

## Hosting

Any static host works: GitHub Pages, Cloudflare Pages, Netlify. Upload the three files, plus `_headers` if the host supports it (Cloudflare Pages and Netlify do). It makes the server send the security rules too, and stops other sites from showing this one inside their pages. Keep analytics and third-party scripts off the site.

The plan (domain, Cloudflare Pages, visitor numbers without tracking, and settings to switch off) is in [HOSTING.md](HOSTING.md).
