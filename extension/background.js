// Service worker: the note store (IndexedDB of the extension origin) and the toolbar button.
import { idbStore } from '../src/store.js';
import { handleStoreMessage } from '../src/store-message.js';

chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !msg || !msg.op) return false;
  handleStoreMessage(idbStore, msg).then(respond);
  return true; // async response
});

// First click on a site: ask for the host permission, register the content script, inject it now.
// Second click: unregister and reload the tab (removes the widget and the highlights).
chrome.action.onClicked.addListener(async (tab) => {
  let u;
  try { u = new URL(tab.url); } catch { return; }
  if (!/^https?:$/.test(u.protocol)) return;
  const id = 'pinz-' + u.hostname;
  const pattern = `*://${u.hostname}/*`;
  // Call request() before any await: Chrome accepts it only during the user gesture of the click.
  // When the permission is already granted, it resolves true without a prompt.
  const granted = chrome.permissions.request({ origins: [pattern] });
  if ((await chrome.scripting.getRegisteredContentScripts({ ids: [id] })).length) {
    await chrome.scripting.unregisterContentScripts({ ids: [id] });
    chrome.tabs.reload(tab.id);
    return;
  }
  if (!(await granted)) return;
  await chrome.scripting.registerContentScripts([{ id, matches: [pattern], js: ['content.js'], runAt: 'document_idle', persistAcrossSessions: true }]);
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
});
