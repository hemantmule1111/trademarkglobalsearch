// 6 December 2026 (updated 7 Dec: PHP handler api/contact.php first, relay as backup) · Live site on static hosting: enquiries are e-mailed to support@ through a form relay (owner's choice),
// so the privacy note under the form names the provider (EN + ZH). Idempotent.
//   node tools/i18n/apply-static-2026-12-06.mjs                 -> FormSubmit (no key)
//   node tools/i18n/apply-static-2026-12-06.mjs <web3forms-key>  -> Web3Forms (key from web3forms.com, created for support@)
// FormSubmit's submit endpoint stopped answering on 6 Dec 2026, so Web3Forms is the one to use.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, 'backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));

// Extra keys (7 Dec 2026): each Web3Forms key delivers to the one address it was created for, so every additional
// recipient needs its own key:  node tools/i18n/apply-static-2026-12-06.mjs <support-key> <extra-key> ...
const isKey = (k) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k);
const key = (process.argv[2] || c.settings.web3formsKey || '').trim();
const extra = process.argv.length > 3 ? process.argv.slice(3).map((k) => k.trim()) : c.settings.web3formsExtraKeys || [];
for (const k of [key, ...extra].filter(Boolean)) if (!isKey(k)) throw new Error('That does not look like a Web3Forms access key: ' + k);
const provider = key ? 'Web3Forms' : 'FormSubmit';

Object.assign(c.settings, {
  web3formsKey: key,
  web3formsExtraKeys: [...new Set(extra.filter((k) => k && k !== key))],
  privacyNote: `We use the details you submit in this form (name, contact details, company, service of interest and message), together with your IP address for spam prevention, only to respond to your inquiry. Submissions are e-mailed to our team at support@trademarkglobalsearch.com by our web server or, if it is unavailable, through our form-delivery provider ${provider}.`,
  privacyNote_zh: `您通过本表单提交的信息（姓名、联系方式、公司、咨询服务及留言）以及用于防范垃圾信息的IP地址，仅用于回复您的咨询。提交内容将由本网站服务器以电子邮件形式发送至我们的团队邮箱 support@trademarkglobalsearch.com；如服务器暂不可用，则通过我们的表单递送服务商 ${provider} 发送。`,
});

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log(`enquiry form relay: ${provider}${key ? ` (${1 + c.settings.web3formsExtraKeys.length} recipient key(s))` : ''}; privacy note updated (EN + ZH)`);
