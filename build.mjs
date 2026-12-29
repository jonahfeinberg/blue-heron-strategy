// Puts the words in content/site.json into src/template.html and writes the finished site to public/.
// Netlify runs this after every saved edit. To run it yourself: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';

const at = p => new URL(p, import.meta.url);
const site = JSON.parse(readFileSync(at('content/site.json'), 'utf8'));
// Netlify sets URL to the site's main address.
const url = (process.env.URL || 'https://blueheronstrategyllc.com').replace(/\/+$/, '');

const raw = path => String(path.split('.').reduce((o, k) => o?.[k], site) ?? '').trim();
// Straight quotes typed in the editor become curly ones, to match the rest of the page.
const curly = s => s.replace(/(^|[\s(\[—–])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[—–“])'(?=\D)/g, '$1‘').replace(/'/g, '’');
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = s => escape(curly(String(s ?? '').trim()));
const paragraphs = s => String(s ?? '').trim().split(/\s*\n\s*/).filter(Boolean).map(text);

// If something essential is missing, stop here. Netlify then keeps showing the last good version.
const problems = [];
for (const p of ['search.title', 'top.name', 'top.menu', 'top.headline', 'intro.lead', 'expertise.title', 'experience.title', 'contact.title', 'contact.email_button', 'contact.copy_button', 'bottom.company'])
  if (!raw(p)) problems.push(`"${p}" is empty`);
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw('contact.email'))) problems.push('the email address is not valid');
if (raw('contact.linkedin_url') && !/^https:\/\/\S+$/.test(raw('contact.linkedin_url'))) problems.push('the LinkedIn link must start with https://');
const services = (site.expertise?.items ?? []).filter(i => i?.name?.trim());
const jobs = (site.experience?.items ?? []).filter(i => i?.company?.trim());
if (!services.length) problems.push('there are no areas of expertise');
if (!jobs.length) problems.push('there are no companies');
if (problems.length) { console.error('The site was not updated:\n- ' + problems.join('\n- ')); process.exit(1); }

const about = paragraphs(site.intro.about);
const blocks = {
  intro: `<p class="lead">${paragraphs(site.intro.lead).join('<br>')}</p>` + (about.length ? `<div class="more">${about.map(p => `<p>${p}</p>`).join('')}</div>` : ''),
  services: services.map(i => `<div><dt>${text(i.name)}</dt><dd>${paragraphs(i.description).join('<br>')}</dd></div>`).join(''),
  jobs: jobs.map(i => `<li><strong>${text(i.company)}</strong> <span>${text(i.role)}</span></li>`).join(''),
  linkedin: raw('contact.linkedin_url') && raw('contact.linkedin_text') ? `<a class="li" href="${escape(raw('contact.linkedin_url'))}">${text(raw('contact.linkedin_text'))}</a>` : '',
  note: raw('bottom.note') ? `<p class="note">${paragraphs(site.bottom.note).join('<br>')}</p>` : '',
};

const html = readFileSync(at('src/template.html'), 'utf8')
  .replace(/\{\{\{(\w+)\}\}\}|\{\{([\w.]+)\}\}/g, (_, block, field) => {
    if (block) return blocks[block];
    if (field === 'url') return escape(url);
    return field === 'contact.email' ? escape(raw(field)) : text(raw(field));
  });

mkdirSync(at('public/'), { recursive: true });
cpSync(at('static/'), at('public/'), { recursive: true });
writeFileSync(at('public/index.html'), html);
console.log('Built public/index.html');
