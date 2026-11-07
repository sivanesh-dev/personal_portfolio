# Portfolio admin (local lock + manual export)

A hosted editor for every section of the portfolio.

- **Admin URL:** `https://sivanesh-dev.github.io/personal_portfolio/admin/`
- **Public site:** `https://sivanesh-dev.github.io/personal_portfolio/`
- **Username:** `sivanesh-dev`
- **Password:** the one configured in `admin/admin.js` (`PASSWORD_HASH`)

The admin is not linked from the public portfolio and is marked
`noindex, nofollow`.

> **Important:** this is a *local lock*, not real authentication. The password
> check runs in the browser, so anyone who reads the page source can bypass it.
> The admin also has **no permission to write to GitHub**. You edit here, then
> export two files and upload them to the repository yourself.

If you want a genuinely private admin that saves automatically, you need a
server-side component (for example a Cloudflare Worker that holds a GitHub token
as a secret). The constraints are explained below.

---

## Signing in

Open the admin URL and enter:

- **Username:** `sivanesh-dev`
- **Password:** the admin password

Tick **Keep me signed in on this device** to stay unlocked after a browser
restart. Only a small "unlocked" flag is stored — never the password.

Because the password is verified with SHA-256 in the browser, the page must be
served over `https://` or `http://localhost`. Opening `admin/index.html`
directly from disk may block the crypto API.

### Changing the password

1. Generate a SHA-256 hash of the new password. In a browser console:

   ```js
   crypto.subtle.digest('SHA-256', new TextEncoder().encode('new-password'))
     .then((b) => console.log(
       [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
     ));
   ```

   Or with Node:

   ```bash
   node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" 'new-password'
   ```

2. Replace the `PASSWORD_HASH` value near the top of `admin/admin.js`.
3. Export/commit the updated `admin/admin.js`, or edit it directly on GitHub.

Changing the hash does **not** make the lock secure: the check is still
client-side and can be skipped by anyone who understands JavaScript.

---

## Editing content

| Tab | Controls |
| --- | --- |
| **Profile** | Eyebrow, name, role, bio, CV link, portrait |
| **Skills** | Add/remove/reorder groups and skills, icon path or URL per skill |
| **Projects** | Heading/subtitle, GitHub username, show all repos or hand-pick and order them |
| **Experience** | Job title, company, location, dates, current role, description |
| **Education** | Degree, field, institution, dates, in-progress flag, description |
| **Contact** | Email, phone, social links (label, Font Awesome icon class, URL) |

Experience and Education stay hidden on the public site until at least one
entry exists. Use the ↑ / ↓ buttons to reorder entries and the bin icon to
delete.

### Photos

The portrait you choose is resized to at most `800px` and embedded directly in
`content.json` as a data URL. That means there is no separate image upload — the
two exported files contain everything. If you prefer to keep the JSON small,
upload an image to the repository yourself and put its path (for example
`images/developer.jpg`) in **Image path or URL**.

---

## Publishing changes (manual)

1. Click **Export files** at the bottom of the admin.
2. In the dialog, either:
   - click **Download both files**, or
   - use **Copy** on each file, or
   - click **Edit on GitHub** for each file.
3. Replace the contents of:
   - `data/content.json`
   - `data/content.js`
4. Commit to `main`.

If you use the GitHub web editor, the links in the export dialog open the right
file directly. Select everything (`Ctrl/Cmd + A`), paste the new contents, and
commit.

If you cloned the repository locally, replace the two files in `data/` and run:

```bash
git add data/content.json data/content.js
git commit -m "Update portfolio content"
git push
```

GitHub Pages then redeploys automatically — usually within a minute. There is no
"Saved to GitHub" button because the browser has no credentials to do that.

---

## Security model (read this)

GitHub Pages only serves static files. There is no server to check a password or
hold a secret. This admin therefore provides:

- a **casual lock** that keeps the editor out of casual view;
- **no repository write access** — publishing is always a manual step;
- **no stored GitHub token** and no secret in the code.

It does **not** provide:

- real access control — the password/hash is in the public source and the check
  can be bypassed;
- privacy of the data inside the admin — everything it edits is already public
  in `content.json`;
- automatic saving.

Do not reuse an important password here. If you later want a real
username/password screen plus automatic saving, run a small proxy on a service
such as Cloudflare Workers, Netlify Functions, or Vercel Functions. The proxy
keeps the GitHub token server-side; the browser only sees an authenticated
session. That is the only honest way to get both properties on top of a static
site.

### Why not put the password/token directly in the page?

Because everything in the page is public. A plain password can be read
immediately; a GitHub token embedded in the page would let any visitor edit or
delete the repository. This setup deliberately avoids both.

---

## Local preview

From the repository root:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

- Public site: <http://localhost:8000/>
- Admin: <http://localhost:8000/admin/>

The admin fetches `../data/content.json`, so it needs the local server (or the
hosted GitHub Pages URL). Opening it from `file://` is not supported.

## Editing files by hand

If you edit `data/content.json` directly, regenerate the `file://` fallback:

```bash
node scripts/build-content.js
```

To refresh the bundled repository snapshot used by `repos-data.js` on
`file://`:

```bash
node scripts/update-repos.js
```

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Content could not be loaded` | Use the GitHub Pages URL or run the local server; `file://` is blocked. |
| `Incorrect username or password` | Check the password. To reset it, change `PASSWORD_HASH`. |
| Password check says it needs a secure page | Open the `https://` or `localhost` URL. |
| Copy button does not work | Use **Download** instead, or select the text manually. |
| GitHub web editor struggles with a large file | Keep the embedded photo small, or use a local clone and `git push`. |
| Changes not live yet | Check that both files were committed, then wait for the Pages deployment. |
| Projects list empty or rate-limited | GitHub allows 60 unauthenticated API calls per hour; wait and press **Refresh**. |
