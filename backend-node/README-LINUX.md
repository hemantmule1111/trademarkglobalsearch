# TMSG website on Linux (Node.js)

This folder is the complete website. One small Node.js program, `app.js`, serves it. Nothing needs to be compiled or installed on the server: the e-mail library (`nodemailer`) is included in `node_modules/`.

**Requirements:** Linux with **Node.js 14 or newer** (18, 20 or 22 recommended). No database and no PHP.

## What's in this folder

| Path | What it is | Public? |
|---|---|---|
| `app.js` | The server: pages, SEO tags, redirects from old URLs, contact form, sitemap, robots.txt | no |
| `public/` | The React build, images (`uploads/`) and logo | yes (only this folder) |
| `data/` | Site content (`content.default.json`), award images and saved enquiries (`inquiries.json`) | **never** |
| `config.sample.json` | Settings template. Copy it to `config.json`. | no |
| `node_modules/` | nodemailer, for sending e-mail over SMTP | no |
| `nginx.conf.example`, `tmsg.service` | Only for a VPS where you manage nginx yourself | no |

## Option A: hosting control panel with a "Node.js App" option (cPanel, Plesk, DirectAdmin, CyberPanel)

1. **Back up** the current site (File Manager → select all → Compress → download).
2. Upload this folder's contents to a folder **outside** `public_html`, e.g. `/home/USER/tmsg`. Then extract.
3. Copy `config.sample.json` to `config.json` and fill it in (see *Settings* below).
4. Control panel → **Setup Node.js App** → **Create Application**:
   - Node.js version: the newest offered (18+)
   - Application mode: **Production**
   - Application root: `tmsg` (the folder from step 2)
   - Application URL: `www.trademarkglobalsearch.com`, path empty
   - Application startup file: **`app.js`**
   - Click **Create**, then **Start/Restart**.
   - Don't run "NPM install"; it isn't needed.
5. Remove the old site's files from `public_html`, or move them into a backup folder. This matters most for `*.aspx`, `tmsg.ashx`, `web.config`, `index.html`, `app.html` and `data/`. Otherwise the web server serves the old files instead of the new site.
6. Open the site and run the checks below.

## Option B: VPS or server with root access

```sh
sudo mkdir -p /var/www/tmsg && cd /var/www/tmsg
# upload and extract the package here, then:
cp config.sample.json config.json && nano config.json
sudo chown -R www-data:www-data data            # the server must be able to write data/inquiries.json
sudo cp tmsg.service /etc/systemd/system/ && sudo systemctl enable --now tmsg
sudo cp nginx.conf.example /etc/nginx/sites-available/tmsg   # edit paths, then:
sudo ln -s /etc/nginx/sites-available/tmsg /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx
```

You can use pm2 instead of systemd: `pm2 start app.js --name tmsg && pm2 save && pm2 startup`.

Test without nginx: `node app.js`, then open `http://SERVER-IP:3000/`.

## Settings (`config.json`)

| Setting | Production value | Notes |
|---|---|---|
| `site_url` | `https://www.trademarkglobalsearch.com` | Used for canonical, hreflang, sitemap and Open Graph links. No trailing slash. |
| `search_indexing` | `true` | Overrides the setting in the content. Use `false` on a staging copy: then every page sends `noindex` and robots.txt blocks everything. |
| `canonical_host` | `www.trademarkglobalsearch.com` | Requests to any other host name (e.g. without `www`) get a 301 redirect here. Leave empty to turn this off. |
| `force_https` | `true` | Redirects `http://` to `https://`, when the web server in front reports the protocol. |
| `notify_email` | `support@trademarkglobalsearch.com` | Where enquiries are e-mailed. They are always saved in `data/inquiries.json` as well. |
| `mail_from` | `no-reply@trademarkglobalsearch.com` | Must be a mailbox on your domain, or mail may be rejected as spam. |
| `smtp.host`, `port`, `secure`, `user`, `pass` | from your host's e-mail settings | Usually `mail.trademarkglobalsearch.com`, port 465 with `secure: true` or port 587 with `secure: false`. If `host` is empty, the server's `sendmail` is used. |
| `port` | `3000` | Ignored under the control panel's Node.js App, which assigns the port itself. |
| `base_path` | empty | Only if the site runs in a subfolder, e.g. `/demo`. |

Every setting can also be given as an environment variable: `SITE_URL`, `SEARCH_INDEXING`, `CANONICAL_HOST`, `FORCE_HTTPS`, `NOTIFY_EMAIL`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `PORT` and `BASE_PATH`. Restart the app after changing any setting.

## Checks after going live

- `/` and `/zh/` load, and the EN | 中文 switch works.
- `/about`, `/team/tao-wang` and `/services`: open them directly and press refresh. Each should load, not show "404".
- `/About.aspx?ClassID=4` redirects to `/about` (old Google links).
- `/sitemap.xml` lists the pages with `https://www.trademarkglobalsearch.com/...`.
- `/robots.txt` shows `Sitemap: https://www.trademarkglobalsearch.com/sitemap.xml`.
- View the page source: `<link rel="canonical" ...>` is present, and there is no `noindex`.
- `/data/content.default.json`, `/app.js` and `/config.json` all give **404**.
- Send a test enquiry from `/contact`. It appears in `data/inquiries.json`. Its `"mail"` field says whether the e-mail was sent; if it says `failed`, the reason is given.

## Updating later

Upload the new package over the old one, then restart the app. Two things stay safe:
- `config.json` is not in the package, so your settings stay.
- `data/inquiries.json` is not in the package, so saved enquiries stay.

If `data/content.json` exists on the server, it overrides the shipped `content.default.json`. Delete it to use the new content.

## Rollback

Stop the Node.js app, put the backup from step 1 back into `public_html`, and the old site is live again.
