// Post-process: dedupe team, tidy bios, categories, regions.
const fs = require('fs');
const cheerio = require('cheerio');
const c = require('./content.json');

const fixSrc = (html) => html.replace(/src="[^"]*\/upload\/([^"\/]+)"/g, 'src="/uploads/$1"')
  .replace(/href="index\.html"/g, 'href="./"');

function tidyBio(html, name) {
  html = fixSrc(html);
  const $ = cheerio.load(`<div id="r">${html}</div>`, null, false);
  // drop first image (portrait duplicate of card photo)
  $('#r img').first().remove();
  // flatten tables into paragraphs
  $('#r table').each((_, t) => {
    const parts = [];
    $(t).find('td').each((_, td) => { const h = $(td).html().trim(); if ($(td).text().trim() || /<img/.test(h)) parts.push(h); });
    $(t).replaceWith(parts.length ? `<div>${parts.join(' ')}</div>` : '');
  });
  // remove empty strong / span / p
  for (let i = 0; i < 3; i++) $('#r strong, #r span, #r p, #r div, #r b').each((_, el) => {
    if (!$(el).text().trim() && !$(el).find('img').length) $(el).remove();
  });
  $('#r div').each((_, el) => { $(el).replaceWith($(el).html()); });
  // drop leading paragraph that just repeats the name
  const first = $('#r').children().first();
  const norm = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
  if (first.length && norm(first.text()).length && norm(name).startsWith(norm(first.text()).slice(0, 8)) && first.text().length < 40 && !first.find("img").length) first.remove();
  // group consecutive logo images
  return $('#r').html().replace(/<\/?span>/g, '').trim();
}

const regions = {
  'Tao Wang': ['Founder & Principal Consultant', 'United States'],
  'Felipe Rubio': ['Trademark Attorney', 'United States · Colombia'],
  'Mohan Kodivel': ['IP Consultant', 'Malaysia'],
  'Oscar MAGO CARRANZA': ['Attorney at Law', 'Peru'],
  'Marinos Cleanthous': ['IP Attorney', 'Cyprus'],
  'MIZUMURA KAHORI': ['IP Specialist', 'Japan'],
  'RAJAN AILAVADI (MR.)': ['Patent & Trademark Attorney', 'India'],
  'Emirsyah Dinar': ['Managing Partner', 'Indonesia · Timor-Leste'],
  'HAU': ['Registered IP Attorney', 'Vietnam'],
};
const prettyName = { 'Oscar MAGO CARRANZA': 'Oscar Mago Carranza', 'MIZUMURA KAHORI': 'Mizumura Kahori', 'RAJAN AILAVADI (MR.)': 'Rajan Ailavadi', HAU: 'Hau' };

const byName = new Map();
for (const t of c.team) {
  const cur = byName.get(t.name);
  if (!cur) byName.set(t.name, { ...t, legacyIds: [t.id] });
  else {
    cur.legacyIds.push(t.id);
    if (t.featured) cur.featured = true;
    if (t.bio.length > cur.bio.length) cur.bio = t.bio;
    // prefer list (non-featured) id & image
    if (!t.featured) { cur.id = t.id; cur.image = t.image; }
  }
}
const team = [...byName.values()].map((t, i) => {
  const [role, region] = regions[t.name] || ['', ''];
  const name = prettyName[t.name] || t.name;
  return { id: t.id, legacyIds: t.legacyIds, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''), name, role, region, image: t.image, featured: t.featured, sort: i, bio: tidyBio(t.bio, t.name) };
});
team.sort((a, b) => (a.name === 'Tao Wang' ? -1 : b.name === 'Tao Wang' ? 1 : (b.featured - a.featured) || a.id - b.id));
team.forEach((t, i) => (t.sort = i));

const cat = {
  search: [127, 126, 132, 150],
  registration: [129, 134, 135, 133, 144, 141, 142, 145],
  disputes: [136, 137, 138, 139, 140, 149, 153],
  enforcement: [146, 147, 148, 151, 152],
};
const services = c.services.map((s) => ({
  id: s.id, slug: s.slug, title: s.title,
  category: Object.keys(cat).find((k) => cat[k].includes(s.id)) || 'registration',
  summary: s.summary, image: s.image, featured: s.featured, sort: s.sort, body: fixSrc(s.body),
}));
services.sort((a, b) => a.sort - b.sort).forEach((s, i) => (s.sort = i));

const pages = {};
for (const [k, v] of Object.entries(c.pages)) pages[k] = { title: v.title, body: fixSrc(v.body).replace(/<p><strong><\/strong><\/p>/g, '').replace(/<strong><\/strong>/g, '') };

const out = {
  settings: { ...c.settings, heroTitle: 'Your map of global trademarks', heroText: c.settings.description,
    banners: ['/uploads/img/20201106090633.jpg', '/uploads/img/20201106090613.jpg', '/uploads/img/20201106090253.png'] },
  categories: [
    { key: 'search', label: 'Search & Clearance' },
    { key: 'registration', label: 'Registration & Portfolio' },
    { key: 'disputes', label: 'Prosecution & Disputes' },
    { key: 'enforcement', label: 'Enforcement & Protection' },
  ],
  pages, services, team,
};
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 2));
console.log(team.map((t) => `${t.name} | ${t.featured} | ${t.bio.slice(0, 80)}`).join('\n'));
