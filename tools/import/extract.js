// Extracts content from the HTTrack mirror into a structured JSON file.
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');

const SRC = process.argv[2];
const OUT = process.argv[3];
const load = (f) => cheerio.load(fs.readFileSync(path.join(SRC, f), 'utf8'));

// Clean rich HTML: drop inline styles/fonts, empty paragraphs, rewrite image paths.
function clean(html) {
  if (!html) return '';
  const $ = cheerio.load(`<div id="root">${html}</div>`, null, false);
  $('#root *').each((_, el) => {
    const a = el.attribs || {};
    for (const k of Object.keys(a)) {
      if (!['href', 'src', 'alt', 'colspan', 'rowspan'].includes(k)) $(el).removeAttr(k);
    }
  });
  $('#root img').each((_, el) => {
    let s = $(el).attr('src') || '';
    s = s.replace(/^(\.\.\/)+/, '').replace(/^\//, '');
    if (!/^https?:/.test(s)) s = 'uploads/' + s.replace(/^upload\//, '');
    $(el).attr('src', s);
  });
  // unwrap spans / fonts
  $('#root span, #root font').each((_, el) => { $(el).replaceWith($(el).html()); });
  let out = $('#root').html();
  out = out.replace(/&nbsp;/g, ' ')
    .replace(/<p>\s*(<br\s*\/?>)?\s*<\/p>/g, '')
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
  return out;
}
const text = (s) => (s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const img = (s) => 'uploads/' + (s || '').replace(/^upload\//, '');
const slug = (s) => text(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- Services ----------
const services = [];
const seen = new Set();
for (const f of ['Product1b49.html', 'Product4658.html']) {
  const $ = load(f);
  $('.NewList li').each((_, li) => {
    const a = $(li).find('a[href*="ProDetail"]').first();
    const href = a.attr('href');
    const id = +(/ProI[dD]=(\d+)/.exec(href) || [])[1];
    if (!id || seen.has(id)) return;
    seen.add(id);
    const file = href.split('?')[0];
    const d = load(file);
    services.push({
      id,
      slug: slug(a.attr('title')),
      title: text(a.attr('title')),
      image: img($(li).find('img').attr('src')),
      body: clean(d('.xiangxi_con').html()),
    });
  });
}
// home page order & summaries
const home$ = load('index.html');
const featured = [];
home$('.in_1_index .margin-box a').each((_, a) => {
  const id = +(/ProI[dD]=(\d+)/.exec(home$(a).attr('href')) || [])[1];
  featured.push(id);
  const s = services.find((x) => x.id === id);
  if (s) s.summary = text(home$(a).find('p').text());
});
services.forEach((s, i) => {
  s.featured = featured.includes(s.id);
  if (!s.summary) s.summary = text(cheerio.load(s.body).text()).slice(0, 180);
  s.sort = featured.includes(s.id) ? featured.indexOf(s.id) : 10 + i;
});
services.sort((a, b) => a.sort - b.sort);

// ---------- Professionals ----------
const team = [];
const pl = load('PicList544b.html');
const links = new Map();
pl('a[href*="PicDetail"]').each((_, a) => {
  const href = pl(a).attr('href');
  const id = +(/ID=(\d+)/.exec(href) || [])[1];
  if (!links.has(id)) links.set(id, { href, img: pl(a).find('img').attr('src'), title: pl(a).attr('title') });
  else if (!links.get(id).img) links.get(id).img = pl(a).find('img').attr('src');
});
// featured people on homepage (NewsDetail)
home$('.last_banner .bd li').each((_, li) => {
  const a = home$(li).find('.more a');
  const href = a.attr('href');
  const id = +(/ID=(\d+)/.exec(href) || [])[1];
  if (!links.has(id)) links.set(id, { href, img: home$(li).find('img').attr('src'), title: a.attr('title'), home: true });
  else links.get(id).home = true;
});
for (const [id, l] of links) {
  const d = load(l.href.split('?')[0]);
  const name = text(d('#lblTitle').text()) || text(l.title);
  team.push({
    id,
    slug: slug(name),
    name,
    image: img(l.img),
    bio: clean(d('#lblContent').html()),
    featured: !!l.home,
  });
}
team.sort((a, b) => b.featured - a.featured || a.id - b.id);

// ---------- Pages ----------
const page = (f) => { const $ = load(f); return clean($('#lContent').html()); };
const pages = {
  about: { title: 'TMSG Profile', body: page('About407a.html') },
  why: { title: 'Why Choose Us', body: page('Aboutcbfe.html') },
  contact: { title: 'Contact Us', body: page('Aboutb6c7.html') },
};

const settings = {
  siteName: 'Trademark Global Search, LLC',
  shortName: 'TMSG',
  tagline: 'To provide you with one-stop consulting service',
  subTagline: 'We are committed to providing you with a full range of legal services',
  description: text(home$('meta[name=description]').attr('content')),
  contactName: 'Tao Wang',
  phone: '917-720-5598',
  email: 'tao.wang@trademarksearchglobal.com',
  address: '137 Est. Elm Street, Greenwich, CT 06830 USA',
  chineseSite: 'http://cn.trademarkglobalsearch.com/',
  logo: '/uploads/img/20201208151902.png',
};

fs.writeFileSync(OUT, JSON.stringify({ settings, pages, services, team }, null, 2));
console.log('services', services.length, 'team', team.length);
team.forEach((t) => console.log(' ', t.id, t.name, t.image, t.bio.length, t.featured));
services.forEach((s) => console.log(' ', s.id, s.title, s.body.length));
console.log(Object.entries(pages).map(([k, v]) => k + ':' + v.body.length).join(' '));
