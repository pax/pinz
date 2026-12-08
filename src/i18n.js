const S = {
  en: {
    launcher: 'Feedback and notes', launcherOpen: '{base}, {n} open notes on this page', launcherDone: '{base}, all notes on this page are done', pinNote: 'Open note: {label}', modeLabel: 'Highlight text', title: 'Pinz', close: 'Close', cancel: 'Cancel', save: 'Save', remove: 'Remove',
    tabFeedback: 'Feedback', tabNotes: 'This page', tabList: 'All notes', errLoad: 'This part of Pinz did not load. Close and open it again.',
    scope: 'What is your feedback about?', scopeSite: 'General feedback', scopePage: 'This page',
    message: 'Message', email: 'Your email (optional, for a reply)', willSend: 'This will be sent with your message:',
    sumPage: 'Page', sumQuote: 'Quote', sumElement: 'Element',
    send: 'Send', sending: 'Sending…', mailto: 'Open email', mailtoHint: 'This opens your email app with the text below.',
    receipt: 'Thank you. We received your feedback.', receiptSent: 'Thank you. Your message was sent.', errSend: 'The message was not sent. Check your connection and try again, or send it by email. Your text is kept.', gformHint: 'Pinz sends this to a Google Form of the site owner.', receiptRef: 'Reference: {id}', again: 'Send more feedback',
    errEmpty: 'Write a message first.', errNetwork: 'The message was not sent. Check your connection and try again. Your text is kept.',
    errServer: 'The server did not accept the message ({code}). Your text is kept.', errField: 'Check this field: {field}.',
    errRate: 'Too many messages. Try again in {s} seconds.',
    addPage: 'Add page note', addElement: 'Pick an element', privacy: 'Notes are private. They stay in this browser until you send one.',
    noteText: 'Note', kindPage: 'Page note', kindElement: 'Element note', edit: 'Edit', del: 'Delete', confirmDel: 'Confirm delete',
    done: 'Done', sendNote: 'Send', show: 'Show', reattach: 'Reattach', notFound: 'Target not found', ambiguous: 'Target ambiguous',
    empty: 'No notes on this page yet.', sent: 'Sent {n} time(s)', storeError: 'This browser does not allow local storage. Notes are not available.',
    pickHelp: 'Pick an element. Click or tap it. Arrow keys move. Enter picks. Escape cancels.', pickCurrent: 'Current: {label}',
    picked: 'Element',
    mailSubject: '[{site}] Feedback ({n})', mailFull: 'The full list is in {file}. Please attach it.', statusOpen: 'Open',
  },
  ro: {
    launcher: 'Feedback și notițe', launcherOpen: '{base}, {n} notițe deschise pe această pagină', launcherDone: '{base}, toate notițele de pe această pagină sunt gata', pinNote: 'Deschide notița: {label}', modeLabel: 'Evidențiază text', title: 'Pinz', close: 'Închide', cancel: 'Anulează', save: 'Salvează', remove: 'Elimină',
    tabFeedback: 'Feedback', tabNotes: 'Pagina', tabList: 'Toate notițele', errLoad: 'Această parte din Pinz nu s-a încărcat. Închide și deschide din nou.',
    scope: 'Despre ce este feedbackul?', scopeSite: 'Feedback general', scopePage: 'Această pagină',
    message: 'Mesaj', email: 'Emailul tău (opțional, pentru răspuns)', willSend: 'Se trimite împreună cu mesajul:',
    sumPage: 'Pagina', sumQuote: 'Citat', sumElement: 'Element',
    send: 'Trimite', sending: 'Se trimite…', mailto: 'Deschide emailul', mailtoHint: 'Se deschide aplicația de email cu textul de mai jos.',
    receipt: 'Mulțumim. Am primit mesajul.', receiptSent: 'Mulțumim. Mesajul a fost trimis.', errSend: 'Mesajul nu a fost trimis. Verifică conexiunea și încearcă din nou sau trimite-l prin email. Textul rămâne salvat.', gformHint: 'Pinz trimite mesajul către un formular Google al proprietarului site-ului.', receiptRef: 'Referință: {id}', again: 'Trimite alt mesaj',
    errEmpty: 'Scrie întâi un mesaj.', errNetwork: 'Mesajul nu a fost trimis. Verifică conexiunea și încearcă din nou. Textul rămâne salvat.',
    errServer: 'Serverul nu a primit mesajul ({code}). Textul rămâne salvat.', errField: 'Verifică acest câmp: {field}.',
    errRate: 'Prea multe mesaje. Încearcă din nou peste {s} secunde.',
    addPage: 'Adaugă notiță de pagină', addElement: 'Alege un element', privacy: 'Notițele sunt private. Rămân în acest browser până trimiți una.',
    noteText: 'Notiță', kindPage: 'Notiță de pagină', kindElement: 'Notiță de element', edit: 'Editează', del: 'Șterge', confirmDel: 'Confirmă ștergerea',
    done: 'Gata', sendNote: 'Trimite', show: 'Arată', reattach: 'Reatașează', notFound: 'Elementul nu a fost găsit', ambiguous: 'Elementul este ambiguu',
    empty: 'Nu există încă notițe pe această pagină.', sent: 'Trimisă de {n} ori', storeError: 'Acest browser nu permite stocarea locală. Notițele nu sunt disponibile.',
    pickHelp: 'Alege un element. Dă clic sau atinge-l. Săgețile mută selecția. Enter alege. Escape anulează.', pickCurrent: 'Curent: {label}',
    picked: 'Element',
    mailSubject: '[{site}] Feedback ({n})', mailFull: 'Lista completă este în {file}. Te rugăm să o atașezi.', statusOpen: 'Deschisă',
  },
};

let lang = 'en';
export function setLang(l) {
  lang = String(l || document.documentElement.lang || '').slice(0, 2).toLowerCase() === 'ro' ? 'ro' : 'en';
  document.documentElement.dataset.pinzLang = lang;
}
export const getLang = () => lang;
export const t = (k, v) => (S[lang][k] ?? S.en[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v?.[n] ?? '');
