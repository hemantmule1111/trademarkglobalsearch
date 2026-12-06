// 6 December 2026 · Live site on static hosting: enquiries are e-mailed to support@ through a form relay (owner's choice),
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

const key = (process.argv[2] || c.settings.web3formsKey || '').trim();
if (key && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) throw new Error('That does not look like a Web3Forms access key: ' + key);
const provider = key ? 'Web3Forms' : 'FormSubmit';

Object.assign(c.settings, {
  web3formsKey: key,
  privacyNote: `We use the details you submit in this form (name, contact details, company, service of interest and message), together with your IP address for spam prevention, only to respond to your inquiry. Submissions are e-mailed to our team at support@trademarkglobalsearch.com through our form-delivery provider, ${provider}.`,
  privacyNote_zh: `您通过本表单提交的信息（姓名、联系方式、公司、咨询服务及留言）以及用于防范垃圾信息的IP地址，仅用于回复您的咨询。提交内容将通过我们的表单递送服务商 ${provider} 以电子邮件形式发送至我们的团队邮箱 support@trademarkglobalsearch.com。`,
});

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log(`enquiry form relay: ${provider}${key ? ' (key set)' : ''}; privacy note updated (EN + ZH)`);
