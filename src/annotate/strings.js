// Strings of the annotate bundle. Keys not found here fall back to Pinz.t (strings of pinz.js).
const S = {
  en: {
    lPage: 'This page', lSite: 'Whole site', search: 'Search', kindText: 'Highlight',
    textNotFound: 'Text not found', noHl: 'Highlights are not active on this page. Saved highlights are listed, but they do not show on the page.',
    emptyList: 'Nothing here yet.', openPage: 'Open page', go: 'Go to it', goFail: 'Not found on this page.',
    tools: 'Send / Save', grpSend: 'Send', grpSave: 'Save', grpLoad: 'Load', expCsv: 'Download CSV', emailList: 'Email', copyMd: 'Copy Markdown', backup: 'JSON backup (to restore later)', restore: 'Restore backup',
    expW3c: 'Export highlights (W3C)', impW3c: 'Import highlights (W3C)', impLegacy: 'Import old dev notes (CSV)',
    copyCtx: 'Copy with context', email: 'Email', copied: 'Copied.', copyFail: 'Copy failed. Select the text below and copy it.',
    toolsHint: 'CSV, Email and Markdown use the items shown. Backup and W3C use the whole site.',
    restored: 'Backup restored: {n} added or updated, {k} kept, {s} skipped.', bad: 'This file is not a valid file for this action.',
    badSite: 'This backup belongs to another site.', imported: 'Imported {n}. Duplicates: {d}. Skipped: {s}.', noItems: 'No items to export.',
    storeFail: 'The browser storage failed.',
    l_toolbar: 'Annotation', l_highlight: 'Highlight {color}', l_note: 'Add note', l_editNote: 'Edit note', l_copy: 'Copy', l_copied: 'Copied',
    l_remove: 'Remove', l_noteField: 'Note', l_notePlaceholder: 'Add a note…', l_save: 'Save', l_cancel: 'Cancel',
    l_position: 'Annotation {index} of {total}: {text}', l_empty: 'No annotations', sendText: 'Send feedback about this text',
    yellow: 'yellow', green: 'green', blue: 'blue', pink: 'pink', purple: 'purple',
  },
  ro: {
    lPage: 'Această pagină', lSite: 'Tot site-ul', search: 'Caută', kindText: 'Evidențiere',
    textNotFound: 'Textul nu a fost găsit', noHl: 'Evidențierile nu sunt active pe această pagină. Evidențierile salvate apar în listă, dar nu se văd pe pagină.',
    emptyList: 'Nimic aici încă.', openPage: 'Deschide pagina', go: 'Mergi acolo', goFail: 'Nu există pe această pagină.',
    tools: 'Trimite / Salvează', grpSend: 'Trimite', grpSave: 'Salvează', grpLoad: 'Încarcă', expCsv: 'Descarcă CSV', emailList: 'Email', copyMd: 'Copiază Markdown', backup: 'Copie JSON (pentru restaurare)', restore: 'Restaurează copia',
    expW3c: 'Exportă evidențieri (W3C)', impW3c: 'Importă evidențieri (W3C)', impLegacy: 'Importă notițele vechi (CSV)',
    copyCtx: 'Copiază cu context', email: 'Email', copied: 'Copiat.', copyFail: 'Copierea a eșuat. Selectează textul de mai jos și copiază-l.',
    toolsHint: 'CSV, Email și Markdown folosesc elementele afișate. Copia de siguranță și W3C folosesc tot site-ul.',
    restored: 'Copie restaurată: {n} adăugate sau actualizate, {k} păstrate, {s} omise.', bad: 'Fișierul nu este valid pentru această acțiune.',
    badSite: 'Această copie aparține altui site.', imported: 'Importate: {n}. Duplicate: {d}. Omise: {s}.', noItems: 'Nu există nimic de exportat.',
    storeFail: 'Stocarea browserului a eșuat.',
    l_toolbar: 'Adnotare', l_highlight: 'Evidențiază {color}', l_note: 'Adaugă notiță', l_editNote: 'Editează notița', l_copy: 'Copiază', l_copied: 'Copiat',
    l_remove: 'Elimină', l_noteField: 'Notiță', l_notePlaceholder: 'Adaugă o notiță…', l_save: 'Salvează', l_cancel: 'Anulează',
    l_position: 'Adnotarea {index} din {total}: {text}', l_empty: 'Nu există adnotări', sendText: 'Trimite feedback despre acest text',
    yellow: 'galben', green: 'verde', blue: 'albastru', pink: 'roz', purple: 'violet',
  },
};

const lang = () => (document.documentElement.dataset.pinzLang === 'ro' ? 'ro' : 'en');

// `Pinz.t` supplies the shared strings of pinz.js. The language comes from pinz.js too.
export const makeT = (Pinz) => (k, v) => {
  const s = S[lang()][k] ?? S.en[k];
  return s == null ? Pinz.t(k, v) : s.replace(/\{(\w+)\}/g, (_, n) => v?.[n] ?? '');
};

// Penciled labels. Penciled fills the {placeholders}.
export const penciledLabels = () => Object.fromEntries(
  ['toolbar', 'highlight', 'note', 'editNote', 'copy', 'copied', 'remove', 'noteField', 'notePlaceholder', 'save', 'cancel', 'position', 'empty'].map((k) => [k, S[lang()]['l_' + k]]));
