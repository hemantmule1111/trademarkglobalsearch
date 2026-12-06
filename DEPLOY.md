# TMSG website — React + PHP

The site is a React single-page app with a small PHP backend.
**Node.js is only needed on your own computer to build the site. The server needs only PHP.**

## What's where

| Folder | What it is |
|---|---|
| `frontend/` | React source code (Vite). Edit the design and pages here. |
| `backend/` | PHP backend: API, SEO front controller, content data. |
| `deploy/` | **Build output: this is what you upload.** Re-created on every build. |
| `upload/` | Original site images (copied into `deploy/uploads/`). |
| `tools/` | Build/packaging script and the one-time importer used to pull content from the old site. |
| `*.html`, `css/`, `js/`, … | The old HTTrack mirror. No longer used and **not uploaded**. Keep it for reference or delete it. |

## Server requirements

- Linux with Apache (`mod_rewrite` enabled) **or** nginx + PHP-FPM
- PHP 7.4 or newer (8.x recommended). No database and no Composer needed.
- PHP must be able to write to the `data/` and `uploads/` folders.

## Domain root or subfolder: both work

The same build runs at a domain root (`https://example.com/`) or in a subfolder
(`https://wpart.co.in/trademarkglobalsearch/`). `index.php` detects its folder and sets a `<base>` tag.
Nothing needs rebuilding or editing when you move it.

## Linux hosting with Node.js (recommended for www.trademarkglobalsearch.com)

`npm run build` also creates **`deploy-node/`**. It is the complete site served by one Node.js program (`backend-node/app.js`), with no PHP and no database.
It does everything the PHP backend does except the admin panel, which is switched off:
- SEO tags and readable page text
- old-URL 301 redirects
- the contact form, with SMTP or sendmail
- sitemap.xml and robots.txt

Installation (control-panel "Node.js App" or a VPS), settings and post-launch checks are in **`backend-node/README-LINUX.md`**, which is also included in the package.

Every package also contains `content.json`, a public snapshot of the content. If no backend answers `api/content.php` (plain static hosting), the app loads that file instead, so pages still render.

## Windows / IIS hosting (ASP.NET, no PHP)

`npm run build` creates two packages from the same React frontend:

| Folder | Server | Backend |
|---|---|---|
| `deploy/` | Linux (Apache/nginx) | PHP (`backend/`) |
| `deploy-iis/` | Windows IIS | ASP.NET C# (`backend-iis/tmsg.ashx`) |

For Windows hosting, upload **`deploy-iis/`** (packaged as `trademarkglobalsearch-demo-upload.zip`):
- IIS compiles `tmsg.ashx` itself, so no Visual Studio or build step is needed.
  The site needs **ASP.NET 4.x** (.NET Framework 4.5–4.8) and the IIS **URL Rewrite** module, both standard on Windows hosts.
- `web.config` sends the React app's `api/*.php` requests to `tmsg.ashx`, so the frontend is identical on both servers.
- **Config:** copy `app-config.sample.config` to `app-config.config`. Email notifications need the SMTP settings in that file.
- **Private data** is stored as `data/*.config`. IIS never serves `.config` files, and `web.config` blocks `data/` as well.
- Give the website user **write/modify** permission on `data` and `uploads` (control panel → File Manager → Permissions).
- `tmsg.ashx` must keep its UTF-8 BOM, otherwise IIS garbles the Chinese error messages. Edit it only with an editor that preserves UTF-8 with BOM.

## First deployment

1. On your computer, build: `cd frontend && npm install && npm run build`
2. Upload **the contents of `deploy/`** to your web root (e.g. `public_html/`), including the hidden `.htaccess` files.
3. Make the data folders writable by PHP:
   ```sh
   chmod 775 data uploads      # or 777 on shared hosting if 775 doesn't work
   ```
4. Create your config: copy `config.sample.php` to `config.php` and edit it:
   - `site_url`: your domain, e.g. `https://www.trademarkglobalsearch.com`
   - `notify_email`: where new inquiries are emailed (optional; inquiries are always saved in the admin)
   - `mail_from`: a mailbox on your domain
5. Visit `https://your-domain/admin` straight away and create the admin password.
   (Setup is refused until `config.php` exists, so nobody else can claim a fresh install.)
6. **nginx only:** `.htaccess` is ignored. Use the rules in `nginx.conf.example`.

## Updating the site later

Rebuild and upload `deploy/` again. This is safe:
- `config.php` is never in `deploy/`, so your settings stay.
- Content edited in the admin is stored in `data/content.json`, which is never in `deploy/`.
  `deploy/` ships only `data/content.default.json`, which is used just until the first admin save.
- Inquiries (`data/inquiries.php`) and the admin login (`data/admin.php`) stay on the server.

## Admin panel (`/admin`)

- **Inquiries:** messages from the contact form and the homepage "Check availability" bar. Set a status, add notes, reply by email, export to CSV.
- **Services / Professionals:** add, edit, reorder and delete. Upload images. Edit text with the rich-text editor.
  "Globe position" places a professional on the homepage globe.
- **Pages:** About (TMSG Profile), Why choose us, Contact.
- **Site settings:** contact details, homepage text and figures, service categories.
- **Account:** change your password and download a JSON backup of all content.

## English and Chinese (中文)

- English pages are at `/…` and Chinese pages at `/zh/…`, e.g. `/trademarkglobalsearch/zh/services`.
  The **EN | 中文** toggle in the header (and footer) switches language and keeps the visitor on the same page.
- Chinese text is stored next to the English in the same record (`title_zh`, `body_zh`, `bio_zh`, …).
  If a Chinese field is empty, the English text is shown instead, so nothing ever appears blank.
- **Editing Chinese:** in `/admin`, use the **Editing language: English | 中文** switch in the sidebar.
  The forms then edit the Chinese text, with the English shown as a grey hint.
- Inquiries from Chinese visitors are marked **中文** in the inbox, so you know to reply in Chinese.
- The initial translations live in `tools/i18n/zh.mjs`. Running `node tools/i18n/apply-zh.mjs` merges them
  into `backend/data/content.default.json`. That file is only used on a fresh install; after that, edit in the admin.

## SEO and old links

- `index.php` writes a real `<title>`, description, canonical URL, Open Graph tags and readable page text into every URL. Search engines see full content without running JavaScript.
- `/sitemap.xml` is generated automatically from the current content.
- Old URLs **301-redirect** to the new pages, so existing Google rankings and bookmarks keep working.
  For example, `About.aspx?ClassID=13` goes to `/why-choose-us` and `ProDetail.aspx?ProID=148` goes to `/services/trademark-litigation`.
  The same applies to `PicDetail`, `NewsDetail`, `Product`, `PicList` and `/m`.

## Local development

```sh
cd frontend
npm install
npm run dev            # http://localhost:5173 — public pages work without PHP (content is mocked)
```

The admin panel needs real PHP. If you have PHP locally, run `php -S localhost:8000 -t ../backend`
in one terminal, then start Vite with `PHP_URL=http://localhost:8000 npm run dev`.

## Security notes

- Private data files are `.php` files that start with `<?php exit; ?>`, so they cannot be downloaded even if `.htaccess` is ignored.
- `.htaccess` blocks `data/`, `config.php` and PHP execution inside `uploads/`.
- The admin uses PHP sessions (HttpOnly, SameSite=Strict), CSRF tokens, bcrypt password hashing and login rate limiting.
- The contact form has a honeypot field and a limit of 5 messages per hour per IP.
- Uploads are checked as real images (JPG/PNG/GIF/WEBP) and given random file names.
