// Runs before src/main.js: selects the message store and sets the extension config.
import { setStore } from '../src/store.js';
import { messageStore } from '../src/store-message.js';

setStore(messageStore((m) => chrome.runtime.sendMessage(m)));
window.PinzConfig = { site: location.host, queryKeys: ['*'], base: chrome.runtime.getURL(''), ext: true };
