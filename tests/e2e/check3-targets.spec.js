// Handoff check 3: picker (mouse, touch, keyboard), element targets after reorder, duplicate and removal, normal page use outside pick mode.
import { test, expect } from '@playwright/test';
import { go, openPanel, uid, notePanel, pickWithMouse, saveNote, captureMail, mails, parseMail } from './helpers.js';

const noteState = async (page, text) => {
  await openPanel(page, 'Notes on this page');
  await page.locator('[role=tab]', { hasText: 'Notes on this page' }).click(); // redraw
  const li = notePanel(page).filter({ hasText: text });
  await expect(li).toHaveCount(1);
  const txt = await li.innerText();
  return {
    resolved: await li.getByRole('button', { name: 'Show' }).count() === 1,
    notFound: txt.includes('Target not found'),
    ambiguous: txt.includes('Target ambiguous'),
    reattach: await li.getByRole('button', { name: 'Reattach' }).count() === 1,
  };
};
const expectState = async (page, text, want) => {
  const s = await noteState(page, text);
  expect(s, `state of "${text}"`).toMatchObject(want);
};
const RES = { resolved: true, notFound: false, ambiguous: false };
const NOTFOUND = { resolved: false, notFound: true, reattach: true };
const AMBIG = { resolved: false, ambiguous: true, reattach: true };

// Pick a link on links.html and note it.
async function noteLink(page, name, text) {
  await pickWithMouse(page, page.getByRole('link', { name, exact: true }));
  await saveNote(page, text);
}

test.describe('resolver on a real page', () => {
  test('link note survives a reorder; a link is never confused with another', async ({ page }) => {
    await go(page, '/links.html');
    await noteLink(page, 'Form page', 'n-form');
    await noteLink(page, 'Population table', 'n-pop');
    expect(new URL(page.url()).pathname).toBe('/links.html'); // picking a link does not navigate
    await expectState(page, 'n-form', RES);
    await page.locator('#reverse').click();
    await expectState(page, 'n-form', RES);
    await expectState(page, 'n-pop', RES);
    // Show must outline the right link: its label is in the note's meta line
    const li = notePanel(page).filter({ hasText: 'n-form' });
    await expect(li).toContainText('Form page');
    // remove one anchor: that note is not found, the other still resolves
    await page.evaluate(() => [...document.querySelectorAll('#links a')].find((a) => a.textContent === 'Form page').parentElement.remove());
    await expectState(page, 'n-form', NOTFOUND);
    await expectState(page, 'n-pop', RES);
  });

  for (const where of ['before', 'after']) {
    test(`duplicate anchor ${where} the original: ambiguous, never the wrong one`, async ({ page }) => {
      await go(page, '/links.html');
      await noteLink(page, 'Unemployment table', 'n-une');
      await expectState(page, 'n-une', RES);
      await page.evaluate((where) => {
        const a = [...document.querySelectorAll('#links a')].find((x) => x.textContent === 'Unemployment table');
        a[where](a.cloneNode(true));
      }, where);
      await expectState(page, 'n-une', AMBIG);
      // a copy with another label: the label still picks the original
      await page.evaluate(() => { const c = [...document.querySelectorAll('#links a')].filter((x) => x.textContent === 'Unemployment table'); c[0].textContent = 'Unemployment (copy)'; });
      await expectState(page, 'n-une', RES);
      // label of the original changes: not found, not the copy
      await page.evaluate(() => { for (const a of document.querySelectorAll('#links a')) if (a.textContent === 'Unemployment table') a.textContent = 'Jobless table'; });
      await expectState(page, 'n-une', { resolved: false });
    });
  }

  test('dataset duplicate-link button: the row link note becomes ambiguous', async ({ page }) => {
    await go(page, '/dataset.html?dataset=POP105A');
    await pickWithMouse(page, page.getByRole('link', { name: 'Open Alba county' }));
    await saveNote(page, 'n-alba');
    await expectState(page, 'n-alba', RES);
    await page.locator('#dup').click();
    await expectState(page, 'n-alba', AMBIG);
  });

  test('row note: shuffled or removed rows never resolve to another row', async ({ page }) => {
    await go(page, '/dataset.html?dataset=POP105A');
    // pick the whole row: hover a cell, ArrowUp to <tr>, Enter
    await openPanel(page, 'Notes on this page');
    await page.getByRole('button', { name: 'Pick an element' }).click();
    await page.locator('.bar').waitFor();
    await page.waitForTimeout(100);
    await page.locator('#rows tbody tr').nth(2).locator('td').first().hover();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await saveNote(page, 'n-row-cluj');
    await expect(notePanel(page).filter({ hasText: 'n-row-cluj' })).toContainText('Element note');
    await expectState(page, 'n-row-cluj', RES);
    // reverse the rows deterministically: the old position now holds another row
    await page.evaluate(() => { const b = document.querySelector('#rows tbody'); [...b.children].reverse().forEach((r) => b.appendChild(r)); });
    const cluj = page.locator('#rows tbody tr', { hasText: 'Cluj' });
    expect(await cluj.evaluate((r) => [...r.parentElement.children].indexOf(r))).not.toBe(2);
    await expectState(page, 'n-row-cluj', NOTFOUND);
    // put the rows back: the note resolves again
    await page.evaluate(() => { const b = document.querySelector('#rows tbody'); [...b.children].reverse().forEach((r) => b.appendChild(r)); });
    await expectState(page, 'n-row-cluj', RES);
    // random shuffles with the page button: the note never claims a row with another label
    for (let i = 0; i < 6; i++) {
      await page.locator('#shuffle').click();
      const s = await noteState(page, 'n-row-cluj');
      const idx = await page.evaluate(() => [...document.querySelectorAll('#rows tbody tr')].findIndex((r) => r.textContent.includes('Cluj')));
      expect(s.resolved, `shuffle ${i}: Cluj at ${idx}`).toBe(idx === 2);
    }
    // remove the row itself: the note is never moved to a neighbour
    await page.locator('#rows tbody tr', { hasText: 'Cluj' }).evaluate((r) => r.remove());
    await expectState(page, 'n-row-cluj', NOTFOUND);
  });

  test('data-pinz-id and stable id rules', async ({ page }) => {
    await go(page, '/links.html');
    await noteLink(page, 'About page', 'n-pinzid');
    await expectState(page, 'n-pinzid', RES);
    // duplicated data-pinz-id: ambiguous
    await page.evaluate(() => { document.querySelectorAll('#links a')[3].setAttribute('data-pinz-id', 'l-about'); });
    await expectState(page, 'n-pinzid', AMBIG);
    // attribute removed from both: next rule (unique href) still resolves
    await page.evaluate(() => { for (const a of document.querySelectorAll('#links a')) a.removeAttribute('data-pinz-id'); });
    await expectState(page, 'n-pinzid', RES);

    await go(page, '/about.html');
    await pickWithMouse(page, page.locator('#intro'));
    await saveNote(page, 'n-domid');
    await expectState(page, 'n-domid', RES);
    // duplicate id: ambiguous
    await page.evaluate(() => { const d = document.createElement('p'); d.id = 'intro'; d.textContent = 'copy'; document.querySelector('#main').append(d); });
    await expectState(page, 'n-domid', AMBIG);
    // id removed from the original and the copy gone: the selector rule keeps it only with the same label
    await page.evaluate(() => { document.querySelectorAll('#intro')[1].remove(); });
    await page.evaluate(() => { document.querySelector('#intro').textContent = 'The text changed.'; });
    await expectState(page, 'n-domid', RES); // id rule resolves: same tag, id present
    await page.evaluate(() => { document.querySelector('#intro').id = 'other'; });
    await expectState(page, 'n-domid', NOTFOUND); // the label changed: the selector rule says no
  });

  test('label change and missing container give not found', async ({ page }) => {
    await go(page, '/about.html');
    await pickWithMouse(page, page.locator('h1'));
    await saveNote(page, 'n-h1');
    await expectState(page, 'n-h1', RES);
    await page.locator('h1').evaluate((e) => { e.textContent = 'About us'; }); // no id, no href: only the label guards the selector
    await expectState(page, 'n-h1', NOTFOUND);

    await go(page, '/dataset.html?dataset=SOM101B');
    await pickWithMouse(page, page.getByRole('link', { name: 'Open Dolj county' }));
    await saveNote(page, 'n-dolj');
    await expectState(page, 'n-dolj', RES);
    await page.evaluate(() => { document.querySelector('#rows').id = 'renamed'; });
    // the link rule needs the container: the href is unique in the new container as well, so it resolves only if the container exists
    await expectState(page, 'n-dolj', NOTFOUND);
  });

  test('a generated id is not stored in the evidence', async ({ page }) => {
    await captureMail(page);
    await go(page, '/about.html');
    await page.evaluate(() => { document.querySelector('#intro').id = 'x1234567'; });
    await pickWithMouse(page, page.locator('#x1234567'));
    await saveNote(page, 'n-gen');
    // send the note by email: no generated id appears in the text
    await openPanel(page, 'Notes on this page');
    await notePanel(page).filter({ hasText: 'n-gen' }).getByRole('button', { name: 'Send' }).click();
    await page.getByRole('button', { name: 'Open email', exact: true }).click();
    await expect.poll(async () => (await mails(page)).length).toBe(1);
    expect(parseMail((await mails(page))[0]).body).not.toContain('x1234567');
    // changing the generated id keeps the note (same selector, same label)
    await page.evaluate(() => { document.querySelector('#x1234567').id = 'x7654321'; });
    await expectState(page, 'n-gen', RES);
  });
});

test.describe('picker and normal use', () => {
  test('mouse pick does not click the page; page works after pick mode closes', async ({ page }) => {
    await go(page, '/form.html');
    await openPanel(page, 'Notes on this page');
    await page.getByRole('button', { name: 'Pick an element' }).click();
    await page.locator('.bar').waitFor();
    await page.waitForTimeout(100);
    await page.locator('#count').click();            // pick mode: this click picks, it does not count
    await page.locator('textarea').waitFor();
    await expect(page.locator('#count')).toHaveText('0 clicks');
    await page.getByRole('button', { name: 'Cancel' }).click();
    // picker again: a submit button and a link must not act
    await page.getByRole('button', { name: 'Pick an element' }).click();
    await page.locator('.bar').waitFor();
    await page.waitForTimeout(100);
    await page.getByRole('button', { name: 'Search' }).click();
    await page.locator('textarea').waitFor();
    await expect(page.locator('#out')).toHaveText('');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Pick an element' }).click();
    await page.locator('.bar').waitFor();
    await page.waitForTimeout(100);
    await page.locator('a[href="#section2"]').click();
    await page.locator('textarea').waitFor();
    expect(page.url()).not.toContain('#section2');
    await page.getByRole('button', { name: 'Cancel' }).click();
    // Escape cancels a running picker
    await page.getByRole('button', { name: 'Pick an element' }).click();
    await page.locator('.bar').waitFor();
    await page.waitForTimeout(100);
    await page.keyboard.press('Escape');
    await expect(page.locator('.bar')).toHaveCount(0);
    // ordinary use resumes
    await page.locator('#count').click();
    await expect(page.locator('#count')).toHaveText('1 clicks');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.locator('#out')).toHaveText('Submitted: census');
    await page.locator('a[href="#section2"]').click();
    expect(page.url()).toContain('#section2');
    await page.locator('#ext').evaluate((a) => a.removeAttribute('target')); // keep the test in one tab
    // a link also works as a link (navigate to a page of the demo)
    await page.goto('/links.html'); await page.waitForSelector('pinz-root', { state: 'attached' });
    await page.getByRole('link', { name: 'About page' }).click();
    await expect(page).toHaveURL(/\/about\.html$/);
  });

  test('keyboard: open the panel, pick with arrows and Enter, Escape cancels', async ({ page }) => {
    await go(page, '/links.html');
    await page.locator('.launcher').focus();
    await page.keyboard.press('Enter');
    await page.locator('[role=tab]', { hasText: 'Notes on this page' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Pick an element' }).focus();
    await page.keyboard.press('Enter');
    await page.locator('.bar').waitFor();
    await page.waitForTimeout(100);
    await expect(page.locator('.sr')).toContainText('Current:');
    await page.keyboard.press('Escape');
    await expect(page.locator('.bar')).toHaveCount(0);
    await expect(page.locator('.panel')).toBeVisible(); // the panel comes back
    // pick again: ArrowDown/ArrowRight move, Enter picks
    await page.getByRole('button', { name: 'Pick an element' }).focus();
    await page.keyboard.press('Enter');
    await page.locator('.bar').waitFor();
    await page.waitForTimeout(100);
    const before = await page.locator('.sr').innerText();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.sr')).not.toHaveText(before);
    const current = (await page.locator('.sr').innerText()).replace('Current: ', '');
    await page.keyboard.press('Enter');
    await expect(page.locator('textarea')).toBeVisible();
    await expect(page.locator('.note .meta').first()).toContainText(current.replace(/^<\w+>\s*/, '').slice(0, 10));
    await page.locator('textarea').fill('key note');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // Save
    await expect(notePanel(page).filter({ hasText: 'key note' })).toHaveCount(1);
  });
});

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('feedback form and picker work with taps', async ({ page }) => {
    const msg = uid('touch');
    await captureMail(page);
    await go(page, '/form.html');
    await page.locator('.launcher').tap();
    await page.locator('[role=tab]', { hasText: 'Send feedback' }).tap();
    await page.getByLabel('Message').tap();
    await page.getByLabel('Message').fill(msg);
    await page.getByRole('button', { name: 'Open email', exact: true }).tap();
    await expect.poll(async () => (await mails(page)).length).toBe(1);
    expect(parseMail((await mails(page))[0]).body).toContain(msg);
    // picker: a tap on a page button picks it and does not press it
    await page.locator('[role=tab]', { hasText: 'Notes on this page' }).tap();
    await page.getByRole('button', { name: 'Pick an element' }).tap();
    await page.locator('.bar').waitFor();
    await page.waitForTimeout(150);
    await page.locator('#count').tap();
    await page.locator('textarea').waitFor();
    await expect(page.locator('#count')).toHaveText('0 clicks');
    await page.locator('textarea').fill('touch note');
    await page.getByRole('button', { name: 'Save', exact: true }).tap();
    await expect(notePanel(page).filter({ hasText: 'touch note' })).toHaveCount(1);
    // after the picker the page responds to taps
    await page.locator('.launcher').tap();
    await page.locator('#count').tap();
    await expect(page.locator('#count')).toHaveText('1 clicks');
  });
});
