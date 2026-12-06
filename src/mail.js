// Email handoff: subject, plain-text body and mailto: URL. Pure functions, except openMail (unit-tested with node --test).
const one = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// Site title (og:site_name) or host.
export const siteLabel = () => document.querySelector('meta[property="og:site_name"]')?.content?.trim() || location.host;

export const mailSubject = (site, n, t) => t('mailSubject', { site, n });

// One block of plain text. An entry is { item, note }; `t` gives the labels.
// Fields that are empty are left out. Without item.kind, the kind and status line is left out (Send feedback tab).
export function mailBlock({ item: i, note }, t) {
  const kind = { page: t('kindPage'), element: t('kindElement'), text: t('kindText') }[i.kind];
  const L = [i.title, i.cleanUrl, kind && `${kind} · ${i.status === 'done' ? t('done') : t('statusOpen')}`,
    i.quote && `${t('sumQuote')}: “${one(i.quote)}”`, i.target && `${t('sumElement')}: ${i.target.label || '<' + i.target.tag + '>'}`, note];
  return L.filter(Boolean).join('\n');
}

export const mailtoUrl = (to, subject, body) => `mailto:${to || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export const MAIL_LIMIT = 1800;

// Returns { url, cut }. When the full URL is over `limit`, `cut` is true and the body holds as many whole
// items as fit, plus a line that names the CSV file. The caller downloads the file.
export function buildMail({ to, subject, entries, t, file, limit = MAIL_LIMIT }) {
  const blocks = entries.map((e) => mailBlock(e, t));
  const full = mailtoUrl(to, subject, blocks.join('\n\n'));
  if (full.length <= limit) return { url: full, cut: false, count: blocks.length };
  const tail = t('mailFull', { file });
  const make = (k) => mailtoUrl(to, subject, [...blocks.slice(0, k), tail].join('\n\n'));
  let k = blocks.length - 1;
  while (k > 0 && make(k).length > limit) k--;
  return { url: make(k), cut: true, count: k };
}

// Open the mail app with a click on a temporary link (also lets tests catch the URL).
export function openMail(url) {
  const a = document.createElement('a');
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
}
