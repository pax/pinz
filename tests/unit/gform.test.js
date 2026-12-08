import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGformLink, gformBody } from '../../src/gform.js';

const BASE = 'https://docs.google.com/forms/d/e/1FAIpQLSabc_-123/viewform';
const quiet = (fn) => { const w = console.warn; const calls = []; console.warn = (m) => calls.push(m); try { return [fn(), calls]; } finally { console.warn = w; } };
const P = { site: 'demo', scope: 'page', message: 'Hello', page_url: 'https://x.test/a', page_title: 'Title', context: { quote: 'a  quote', element: { label: 'Button', selector: '#b', tag: 'button' } }, version: 'v7', reply_email: 'a@b.test', submission_id: 'sid-1' };

test('valid link: action, fields and constants', () => {
  const g = parseGformLink(`${BASE}?usp=pp_url&entry.1=MESSAGE&entry.2=PAGE&entry.3=DETAILS&entry.4=pinz-demo`);
  assert.equal(g.action, 'https://docs.google.com/forms/d/e/1FAIpQLSabc_-123/formResponse');
  assert.deepEqual(g.fields, { MESSAGE: 'entry.1', PAGE: 'entry.2', DETAILS: 'entry.3' });
  assert.deepEqual(g.constants, [['entry.4', 'pinz-demo']]);
});

test('invalid links give null and a warning', () => {
  for (const bad of [`${BASE}?entry.2=PAGE`, 'https://forms.gle/abc', 'nope', 'http://docs.google.com/forms/d/e/x/viewform?entry.1=MESSAGE', 'https://example.com/forms/d/e/x/viewform?entry.1=MESSAGE', 'https://docs.google.com/forms/d/x/viewform?entry.1=MESSAGE']) {
    const [r, w] = quiet(() => parseGformLink(bad));
    assert.equal(r, null, bad);
    assert.equal(w.length, 1);
  }
  assert.match(quiet(() => parseGformLink('https://forms.gle/abc'))[1][0], /forms\.gle/);
});

test('link with MESSAGE only: no PAGE or DETAILS field is sent', () => {
  const b = gformBody(parseGformLink(`${BASE}?entry.1=MESSAGE`), P, '0.1.0');
  assert.deepEqual([...b.keys()], ['entry.1']);
  assert.equal(b.get('entry.1'), 'Hello');
});

test('PAGE and DETAILS content; constants are sent as is', () => {
  const b = gformBody(parseGformLink(`${BASE}?entry.1=MESSAGE&entry.2=PAGE&entry.3=DETAILS&entry.4=pinz-demo`), P, '0.1.0');
  assert.equal(b.get('entry.2'), 'Title — https://x.test/a');
  assert.equal(b.get('entry.3'), 'site: demo\nscope: page\nquote: a quote\nelement: Button (#b)\nversion: v7\nreply: a@b.test\npinz: 0.1.0\nsubmission: sid-1');
  assert.equal(b.get('entry.4'), 'pinz-demo');
});

test('without a PAGE placeholder the page line goes first in DETAILS; empty lines are left out', () => {
  const g = parseGformLink(`${BASE}?entry.1=MESSAGE&entry.3=DETAILS`);
  assert.match(gformBody(g, P, '0.1.0').get('entry.3'), /^page: Title — https:\/\/x\.test\/a\nsite: demo/);
  const site = gformBody(parseGformLink(`${BASE}?entry.1=MESSAGE&entry.2=PAGE&entry.3=DETAILS`), { site: 'demo', scope: 'site', message: 'm' }, '');
  assert.equal(site.get('entry.2'), '');
  assert.equal(site.get('entry.3'), 'site: demo\nscope: site');
});

test('long and non-ASCII text survives the body encoding', () => {
  const msg = 'Șoarecele și țânțarul în Brașov ăîâ '.repeat(150) + '\n— „citat”';
  const b = gformBody(parseGformLink(`${BASE}?entry.1=MESSAGE`), { ...P, message: msg }, '0.1.0');
  assert.equal(new URLSearchParams(b.toString()).get('entry.1'), msg);
});
