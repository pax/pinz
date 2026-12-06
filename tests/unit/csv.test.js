import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv, parseCsv, neutralize } from '../../src/annotate/csv.js';

test('formula neutralization', () => {
  for (const s of ['=1+1', '+1', '-1', '@SUM(A1)', '\tx', '\rx']) assert.equal(neutralize(s), "'" + s);
  for (const s of ['a=1', 'plain', '', "'x"]) assert.equal(neutralize(s), s);
});

test('writer: BOM, CRLF, quoting, neutralized cells', () => {
  const out = toCsv(['a', 'b'], [['x,y', 'say "hi"'], ['line1\nline2', '=cmd()'], [null, 'ț ă']]);
  assert.equal(out, '﻿a,b\r\n"x,y","say ""hi"""\r\n"line1\nline2",\'=cmd()\r\n,ț ă\r\n');
});

test('parser: BOM, quoted multiline cells, doubled quotes, CRLF and LF, no final newline', () => {
  const rows = parseCsv('﻿a,b,c\r\n1,"two\r\nlines","q""x"\n3,,5');
  assert.deepEqual(rows, [['a', 'b', 'c'], ['1', 'two\r\nlines', 'q"x'], ['3', '', '5']]);
});

test('parser: empty lines are skipped, a quoted empty cell stays a row', () => {
  assert.deepEqual(parseCsv('a\n\n""\n'), [['a'], ['']]);
  assert.deepEqual(parseCsv(''), []);
});

test('round trip keeps Unicode and multiline text', () => {
  const rows = [['id', 'note'], ['1', 'Ștefan\n"citat", virgulă'], ['2', '']];
  assert.deepEqual(parseCsv(toCsv(rows[0], rows.slice(1))), rows);
});
