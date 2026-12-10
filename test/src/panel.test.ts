import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Param = { key: string; value: string; enabled: boolean };
// panel.js = JS vanilla webview; fungsi murninya diekspor lewat module.exports saat di-require di Node
const panel = require(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.js')) as {
  urlToParams(url: string): Param[];
  paramsToUrl(url: string, params: Param[]): string;
  tokenClass(name: string, vars: Vars, file: string[]): string;
  segments(text: string, vars: Vars, file: string[]): { text: string; name?: string; cls?: string }[];
  completionPrefix(before: string): string | undefined;
  bodyError(text: string, type: string): { start: number; end: number; message: string } | undefined;
  jsonRanges(text: string): { start: number; end: number; val: string }[];
  applyRanges(segs: { text: string; name?: string }[], ranges: { start: number; end: number; val: unknown }[], prop: string): Record<string, unknown>[];
  indentEdit(text: string, start: number, end: number, outdent: boolean): { from: number; to: number; insert: string; selStart: number; selEnd: number };
  enterIndent(text: string, caret: number): string;
  layoutGrid(layout: string, size: number | undefined, total: number): { rows: string; cols: string };
  markSegments(segs: { text: string; name?: string; cls?: string }[], start: number, end: number): { text: string; name?: string; cls?: string; err?: boolean }[];
  jsonRows(html: string): string;
  fitTabs(widths: number[], avail: number, active: number, moreW: number): boolean[];
  hiddenRows(ends: number[], shut: boolean[]): boolean[];
  foldRanges(text: string): { line: number; from: number; to: number }[];
  unfold(text: string, hidden: Map<string, string>): string;
  realLines(text: string, hidden: Map<string, string>): number[];
  bracketMatch(text: string, caret: number): [number, number] | undefined;
  snippetSegments(text: string): { text: string; cls: string }[][];
};
type Vars = { ok: string[]; nulls: string[]; names: string[] };

test('request panel: Send berlabel teks, Cancel berlabel teks', () => {
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = readFileSync(join(dir, 'panel.js'), 'utf8');
  const send = html.match(/<button[^>]*id="send"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
  assert.match(send, /aria-label="Send request"/);
  assert.match(send, /title="Send \(Ctrl\+Enter\)"/);
  assert.match(send, /<span id="sendText">Send<\/span>/);
  assert.match(js, /Cancel request/);
  assert.match(js, /Cancel \(Escape\)/);
  assert.match(js, /Send request/);
  assert.match(js, /Send \(Ctrl\+Enter\)/);
});

test('urlToParams: query URL jadi baris Params (nilai mentah, {{var}} utuh)', () => {
  assert.deepEqual(panel.urlToParams('https://a.test/p?x=1&user={{username}}&flag&e=a%20b#top'), [
    { key: 'x', value: '1', enabled: true },
    { key: 'user', value: '{{username}}', enabled: true },
    { key: 'flag', value: '', enabled: true },
    { key: 'e', value: 'a%20b', enabled: true },
  ]);
  assert.deepEqual(panel.urlToParams('https://a.test/p'), []);
  assert.deepEqual(panel.urlToParams('{{baseUrl}}/p?q=a=b'), [{ key: 'q', value: 'a=b', enabled: true }]);
});

test('paramsToUrl: Params aktif ditulis ulang ke URL, fragment & base tetap; nonaktif tidak masuk URL', () => {
  const params: Param[] = [
    { key: 'x', value: '2', enabled: true },
    { key: 'debug', value: 'true', enabled: false },
    { key: 'flag', value: '', enabled: true },
    { key: '', value: '', enabled: true },
  ];
  assert.equal(panel.paramsToUrl('https://a.test/p?old=1#top', params), 'https://a.test/p?x=2&flag#top');
  assert.equal(panel.paramsToUrl('https://a.test/p?old=1', []), 'https://a.test/p');
  assert.equal(panel.paramsToUrl('{{baseUrl}}/p', [{ key: 'q', value: '{{v}}', enabled: true }]), '{{baseUrl}}/p?q={{v}}');
});

test('URL ↔ Params bolak-balik tanpa perubahan', () => {
  for (const url of ['https://a.test/p?x=1&y=2', 'https://a.test/?a&b', '{{base}}/x?q={{q}}#f']) {
    assert.equal(panel.paramsToUrl(url, panel.urlToParams(url)), url);
  }
});

type Header = { name: string; value: string; enabled: boolean };
type Req = { headers: Header[]; body: string; bodyType: string };
const body = panel as unknown as {
  setBodyType(req: Req, type: string, stash?: string): string;
  xmlRanges(text: string): { start: number; end: number; val: string }[];
  formToRows(body: string): Param[];
  rowsToForm(rows: Param[]): string;
};
const ct = (r: Req) => r.headers.filter((h) => h.enabled && h.name.toLowerCase() === 'content-type').map((h) => h.value);

test('setBodyType: JSON / text / XML / form mengatur Content-Type (satu saja), none menghapus header + body', () => {
  const r: Req = { headers: [{ name: 'Accept', value: '*/*', enabled: true }], body: '{"a":1}', bodyType: 'text' };
  body.setBodyType(r, 'json');
  assert.deepEqual(ct(r), ['application/json']);
  assert.equal(r.bodyType, 'json');
  r.headers.find((h) => h.name === 'Content-Type')!.value = 'application/json; charset=utf-8';
  body.setBodyType(r, 'json');
  assert.deepEqual(ct(r), ['application/json; charset=utf-8'], 'jenis sama: nilai user dipertahankan');
  body.setBodyType(r, 'xml');
  assert.deepEqual(ct(r), ['application/xml']);
  body.setBodyType(r, 'text');
  assert.deepEqual(ct(r), ['text/plain']);
  body.setBodyType(r, 'form');
  assert.deepEqual(ct(r), ['application/x-www-form-urlencoded']);
  assert.equal(r.body, '{"a":1}', 'ganti jenis tidak menghapus body');
  body.setBodyType(r, 'none');
  assert.deepEqual(ct(r), []);
  assert.equal(r.body, '');
  assert.equal(r.bodyType, 'none');
  assert.deepEqual(r.headers.map((h) => h.name), ['Accept']);
});

test('x-www-form-urlencoded: body ↔ baris key/value, {{var}} tidak di-encode', () => {
  assert.deepEqual(body.formToRows('a=1&b=x%20y&e+f=g+h&flag&bad=%E0&v={{token}}'), [
    { key: 'a', value: '1', enabled: true },
    { key: 'b', value: 'x y', enabled: true },
    { key: 'e f', value: 'g h', enabled: true },
    { key: 'flag', value: '', enabled: true },
    { key: 'bad', value: '%E0', enabled: true },
    { key: 'v', value: '{{token}}', enabled: true },
  ]);
  assert.equal(body.rowsToForm([
    { key: 'name', value: 'a b&c=d', enabled: true },
    { key: 'off', value: '1', enabled: false },
    { key: 'v', value: 'x{{token}}y', enabled: true },
    { key: '', value: '', enabled: true },
  ]), 'name=a%20b%26c%3Dd&v=x{{token}}y');
  assert.deepEqual(body.formToRows(''), []);
});

const vars: Vars = { ok: ['baseUrl'], nulls: ['apiKey'], names: ['apiKey', 'baseUrl'] };

test('token panel: warna ok / NULL / tidak ada / dinamis (variabel file = ok); ikut Environment aktif', () => {
  assert.deepEqual(['baseUrl', 'apiKey', 'nope', '$guid', '$nope', 'host'].map((n) => panel.tokenClass(n, vars, ['host'])), ['ok', 'null', 'missing', 'dyn', 'missing', 'ok']);
  // ganti Environment: host mengirim daftar baru, warna ikut
  assert.equal(panel.tokenClass('apiKey', { ok: ['apiKey'], nulls: [], names: [] }, []), 'ok');
});

test('token panel: segments memotong teks field jadi teks biasa + token (posisi utuh untuk mirror)', () => {
  const segs = panel.segments('{{baseUrl}}/x?k={{ apiKey }}&r={{$randomInt 1 9}}', vars, []);
  assert.deepEqual(segs, [
    { text: '{{baseUrl}}', name: 'baseUrl', cls: 'ok' }, { text: '/x?k=' }, { text: '{{ apiKey }}', name: 'apiKey', cls: 'null' },
    { text: '&r=' }, { text: '{{$randomInt 1 9}}', name: '$randomInt', cls: 'dyn' },
  ]);
  assert.equal(segs.map((x) => x.text).join(''), '{{baseUrl}}/x?k={{ apiKey }}&r={{$randomInt 1 9}}');
  assert.deepEqual(panel.segments('plain', vars, []), [{ text: 'plain' }]);
});

test('autocomplete {{ di panel: awalan nama sebelum kursor', () => {
  assert.equal(panel.completionPrefix('GET {{'), '');
  assert.equal(panel.completionPrefix('GET {{ bas'), 'bas');
  assert.equal(panel.completionPrefix('GET {{base}}/x'), undefined);
  assert.equal(panel.completionPrefix('x {'), undefined);
});

test('tab Scripts: insertAt (snippet / Tab di kursor, menggantikan seleksi) + nomor baris', () => {
  const p = panel as unknown as { insertAt(t: string, s: number, e: number, ins: string): { text: string; caret: number }; lineNumbers(t: string): string };
  assert.deepEqual(p.insertAt('ab\ncd', 3, 3, 'x();\n'), { text: 'ab\nx();\ncd', caret: 8 });
  assert.deepEqual(p.insertAt('abcd', 1, 3, '  '), { text: 'a  d', caret: 3 });
  assert.equal(p.lineNumbers('a\nb\n'), '1\n2\n3');
  assert.equal(p.lineNumbers(''), '1');
});

test('loadingState: running / queued / cancelling / selesai (label tahap, sub-teks, tombol Cancel)', () => {
  const p = panel as unknown as { loadingState(view: unknown, cancelling: boolean): { hidden: boolean; text: string; sub: string; cancel: string; disabled: boolean } };
  assert.deepEqual(p.loadingState({ kind: 'running', label: 'POST /pos/log/post · uat' }, false), { hidden: false, text: 'Sending request', sub: 'POST /pos/log/post · uat', cancel: 'Cancel', disabled: false });
  assert.deepEqual(p.loadingState({ kind: 'running', label: 'GET /x', stage: 'Following redirect 2/10' }, false).text, 'Following redirect 2/10');
  assert.deepEqual(p.loadingState({ kind: 'queued', label: 'GET /x', position: 'Queued 2/8' }, false).text, 'Queued 2/8');
  assert.deepEqual(p.loadingState({ kind: 'running', label: 'GET /x' }, true), { hidden: false, text: 'Sending request', sub: 'GET /x', cancel: 'Cancelling…', disabled: true });
  assert.equal(p.loadingState({ kind: 'response' }, false).hidden, true);
  assert.equal(p.loadingState(undefined, false).hidden, true);
});

test('othersText: loading sebaris untuk request di tab lain', () => {
  const p = panel as unknown as { othersText(n: number): string };
  assert.deepEqual([p.othersText(0), p.othersText(1), p.othersText(3)], ['', '1 other request running', '3 other requests running']);
});

test('review R1/R2: petunjuk di bawah URL diganti popup bantuan; daftar pilihan select mengikuti tema', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.ok(!html.includes('<p class="hint">'), 'teks petunjuk di bawah URL dihapus');
  assert.match(html, /id="help"[^>]*aria-describedby="helpPop"/);
  assert.match(html, /id="helpPop" role="tooltip"[\s\S]*curl …[\s\S]*Ctrl\+Enter[\s\S]*\{\{/);
  assert.match(html, /\.help:hover > \.helppop, \.help:focus-within > \.helppop \{ display: block/);
  assert.match(html, /option \{ background-color: var\(--vscode-dropdown-background/);
  assert.match(html, /body\.vscode-dark \{ color-scheme: dark; \}/);
  assert.doesNotMatch(html, /grid-template-rows: auto auto auto minmax/, 'baris grid petunjuk ikut dihapus');
});

test('review R3: clampSplit menjaga tinggi request & response minimum saat batas di-drag', () => {
  const p = panel as unknown as { clampSplit(h: number, total: number): number };
  assert.equal(p.clampSplit(300, 800), 300);
  assert.equal(p.clampSplit(20, 800), 80, 'request minimal 80 px');
  assert.equal(p.clampSplit(790, 800), 680, 'response minimal 120 px');
  assert.equal(p.clampSplit(500, 150), 80, 'jendela terlalu pendek: request tetap 80 px');
});

test('review R3/R4: sash bisa di-drag (separator), scrollbar ikut tema, toolbar Body punya Beautify', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.match(html, /<div class="sash" id="sash" role="separator" aria-orientation="horizontal"[^>]*tabindex="0"/);
  assert.match(html, /::-webkit-scrollbar-thumb \{ background: var\(--vscode-scrollbarSlider-background/);
  assert.match(html, /<button[^>]*id="beautify"[^>]*>[\s\S]*?Beautify<\/button>/);
  assert.match(html, /\.reqpanes > \.pane \{ flex: 1 1 auto;/);
});

test('review R5: defaultScript = script pertama yang jalan (file ada / inline), This request bila belum ada script', () => {
  const p = panel as unknown as { defaultScript(items: { file: string; source: string; exists: boolean }[]): { file: string } | undefined };
  const own = { file: '/w/r.pre-request.js', source: 'own', exists: false };
  assert.equal(p.defaultScript([{ file: '/w/pre-request.js', source: 'folder', exists: true }, { file: '/w/a.js', source: 'line', exists: true }, own])?.file, '/w/pre-request.js');
  assert.equal(p.defaultScript([{ file: '/w/nope.js', source: 'line', exists: false }, { file: '/w/a.js', source: 'line', exists: true }, own])?.file, '/w/a.js', 'file yang tidak ada dilewati');
  assert.equal(p.defaultScript([{ file: '', source: 'inline', exists: true }, own])?.file, '', 'inline ikut');
  assert.equal(p.defaultScript([own]), own, 'belum ada script: This request (kosong)');
  assert.equal(p.defaultScript([{ file: '/w/r.pre-request.js', source: 'own', exists: true }])?.file, '/w/r.pre-request.js');
});

test('review R6: urutan Tab tabel key/value = Key → Value → ✕ → Key baris berikutnya', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  assert.match(fs.readFileSync(join(dir, 'panel.html'), 'utf8'), /\.kv tr:hover \.del, \.kv tr:focus-within \.del \{ visibility: visible; \}/);
  assert.match(fs.readFileSync(join(dir, 'panel.js'), 'utf8'), /el\('input', \{ type: 'checkbox', checked: row\.enabled, title: '[^']*', tabIndex: -1 \}\)/);
});

test('review R25: tabel key/value (Params / Headers / form): Value tidak bisa diisi selama Key kosong', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  assert.match(js, /const lockValue = \(\) => \{ v\.disabled = !row\[keyName\]; v\.title = v\.disabled \? 'Fill in the Key first' : ''; \};/);
  assert.match(js, /k\.oninput = \(\) => \{ live\(\); row\[keyName\] = k\.value; lockValue\(\); onChange\(false\); \};/);
  assert.match(fs.readFileSync(join(dir, 'panel.html'), 'utf8'), /\.kv input\[type=text\]:disabled \{[^}]*cursor: not-allowed;[^}]*\}/);
});

test('review R26: baris URL ringkas: semua kontrol setinggi --ctl-h, Send ikon 32px, hitungan tab jadi badge', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const css = fs.readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8');
  // Send 32px & badge hitungan diganti konsep A (R29); yang tetap: tinggi baris URL dari --ctl-h
  assert.match(css, /\.urlbox \{[^}]*height: var\(--ctl-h\);/);
});

test('review R28: bodyError JSON: posisi + pesan Line/column, {{variable}} boleh jadi nilai', () => {
  const e = panel.bodyError('{\n  name: "exel"\n}', 'json')!;
  assert.deepEqual([e.start, e.end], [4, 8], 'kata name digaris merah');
  assert.match(e.message, /^Line 2, column 3: Expected a double-quoted property name/);
  assert.match(panel.bodyError('{"a":1,}', 'json')!.message, /^Line 1, column 7: Trailing comma/);
  assert.deepEqual([panel.bodyError('{"a":1,}', 'json')!.start], [6]);
  const end = panel.bodyError('{"a":\n', 'json')!;
  assert.match(end.message, /Unexpected end of JSON/);
  assert.equal(end.start, 4, 'akhir teks: tanda di karakter terakhir yang bukan spasi');
  assert.match(panel.bodyError('{"a":tru}', 'json')!.message, /Unexpected character 't'/);
  assert.match(panel.bodyError('{"a":"x\ny"}', 'json')!.message, /Unterminated string/);
  assert.match(panel.bodyError('{"a":1} x', 'json')!.message, /Unexpected content after JSON/);
  for (const ok of ['', '  ', '{{body}}', '{"a": {{v}}, "b": "{{w}}", "c": [1, -2.5e3, true, null]}', '[]']) assert.equal(panel.bodyError(ok, 'json'), undefined, ok);
  assert.equal(panel.bodyError('{bad', 'text'), undefined, 'jenis lain tidak dicek');
});

test('review R28: bodyError XML: tag penutup tidak cocok / tidak ditutup / < tanpa >', () => {
  const x = panel.bodyError('<a>\n  <b>1</a>', 'xml')!;
  assert.match(x.message, /^Line 2, column 7: Closing tag <\/a> does not match <b>/);
  assert.deepEqual([x.start, x.end], [10, 14]);
  assert.match(panel.bodyError('<a><b/>', 'xml')!.message, /^Line 1, column 1: Tag <a> is not closed/);
  assert.match(panel.bodyError('<a', 'xml')!.message, /Unclosed '<'/);
  assert.match(panel.bodyError('</a>', 'xml')!.message, /Unexpected closing tag <\/a>/);
  for (const ok of ['', '<?xml version="1.0"?>\n<!-- c <x> -->\n<a x="1>2"><![CDATA[<b>]]><c/>{{v}}</a>', '<!DOCTYPE a><a/>']) assert.equal(panel.bodyError(ok, 'xml'), undefined, ok);
});

test('review R28: editor Body: pesan error di bawah editor + garis bergelombang merah + border merah', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  assert.match(html, /<span class="note err" id="bodyErr" role="status" hidden><\/span>/);
  assert.match(html, /\.synerr \{ text-decoration: underline wavy var\(--err\);/);
  assert.match(html, /\.bodyed:has\(\.bad\) \{ border-color: var\(--err\); \}/);
  assert.match(fs.readFileSync(join(dir, 'panel.js'), 'utf8'), /\$\('bodyText'\)\.oninput = \(\) => \{[^}]*paintBodyError\(\);/);
});

test('review R28: markSegments memotong segmen mirror untuk garis merah (token variable tetap utuh)', () => {
  const segs = [{ text: '{"a": ' }, { text: '{{v}}', name: 'v', cls: 'ok' }, { text: ' x}' }];
  assert.deepEqual(panel.markSegments(segs, 12, 13), [{ text: '{"a": ' }, { text: '{{v}}', name: 'v', cls: 'ok' }, { text: ' ' }, { text: 'x', err: true }, { text: '}' }]);
  assert.deepEqual(panel.markSegments([{ text: 'abc' }], 0, 3), [{ text: 'abc', err: true }]);
});

test('review R29: body none = empty state (+ JSON / + Form / + Text), Send idle / Cancel', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  assert.match(html, /<div class="bodyempty" id="bodyEmpty" hidden>/);
  for (const t of ['json', 'form', 'text']) assert.match(html, new RegExp(`<button class="btn ghost sm" type="button" data-bt="${t}">`), t);
  assert.match(js, /\$\('bodyEmpty'\)\.hidden = ui\.kind !== 'none';/);
  assert.match(js, /for \(const b of \$\('bodyEmpty'\)\.querySelectorAll\('button'\)\)/);
  assert.match(js, /\$\('sendIdle'\)\.hidden = running;/);
});

test('review R30: UI panel datar: Send menempel di kanan bar URL, Save tombol teks + titik, tab garis bawah + angka kecil, Beautify berikon, empty state response', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  const bar = html.slice(html.indexOf('<div class="urlbox">'), html.indexOf('id="save"'));
  assert.match(bar, /<button class="btn pri" id="send"[^>]*><span id="sendIdle"><span id="sendText">Send<\/span><\/span>/, 'Send teks, di dalam bar');
  assert.match(html, /#send \{[^}]*align-self: stretch;[^}]*border-radius: 0 5px 5px 0;/);
  assert.match(html, /<button class="btn ghost" id="save" type="button" title="Save \(Ctrl\+S\)" aria-label="Save" disabled>Save<span class="dirty"><\/span><\/button>/);
  assert.match(html, /\.subtabs button\.on \{[^}]*border-bottom-color: var\(--focus\);/);
  assert.match(html, /\.subtabs \.n \{[^}]*vertical-align: super;/);
  assert.match(html, /<button class="btn link" id="beautify" type="button" title="Format the JSON \/ XML body \(Shift\+Alt\+F\)" hidden><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>Beautify<\/button>/);
  assert.match(html, /<div class="empty" id="resEmpty"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><p>Enter the URL and click Send to get a response<\/p><\/div>/);
  assert.doesNotMatch(html, /\.resp \{[^}]*border-radius/, 'response tidak lagi dalam kartu');
});

test('review R31: editor body JSON: warna sintaks per rentang (key / string / angka / literal), {{variable}} di luar string dilewati', () => {
  const r = (t: string) => panel.jsonRanges(t).map((x) => `${x.start}-${x.end}:${x.val}`);
  assert.deepEqual(r('{"a": 1, "b": "x", "c": true}'), ['1-4:k', '6-7:n', '9-12:k', '14-17:s', '19-22:k', '24-28:l']);
  assert.deepEqual(r('{"a": {{v}}, "t": "x {{w}}"}'), ['1-4:k', '13-16:k', '18-27:s']);
  assert.deepEqual(r('{"a": "x\\"y", "b": -1.5e3}'), ['1-4:k', '6-12:s', '14-17:k', '19-25:n']);
  assert.deepEqual(r('"open'), ['0-5:s'], 'string belum ditutup diwarnai sampai akhir');
});

test('review R31: applyRanges memotong segmen mirror per rentang; token variable tetap utuh', () => {
  const segs = [{ text: '{"a": ' }, { text: '{{v}}', name: 'v' }, { text: ', "b": 2}' }];
  assert.deepEqual(panel.applyRanges(segs, [{ start: 1, end: 4, val: 'k' }, { start: 13, end: 16, val: 'k' }, { start: 18, end: 19, val: 'n' }], 'j'), [
    { text: '{' }, { text: '"a"', j: 'k' }, { text: ': ' }, { text: '{{v}}', name: 'v' }, { text: ', ' }, { text: '"b"', j: 'k' }, { text: ': ' }, { text: '2', j: 'n' }, { text: '}' },
  ]);
});

test('review R31: Tab / Shift+Tab di banyak baris = indent / outdent 2 spasi; Enter mengikuti indentasi (+2 setelah { atau [)', () => {
  assert.deepEqual(panel.indentEdit('a\nb\nc', 0, 3, false), { from: 0, to: 3, insert: '  a\n  b', selStart: 2, selEnd: 7 });
  assert.deepEqual(panel.indentEdit('  a\n b\nc', 0, 6, true), { from: 0, to: 6, insert: 'a\nb', selStart: 0, selEnd: 3 });
  assert.deepEqual(panel.indentEdit('x\n    y', 6, 6, true), { from: 2, to: 7, insert: '  y', selStart: 4, selEnd: 4 }, 'Shift+Tab tanpa seleksi: baris kursor');
  assert.equal(panel.enterIndent('{', 1), '\n  ');
  assert.equal(panel.enterIndent('{\n  "a": 1,', 11), '\n  ');
  assert.equal(panel.enterIndent('{\n  "a": [  ', 12), '\n    ');
  assert.equal(panel.enterIndent('abc', 3), '\n');
});

test('review R31: editor body: gutter nomor baris, tanpa wrap, Tab / Enter lewat insertText (Undo tetap jalan)', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  assert.match(html, /<div class="bodyed" id="bodyEd">(?:<div class="findbar"[\s\S]*?<\/div><\/div><\/div>)?<pre id="bodyGutter" aria-hidden="true">1<\/pre><textarea id="bodyText" spellcheck="false" wrap="off"/);
  assert.match(js, /document\.execCommand\('insertText', false,/);
  assert.match(js, /\$\('bodyGutter'\)\.innerHTML = realLines\(/, 'gutter = nomor baris asli (lipatan ikut dihitung)');
});

test('review R32: layoutGrid: single = baris (tinggi request), two = kolom (lebar request), panel / tanpa ukuran = bawaan CSS', () => {
  assert.deepEqual(panel.layoutGrid('single', 300, 800), { rows: 'auto auto 300px 5px minmax(120px, 1fr)', cols: '' });
  assert.deepEqual(panel.layoutGrid('single', undefined, 800), { rows: '', cols: '' });
  assert.deepEqual(panel.layoutGrid('two', 500, 1200), { rows: '', cols: '500px 5px minmax(240px, 1fr)' });
  assert.deepEqual(panel.layoutGrid('two', 50, 1200), { rows: '', cols: '240px 5px minmax(240px, 1fr)' }, 'lebar request minimal 240');
  assert.deepEqual(panel.layoutGrid('panel', 300, 800), { rows: '', cols: '' });
});

test('review R32/R33: tombol layout (Single pane / Two pane / Bottom panel), CSS per layout, mode response saja', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  assert.match(html, /<button class="ibtn" id="layoutBtn" type="button" title="Response layout" aria-label="Response layout" aria-haspopup="menu"/);
  for (const [l, label] of [['single', 'Single pane view'], ['two', 'Two pane view'], ['panel', 'Bottom panel \\(next to Terminal\\)']]) {
    assert.match(html, new RegExp(`<button type="button" role="menuitemradio" data-l="${l}"[^>]*>[\\s\\S]*?${label}</button>`), l);
  }
  assert.match(html, /body\.l-two \{[^}]*grid-template-columns:/);
  assert.match(html, /body\.l-panel \.resp, body\.l-panel \.sash \{ display: none; \}/);
  assert.match(html, /body\.only-resp \.urlrow, body\.only-resp #reqTabs, body\.only-resp \.reqpanes, body\.only-resp \.sash/);
  assert.match(js, /post\(\{ type: 'layout', layout: b\.dataset\.l \}\)/);
  assert.match(js, /if \(m\.type === 'layout'\) applyLayout\(m\.layout\);/);
  assert.match(js, /if \(m\.type === 'mode'\) document\.body\.classList\.toggle\('only-resp', !!m\.responseOnly\);/);
});

test('review R7: body form / none menyembunyikan pembungkus editor teks (bukan hanya textarea)', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  // .vwrap.area { display: flex } punya bobot sama: aturan hidden harus lebih kuat
  assert.match(fs.readFileSync(join(dir, 'panel.html'), 'utf8'), /\.vwrap\[hidden\], \.vwrap\.area\[hidden\] \{ display: none; \}/);
  assert.match(fs.readFileSync(join(dir, 'panel.js'), 'utf8'), /\$\('bodyText'\)\.closest\('\.vwrap'\)\.hidden = \$\('bodyText'\)\.hidden;/);
});

test('review R8: highlightJs mewarnai keyword / string / angka / komentar / fungsi / httpme, teks di-escape, isi tidak berubah', () => {
  const p = panel as unknown as { highlightJs(code: string): string };
  const code = "// note <b>\nconst x = await httpme.response.json(); /* a */\nif (x.n > 2) console.log(`t ${x}`, 'q\\'s', 1.5e3);\n";
  const html = p.highlightJs(code);
  assert.match(html, /<span class="j-c">\/\/ note &lt;b&gt;<\/span>/);
  assert.match(html, /<span class="j-k">const<\/span> x = <span class="j-k">await<\/span> <span class="j-h">httpme<\/span>\.response\.<span class="j-f">json<\/span>\(\);/);
  assert.match(html, /<span class="j-c">\/\* a \*\/<\/span>/);
  assert.match(html, /<span class="j-k">if<\/span> \(x\.n &gt; <span class="j-n">2<\/span>\)/);
  assert.match(html, /<span class="j-s">`t \$\{x\}`<\/span>, <span class="j-s">'q\\'s'<\/span>, <span class="j-n">1\.5e3<\/span>/);
  const text = html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  assert.equal(text, code, 'tanpa tag = teks asli (posisi karakter sama dengan textarea)');
});

test('review R9: tombol Copy di bar response', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.match(html, /<button[^>]*id="copyBody"[^>]*aria-label="Copy response body"[^>]*><svg[\s\S]*?<\/svg><\/button>/, 'R10: ikon saja');
});

test('review R12: tombol hapus / lepas memakai ikon tempat sampah, bukan ✕', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  for (const f of ['panel.js', 'environment.js']) {
    const js = fs.readFileSync(join(dir, f), 'utf8');
    assert.doesNotMatch(js, /textContent: '✕'/, f);
    assert.match(js, /const TRASH = '<svg/, f);
  }
  const pkg = JSON.parse(fs.readFileSync(join(__dirname, '..', '..', '..', 'package.json'), 'utf8'));
  assert.equal(pkg.contributes.commands.find((c: { command: string }) => c.command === 'httpme.clearCookies').icon, '$(trash)');
});

test('review R34: bar URL tanpa garis ganda; method = pill + menu custom berwarna', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  assert.match(html, /\.urlbox input:focus-visible, \.urlbox button:focus-visible \{ outline: none; \}/, 'fokus cukup border .urlbox');
  assert.doesNotMatch(html, /<select id="method"/, 'select native diganti');
  assert.match(html, /<button class="mbtn" id="method" type="button" aria-label="Method" aria-haspopup="menu" aria-expanded="false"><span id="methodText"><\/span><svg[^>]*aria-hidden="true"/);
  assert.match(html, /<div class="mmenu" id="methodMenu" role="menu" aria-label="Method" hidden><\/div>/);
  assert.match(html, /\.mbtn \{[^}]*background: color-mix\(in srgb, currentColor 14%, transparent\);/, 'pill tint warna method');
  assert.doesNotMatch(html, /border-right: 1px solid var\(--line\); border-radius: 5px 0 0 5px/, 'garis pemisah method dihapus');
  assert.match(js, /role: 'menuitemradio'/);
  assert.match(js, /ArrowDown/);
});

test('review R36: bracketMatch: pasangan kurung di kursor (sebelum / sesudah), abaikan string dan {{var}}', () => {
  const t = '{"a": [1, "]{"], "v": {{x}}}';
  assert.deepEqual(panel.bracketMatch(t, 0), [0, t.length - 1], 'kursor sebelum {');
  assert.deepEqual(panel.bracketMatch(t, t.length), [0, t.length - 1], 'kursor sesudah }');
  assert.deepEqual(panel.bracketMatch(t, 6), [6, 14], 'kursor sebelum [');
  assert.deepEqual(panel.bracketMatch(t, 15), [6, 14], 'kursor sesudah ]');
  assert.equal(panel.bracketMatch(t, 3), undefined, 'bukan di kurung');
  assert.equal(panel.bracketMatch(t, 12), undefined, 'kurung di dalam string');
  assert.equal(panel.bracketMatch('{ [ }', 0), undefined, 'tidak berpasangan');
});

test('review R36: tombol Expand all / Collapse all di response + highlight pasangan kurung body', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  assert.match(html, /<button class="icon-btn" id="expandAll" type="button" title="Expand all" aria-label="Expand all" hidden>/);
  assert.match(html, /<button class="icon-btn" id="collapseAll" type="button" title="Collapse all \(Alt\+click an arrow to fold its children\)" aria-label="Collapse all" hidden>/);
  assert.match(html, /\.jx-bm \{/);
  assert.match(js, /bracketMatch\(input\.value, input\.selectionStart\)/);
});

test('review R37: body none lalu kembali ke JSON = body lama kembali (disimpan sementara), Content-Type ikut', () => {
  const r: Req = { headers: [{ name: 'Content-Type', value: 'application/json', enabled: true }], body: '{"a":1}', bodyType: 'json' };
  const kept = body.setBodyType(r, 'none');
  assert.equal(kept, '{"a":1}', 'none mengembalikan body yang dibuang');
  assert.equal(r.body, '');
  body.setBodyType(r, 'json', kept);
  assert.equal(r.body, '{"a":1}');
  assert.deepEqual(ct(r), ['application/json']);
  const t: Req = { headers: [], body: 'baru', bodyType: 'text' };
  body.setBodyType(t, 'json', 'lama');
  assert.equal(t.body, 'baru', 'body yang sudah ada tidak ditimpa');
});

test('review R37: XML: teks bukan XML = error, warna XML di body (tanda, tag, atribut, nilai, komentar), warning saat pilih XML', () => {
  assert.match(panel.bodyError('{"a":1}', 'xml')!.message, /^Line 1, column 1: The body is not XML/);
  assert.equal(panel.bodyError('  <a/>', 'xml'), undefined);
  assert.deepEqual(body.xmlRanges('<a x="1">t<!-- c --></a>').map((r) => [r.val, '<a x="1">t<!-- c --></a>'.slice(r.start, r.end)]), [
    ['p', '<'], ['t', 'a'], ['a', 'x'], ['s', '"1"'], ['p', '>'], ['c', '<!-- c -->'], ['p', '</'], ['t', 'a'], ['p', '>'],
  ]);
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  assert.match(js, /post\(\{ type: 'warn', message: `The body is not valid XML/);
  assert.match(js, /req\.bodyType === 'xml' \? xmlRanges/);
  assert.match(html, /\.jx-t, \.code \.t \{ color: var\(--j-k\); \}/);
  const host = fs.readFileSync(join(__dirname, '..', '..', '..', 'src', 'httpEditor.ts'), 'utf8');
  assert.match(host, /m\.type === 'warn' && typeof m\.message === 'string'\) void vscode\.window\.showWarningMessage\(m\.message\)/);
});

test('review R38: response JSON = baris bergutter (nomor + panah lipat di kiri), ringkasan lipatan lewat data-n', () => {
  const html = '{\n  <span class="k">"a"</span>: [\n    1\n  ],\n  <span class="k">"b"</span>: 2\n}';
  const row = (n: number, lc: string, end?: number) => `<div class="ln${end === undefined ? '' : ' fo'}"${end === undefined ? '' : ` data-end="${end}"`}><span class="gn">${n}</span><span class="gf"></span><span class="lc">${lc}</span></div>`;
  assert.equal(panel.jsonRows(html), [
    row(1, '{<span class="fz" data-n="2 keys">}</span>', 5),
    row(2, '  <span class="k">"a"</span>: [<span class="fz" data-n="1 item">],</span>', 3),
    row(3, '    1'),
    row(4, '  ],'),
    row(5, '  <span class="k">"b"</span>: 2'),
    row(6, '}'),
  ].join(''));
  assert.equal(panel.jsonRows('[]'), row(1, '[]'));
});

test('review R38: hiddenRows: baris di dalam lipatan tertutup disembunyikan (termasuk baris penutup), lipatan bertingkat', () => {
  const ends = [5, 3, -1, -1, -1, -1];
  assert.deepEqual(panel.hiddenRows(ends, [false, true, false, false, false, false]), [false, false, true, true, false, false]);
  assert.deepEqual(panel.hiddenRows(ends, [true, true, false, false, false, false]), [false, true, true, true, true, true]);
});

test('review R38: body: foldRanges dari kurung pembuka di akhir baris, unfold mengembalikan teks asli (bertingkat), realLines = nomor baris asli', () => {
  const t = '{\n  "a": [\n    1\n  ],\n  "b": "{"\n}';
  assert.deepEqual(panel.foldRanges(t), [{ line: 0, from: 1, to: t.length - 1 }, { line: 1, from: 10, to: 19 }]);
  assert.deepEqual(panel.foldRanges('{"a": 1}'), [], 'satu baris tidak bisa dilipat');
  const inner = t.slice(10, 19);
  const shown1 = t.slice(0, 10) + '\uE000' + t.slice(19);
  const hidden = new Map([['\uE000', inner]]);
  assert.equal(panel.unfold(shown1, hidden), t);
  hidden.set('\uE001', shown1.slice(1, shown1.length - 1));
  assert.equal(panel.unfold('{\uE001}', hidden), t, 'lipatan di dalam lipatan');
  assert.deepEqual(panel.realLines(shown1, hidden), [1, 2, 5, 6]);
  assert.equal(panel.unfold('x\uE0FF', hidden), 'x\uE0FF', 'karakter tanpa lipatan dibiarkan');
});

test('review R40: CSS webview tanpa gambar data: (CSP default-src none memblokirnya, ikon lipatan tidak tampil)', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  for (const f of fs.readdirSync(dir).filter((x: string) => x.endsWith('.html'))) assert.doesNotMatch(fs.readFileSync(join(dir, f), 'utf8'), /url\(["']?data:/, f);
});

test('review R41: file multi-request di panel: tab request + Send All (hanya bila > 1 request), tab response per request', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  const host = fs.readFileSync(join(__dirname, '..', '..', '..', 'src', 'httpEditor.ts'), 'utf8');
  assert.match(html, /<div class="reqblocks" id="reqBlocks" hidden><div class="rb-tabs" id="rbTabs" role="tablist" aria-label="Requests"><\/div><button class="ibtn rb-add" id="addReq" type="button" title="Add request to this file"[^>]*>.*?<\/button><button class="btn pri sm" id="sendAll" type="button" title="Send all requests in this file">Send All<\/button><\/div>/);
  assert.match(html, /<div class="rb-tabs resblocks" id="resBlocks" role="tablist" aria-label="Responses" hidden><\/div>/);
  assert.doesNotMatch(html, /id="multi"/, 'banner "Open as Text" diganti tab');
  assert.match(js, /\$\('reqBlocks'\)\.hidden = !blocks\.length;/, 'bar request tetap tampil untuk 1 request');
  assert.match(js, /\$\('sendAll'\)\.hidden = blocks\.length < 2;/);
  assert.match(host, /if \(!blocks\.length\) return \[\];/, 'blockTabs: tab juga untuk file 1 request');
  assert.match(js, /post\(\{ type: 'pickBlock', index: i \}\)/);
  assert.match(js, /post\(\{ type: allRunning \? 'cancelAll' : 'sendAll' \}\)/);
  assert.match(host, /m\.type === 'pickBlock' && typeof m\.index === 'number'/);
  assert.match(host, /else if \(m\.type === 'sendAll'\) await sendAll\(doc\)/);
  assert.match(host, /replaceBlock\(doc\.getText\(\), typeof m\.index === 'number' \? m\.index : active, req\)/, 'edit memakai blok asal edit (tab bisa pindah dari host)');
  assert.match(js, /post\(\{ type: 'edit', req, index: activeBlock \}\)/);
});

test('review R42: tab request yang belum dikirim tidak menampilkan response request lain (view null, bukan undefined yang hilang di postMessage)', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const root = join(__dirname, '..', '..', '..');
  const host = fs.readFileSync(join(root, 'src', 'httpEditor.ts'), 'utf8');
  const js = fs.readFileSync(join(root, 'media', 'webview', 'panel.js'), 'utf8');
  assert.match(host, /postMessage\(\{ type: 'view', view: docs\.get\(key\)\?\.view \?\? null \}\)/);
  assert.match(host, /postMessage\(\{ type: 'view', view: s\?\.view \?\? null \}\)/);
  assert.match(host, /type: 'state', req, view: lastView \?\? null,/);
  assert.match(host, /\.\.\.\(v !== lastView \? \{ view: v \?\? null \} : \{\}\)/);
  assert.match(js, /'This request has not been sent yet\. Click Send or Send All\.'/);
});

test('review R45: fitTabs: tab yang muat tampil, sisanya ke dropdown; tab aktif selalu tampil', () => {
  assert.deepEqual(panel.fitTabs([100, 100, 100], 300, 0, 60), [true, true, true], 'semua muat: tanpa dropdown');
  assert.deepEqual(panel.fitTabs([100, 100, 100, 100], 300, 0, 60), [true, true, false, false], 'ruang dikurangi tombol +N');
  assert.deepEqual(panel.fitTabs([100, 100, 100, 100], 300, 3, 60), [true, false, false, true], 'tab aktif di ujung tetap tampil');
  assert.deepEqual(panel.fitTabs([100, 100, 100], 50, 1, 60), [false, true, false], 'ruang sempit: minimal tab aktif');
  assert.deepEqual(panel.fitTabs([], 300, 0, 60), []);
});

test('review R45: strip tab request / response: tombol +N + dropdown (filter bila > 8), refit saat ukuran berubah', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(dir, 'panel.js'), 'utf8');
  assert.match(html, /\.rb-tabs \{[^}]*overflow: hidden;/, 'tanpa scroll horizontal');
  assert.match(html, /\.rb-menu \{[^}]*position: fixed;[^}]*max-height:/);
  assert.match(js, /className: 'rb-more'/);
  assert.match(js, /aria-haspopup', 'menu'/);
  assert.match(js, /placeholder: 'Filter requests'/);
  assert.match(js, /new ResizeObserver\(/);
});

test('review R48: ikon Open as Text di bar URL panel membuka file .http sebagai teks (multi-request: kursor di blok aktif)', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const root = join(__dirname, '..', '..', '..');
  const html = fs.readFileSync(join(root, 'media', 'webview', 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(root, 'media', 'webview', 'panel.js'), 'utf8');
  const host = fs.readFileSync(join(root, 'src', 'httpEditor.ts'), 'utf8');
  assert.match(html, /<div class="tools">\s*<button class="ibtn" id="openText" type="button" title="Open as Text \(\.http\)" aria-label="Open as Text"><svg viewBox="0 0 16 16" aria-hidden="true">/);
  assert.match(js, /\$\('openText'\)\.onclick = \(\) => \{ flush\(\); post\(\{ type: 'openAsText' \}\); \};/);
  assert.match(host, /m\.type === 'openAsText'\) await openAsText\(doc\.uri, blockCount\(\) > 1 \? splitBlocks\(doc\.getText\(\)\)\[active\]\?\.start : undefined\)/);
});

test('bodyNotice: cancelled, error, 4xx/5xx singkat & body kosong tampil kartu di tengah; body panjang / HEAD / Binary tidak', () => {
  type N = { code?: string; title: string; sub: string; cls: string; body?: string };
  const n = (panel as unknown as { bodyNotice(v: unknown): N | undefined }).bodyNotice;
  assert.deepEqual(n({ kind: 'cancelled' }), { title: 'The request was cancelled.', sub: 'Click Send to run it again.', cls: 'st-1' });
  assert.deepEqual(n({ kind: 'error', message: 'fetch failed' }), { title: 'Request failed', sub: 'fetch failed', cls: 'st-5' });
  const r = (status: string, statusClass: string, bodyHtml: string, extra = {}) => ({ kind: 'response', status, statusClass, bodyHtml, format: 'Text', ...extra });
  // kosong: kode besar + penjelasan kode
  assert.deepEqual(n(r('404 Not Found', 'st-4', ' \n')), { code: '404', title: 'Not Found', sub: 'The server cannot find the requested resource. Check the URL.', cls: 'st-4', empty: 'Response body not found' });
  // body teks singkat di 4xx/5xx: tampil sebagai kutipan, entity di-decode
  assert.deepEqual(n(r("418 I'm a teapot", 'st-4', 'I&#39;m &lt;a&gt; Teapot'.replace('&#39;', "'"))), { code: '418', title: "I'm a teapot", sub: 'The server refuses to brew coffee because it is a teapot.', cls: 'st-4', body: "I'm <a> Teapot" });
  // kode tak dikenal: penjelasan per kelas; tanpa reason phrase (HTTP/2): judul dari tabel
  assert.equal(n(r('599', 'st-5', ''))?.sub, 'The server failed to fulfil a valid request.');
  assert.equal(n(r('503', 'st-5', ''))?.title, 'Service Unavailable');
  // 2xx / 3xx kosong: kartu tanpa penjelasan error
  assert.deepEqual(n(r('204 No Content', 'st-2', '')), { code: '204', title: 'No Content', sub: 'The request succeeded and there is nothing to return.', cls: 'st-2', empty: 'Response body not found' });
  // tidak ditampilkan: body berisi di 2xx, body panjang di 4xx, Binary, HEAD, bukan Text
  assert.equal(n(r('200 OK', 'st-2', 'hi')), undefined);
  assert.equal(n(r('500 Error', 'st-5', 'x'.repeat(300))), undefined);
  assert.equal(n(r('500 Error', 'st-5', 'a\nb\nc\nd')), undefined);
  assert.equal(n(r('200', 'st-2', '', { format: 'Binary' })), undefined);
  assert.equal(n(r('200', 'st-2', '', { head: true })), undefined);
  assert.equal(n(r('400', 'st-4', '<span>{}</span>', { format: 'JSON' })), undefined);
  assert.equal(n(undefined), undefined);
});

test('findMatches: tanpa beda huruf besar/kecil, tidak tumpang tindih, kueri kosong = tidak ada', () => {
  const f = (panel as unknown as { findMatches(t: string, q: string): { start: number; end: number }[] }).findMatches;
  assert.deepEqual(f('Foo foo FOO', 'foo'), [{ start: 0, end: 3 }, { start: 4, end: 7 }, { start: 8, end: 11 }]);
  assert.deepEqual(f('aaaa', 'aa'), [{ start: 0, end: 2 }, { start: 2, end: 4 }]);
  assert.deepEqual(f('abc', ''), []);
  assert.deepEqual(f('a.b a+b', 'a.b'), [{ start: 0, end: 3 }]);
});

test('autoAuthHeader: header yang dibuat otomatis oleh Authorization tab (nama + ringkasan), tanpa nilai rahasia', () => {
  const f = (panel as unknown as { autoAuthHeader(req: unknown): { name: string; text: string } | undefined }).autoAuthHeader;
  const r = (auth?: string, headers: unknown[] = []) => ({ auth, headers });
  assert.deepEqual(f(r('basic username=u password=p')), { name: 'Authorization', text: 'Basic (set in the Authorization tab)' });
  assert.deepEqual(f(r('bearer token={{t}}')), { name: 'Authorization', text: 'Bearer (set in the Authorization tab)' });
  assert.deepEqual(f(r('apiKey key=X-Key value=v in=header')), { name: 'X-Key', text: 'API Key (set in the Authorization tab)' });
  assert.equal(f(r('apiKey key=k value=v in=query')), undefined);
  assert.equal(f(r('jwt secret=s add_to=query')), undefined);
  assert.equal(f(r('jwt secret=s'))?.name, 'Authorization');
  assert.equal(f(r('none')), undefined);
  assert.equal(f(r(undefined)), undefined);
  assert.equal(f(r('aws access_key=a secret_key=b region=r service=s'))?.text, 'AWS Signature v4 (set in the Authorization tab)');
});

test('panel.html: setiap $(\'id\') di panel.js ada di HTML dan elemennya berada SEBELUM <script> (script yang jalan lebih dulu dari elemen = seluruh panel kosong)', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const root = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = fs.readFileSync(join(root, 'panel.html'), 'utf8');
  const js = fs.readFileSync(join(root, 'panel.js'), 'utf8');
  const scriptAt = html.indexOf('<script');
  const ids = [...new Set([...js.matchAll(/\$\('([A-Za-z][\w-]*)'\)/g)].map((m) => m[1]))];
  const missing = ids.filter((id) => !html.includes(`id="${id}"`));
  assert.deepEqual(missing, []);
  assert.deepEqual(ids.filter((id) => html.indexOf(`id="${id}"`) > scriptAt), []);
});

test('Code snippet: ada indikator loading selagi host menyiapkan snippet', () => {
  const js = readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.js'), 'utf8');
  const ask = js.match(/function askSnippet\(\)[\s\S]*?\n  \}/)?.[0] ?? '';
  assert.match(ask, /cpNote'\)\.textContent = 'Generating/, 'askSnippet menandai panel sedang memuat');
  assert.match(ask, /cpText/, 'panel yang masih kosong menampilkan teks loading');
});

test('Code snippet: snippetSegments mewarnai opsi / string / URL, string multi-baris tetap satu token per baris', () => {
  const lines = panel.snippetSegments("curl -X POST 'https://a.test/x' \\\n  -H 'Content-Type: application/json' \\\n  --data-raw '{\n  \"a\": 1\n}'");
  assert.equal(lines.length, 5, 'satu entri per baris');
  assert.deepEqual(lines[0], [
    { text: 'curl', cls: '' }, { text: ' ', cls: '' },
    { text: '-X', cls: 'opt' }, { text: ' ', cls: '' },
    { text: 'POST', cls: '' }, { text: ' ', cls: '' },
    { text: "'https://a.test/x'", cls: 'str' }, { text: ' ', cls: '' },
    { text: '\\', cls: 'cont' },
  ]);
  assert.deepEqual(lines[1].filter((t) => t.cls === 'opt'), [{ text: '-H', cls: 'opt' }]);
  // string yang dibuka di baris --data-raw tetap bergaya string sampai kutip penutup
  assert.equal(lines[2].at(-1)!.cls, 'str');
  assert.deepEqual(lines[3], [{ text: '  "a": 1', cls: 'str' }]);
  assert.deepEqual(lines[4], [{ text: "}'", cls: 'str' }]);
  assert.deepEqual(panel.snippetSegments('http://localhost:8082/api')[0], [{ text: 'http://localhost:8082/api', cls: 'url' }]);
});

test('Code snippet: tombol Copy berlabel "Copy Code" dan panel memakai nomor baris', () => {
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = readFileSync(join(dir, 'panel.html'), 'utf8');
  assert.match(html.match(/<button[^>]*id="cpCopy"[\s\S]*?<\/button>/)?.[0] ?? '', /Copy Code<\/span>/);
  assert.match(html, /\.cp-code \.cl::before \{[^}]*counter\(/, 'nomor baris lewat CSS counter (tidak ikut tersalin)');
});

test('findRanges: sorotan cari di body — semua kecocokan "on", yang sedang aktif "cur"', () => {
  const f = (panel as unknown as { findRanges(t: string, q: string, cur: number): { start: number; end: number; val: string }[] }).findRanges;
  assert.deepEqual(f('foo bar foo', 'foo', 1), [{ start: 0, end: 3, val: 'on' }, { start: 8, end: 11, val: 'cur' }]);
  assert.deepEqual(f('foo', 'foo', 0), [{ start: 0, end: 3, val: 'cur' }]);
  assert.deepEqual(f('foo', '', 0), []);
});

test('Body: find bar (tombol Ctrl+F, prev/next, jumlah hasil, sorotan di mirror)', () => {
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = readFileSync(join(dir, 'panel.html'), 'utf8');
  const js = readFileSync(join(dir, 'panel.js'), 'utf8');
  assert.match(html, /id="bodyFind"[^>]*title="Find in body \(Ctrl\+F\)"/);
  assert.match(html, /id="bodyFindBar"[^>]*hidden/);
  assert.match(html, /id="bodyFindInput"/);
  assert.match(html, /id="bodyFindCount"/);
  assert.match(html, /id="bodyFindPrev"/);
  assert.match(html, /id="bodyFindNext"/);
  assert.match(html, /id="bodyFindClose"/);
  assert.match(html, /\.jx-find/);
  assert.match(js, /findRanges\(input\.value, bodyQuery, bodyAt, bodyOpts\)/);
  assert.match(js, /stepBodyFind\(e\.shiftKey \? -1 : 1\)/);
});

test('bodyError JSON: key ganda di objek yang sama = error, nama key digaris merah', () => {
  const dup = panel.bodyError('{\n  "fileName": "a",\n  "fileName": "b"\n}', 'json')!;
  assert.deepEqual([dup.start, dup.end], [23, 33], 'key kedua digaris merah');
  assert.match(dup.message, /^Line 3, column 3: Duplicate property name "fileName"/);
  // objek berbeda / array: key sama boleh
  for (const ok of ['{"a":{"x":1},"b":{"x":2}}', '[{"x":1},{"x":2}]', '{"a":1,"b":2}']) assert.equal(panel.bodyError(ok, 'json'), undefined, ok);
});

test('popup variable: variant Environment jadi tombol pilih (useVariant) dan ditangani host', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const root = join(__dirname, '..', '..', '..');
  const js = fs.readFileSync(join(root, 'media', 'webview', 'panel.js'), 'utf8');
  assert.match(js, /type: 'useVariant', env: [\w.]+, key: name, value: /, 'tombol variant mengirim useVariant');
  assert.match(js, /type: 'useVariant'[\s\S]{0,160}?hidden = true/, 'popup tertutup setelah variant dipilih');
  assert.match(js, /type: 'addVariant', env: [\w.]+, key: name/, 'popup bisa menambah variant');
  assert.match(js, /openVariants = null/, 'daftar variant tertutup sampai tombolnya diklik (popup tetap sempit)');
  assert.match(js, /class="pvtoggle"|'pvtoggle'/, 'ada tombol buka daftar variant');
  // tombol ▾ diklik saat pointer sudah lepas dari token: gambar ulang tidak boleh lewat showHover (yang butuh hoverTok)
  assert.match(js, /function drawHover\(/, 'ada fungsi gambar ulang popup');
  assert.doesNotMatch(js, /openVariants = open \? null : e\.name; showHover\(/, 'toggle tidak memanggil showHover');
  assert.match(js, /function showHover\(name, info\) \{[\s\S]{0,200}?openVariants = null;/, 'hover baru selalu membuka popup dengan daftar variant tertutup');
  assert.match(js, /addEventListener\('contextmenu'[\s\S]{0,200}?pinned = true/, 'klik kanan di token menahan popup');
  assert.match(js, /function leaveToken\(\) \{\s*if \(pinned\) return;/, 'popup yang ditahan tidak tertutup saat pointer pergi');
  assert.match(fs.readFileSync(join(root, 'src', 'httpEditor.ts'), 'utf8'), /m\.type === 'addVariant'/, 'host meneruskan tambah variant');
  assert.match(fs.readFileSync(join(root, 'media', 'webview', 'panel.html'), 'utf8'), /\.pchip\b/, 'gaya tombol variant ada');
  assert.match(fs.readFileSync(join(root, 'src', 'httpEditor.ts'), 'utf8'), /m\.type === 'useVariant'/, 'host meneruskan ke command');
});

test('fix: baris Scripts (Runs in order + Add script) benar-benar tersembunyi di file multi-request ([hidden] menang atas display flex)', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.match(html, /\.sc-row\[hidden\] \{ display: none; \}/);
});

test('+ Add request: tombol di toolbar panel mengirim addBlock', () => {
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = require('node:fs').readFileSync(join(dir, 'panel.html'), 'utf8') as string;
  const js = require('node:fs').readFileSync(join(dir, 'panel.js'), 'utf8') as string;
  assert.match(html, /<button class="ibtn rb-add" id="addReq" type="button" title="Add request to this file"/);
  assert.doesNotMatch(html.slice(html.indexOf('<div class="tools">')), /id="addReq"/, '+ pindah dari toolbar URL ke sebelah tab request');
  assert.match(js, /box\.replaceChildren\(\.\.\.tabs, more, \.\.\.\(box === \$\('rbTabs'\) \? \[\$\('addReq'\)\] : \[\]\)\)/);
  assert.match(js, /\['Delete', 'deleteBlock'\]\]\.filter\(\(\[, type\]\) => type !== 'deleteBlock' \|\| blocks\.length > 1\)/, 'Delete disembunyikan bila tinggal 1 request');
  assert.match(js, /\$\('addReq'\)\.onclick = \(\) => \{ flush\(\); post\(\{ type: 'addBlock' \}\); \};/);
});

test('klik kanan tab request: menu Rename… / Duplicate / Delete mengirim renameBlock / duplicateBlock / deleteBlock', () => {
  const js = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.js'), 'utf8') as string;
  assert.match(js, /t\.oncontextmenu = \(e\) => \{ e\.preventDefault\(\); e\.stopPropagation\(\); openTabMenu\(e\.clientX, e\.clientY, i\); \};/);
  assert.match(js, /\['Rename…', 'renameBlock'\], \['Duplicate', 'duplicateBlock'\], \['Delete', 'deleteBlock'\]/);
});

test('klik kanan item Runs in order: Remove / Don\'t use / Use again / Delete file', () => {
  const js = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.js'), 'utf8') as string;
  assert.match(js, /li\.oncontextmenu = \(e\) => \{ e\.preventDefault\(\); e\.stopPropagation\(\); openCtxMenu\(e\.clientX, e\.clientY, scriptMenu\(x\)\); \};/);
  const p = panel as unknown as { scriptMenuItems(x: { source: string; exists: boolean; skipped?: boolean }): string[] };
  assert.deepEqual(p.scriptMenuItems({ source: 'line', exists: true }), ['Remove from this request', 'Delete file…']);
  assert.deepEqual(p.scriptMenuItems({ source: 'folder', exists: true }), ["Don't use for this request", 'Delete file…']);
  assert.deepEqual(p.scriptMenuItems({ source: 'folder', exists: true, skipped: true }), ['Use for this request', 'Delete file…']);
  assert.deepEqual(p.scriptMenuItems({ source: 'own', exists: false }), []);
  assert.deepEqual(p.scriptMenuItems({ source: 'inline', exists: true }), []);
});

test('Console: error kirim ikut tampil (mis. ECONNREFUSED), tiap baris diberi jam Send', () => {
  const p = panel as unknown as { consoleLines(view: unknown): { level: string; text: string; time: string }[] };
  const at = new Date(2026, 11, 7, 14, 5, 52).getTime();
  assert.deepEqual(p.consoleLines({ kind: 'error', message: 'connect ECONNREFUSED 127.0.0.1:8081', at }), [{ level: 'error', text: 'connect ECONNREFUSED 127.0.0.1:8081', time: '14:05:52' }]);
  assert.deepEqual(p.consoleLines({ kind: 'response', at, scripts: { tests: [], console: [{ level: 'log', text: 'hi' }] } }), [{ level: 'log', text: 'hi', time: '14:05:52' }]);
  assert.deepEqual(p.consoleLines({ kind: 'error', message: 'x', at, scripts: { tests: [], console: [], error: 'x' } }), [{ level: 'error', text: 'x', time: '14:05:52' }], 'pesan gagal script tidak dobel');
  assert.deepEqual(p.consoleLines(undefined), []);
});

test('tab Actual Request di response', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.match(html, /<button type="button" data-r="rsent">Actual Request<span class="n" id="nSent"><\/span><\/button>\s*<button type="button" data-r="rconsole">/);
  assert.match(html, /<div class="pane" id="r-rsent" hidden>[\s\S]*Request URL[\s\S]*id="sentUrl"[\s\S]*id="sentTabs"[\s\S]*data-s="header"[\s\S]*data-s="params"[\s\S]*data-s="body"/);
});

test('Actual Request: params dari query URL, Type body dari Content-Type', () => {
  const p = panel as unknown as { sentParts(s: unknown): { params: [string, string][]; type: string } };
  assert.deepEqual(p.sentParts({ method: 'GET', url: 'http://x/a?q=1&b=two%20words', headers: [] }), { params: [['q', '1'], ['b', 'two words']], type: 'none' });
  const t = (ct: string) => p.sentParts({ method: 'POST', url: 'http://x', headers: [['content-type', ct]], body: 'x' }).type;
  assert.deepEqual(['application/json', 'application/xml', 'multipart/form-data; boundary=b', 'application/x-www-form-urlencoded', 'text/plain'].map(t), ['json', 'xml', 'form-data', 'urlencoded', 'raw']);
  assert.equal(p.sentParts({ method: 'PUT', url: 'u', headers: [], note: 'Binary body (3 B)' }).type, 'binary');
  assert.deepEqual(p.sentParts({ method: 'GET', url: '{{bad url', headers: [] }).params, [], 'URL tidak valid: tanpa params');
});

type BodyReq = { headers: { name: string; value: string; enabled: boolean }[]; body: string; bodyType: string; bodyFile?: string };
const bodyApi = panel as unknown as {
  uiBody(r: BodyReq): { kind: string; raw: string };
  setBodyType(r: BodyReq, type: string, stash?: string): string;
  multipartToRows(body: string, ct: string): { key: string; value: string; enabled: boolean; file: boolean; contentType: string }[];
  rowsToMultipart(rows: { key: string; value: string; enabled: boolean; file: boolean; contentType: string }[], boundary: string): string;
  rowsToBatch(rows: { key: string; value: string; file?: boolean }[]): string;
  batchToRows(text: string, old: { key: string; contentType?: string }[]): { key: string; value: string; enabled: boolean; file: boolean; contentType: string }[];
};
const ctOf = (r: BodyReq) => r.headers.filter((h) => h.name.toLowerCase() === 'content-type').map((h) => h.value);

test('Body ala Postman: uiBody = none / form-data / urlencoded / binary / raw (+ JSON / XML / JavaScript / Plain / HTML)', () => {
  const r = (ct: string | undefined, bodyType: string, extra: Partial<BodyReq> = {}): BodyReq => ({ headers: ct ? [{ name: 'Content-Type', value: ct, enabled: true }] : [], body: 'x', bodyType, ...extra });
  assert.deepEqual(bodyApi.uiBody(r(undefined, 'none', { body: '' })), { kind: 'none', raw: 'JSON' });
  assert.deepEqual(bodyApi.uiBody(r('application/x-www-form-urlencoded', 'form')), { kind: 'urlencoded', raw: 'JSON' });
  assert.deepEqual(bodyApi.uiBody(r('multipart/form-data; boundary=b', 'text')), { kind: 'form-data', raw: 'JSON' });
  assert.deepEqual(bodyApi.uiBody(r('image/png', 'none', { body: '', bodyFile: './a.png' })), { kind: 'binary', raw: 'JSON' });
  assert.deepEqual(['application/json', 'application/xml', 'application/javascript', 'text/plain', 'text/html', undefined].map((ct) => bodyApi.uiBody(r(ct, ct?.includes('json') ? 'json' : ct?.includes('xml') ? 'xml' : 'text')).raw),
    ['JSON', 'XML', 'JavaScript', 'Plain', 'HTML', 'Plain']);
});

test('setBodyType: raw JavaScript / HTML (bodyType text, Content-Type sendiri), form-data (multipart + boundary), binary (Content-Type dipertahankan)', () => {
  const r: BodyReq = { headers: [], body: 'a', bodyType: 'text' };
  bodyApi.setBodyType(r, 'js');
  assert.deepEqual([r.bodyType, ...ctOf(r)], ['text', 'application/javascript']);
  bodyApi.setBodyType(r, 'html');
  assert.deepEqual([r.bodyType, ...ctOf(r)], ['text', 'text/html']);
  bodyApi.setBodyType(r, 'text');
  assert.deepEqual(ctOf(r), ['text/plain']);
  bodyApi.setBodyType(r, 'multipart');
  assert.equal(r.bodyType, 'text');
  assert.match(ctOf(r)[0], /^multipart\/form-data; boundary=httpme-[\w]+$/);
  assert.equal(r.body, '', 'teks lama bukan multipart: diganti tabel kosong');
  const b: BodyReq = { headers: [], body: 'zz', bodyType: 'text' };
  bodyApi.setBodyType(b, 'binary');
  assert.deepEqual([b.body, b.bodyType, ...ctOf(b)], ['', 'none', 'application/octet-stream']);
});

test('form-data: multipart .http <-> baris (teks, file < ./path, Content Type), baris nonaktif / tanpa key tidak ditulis', () => {
  const body = '--B\nContent-Disposition: form-data; name="title"\n\nHello {{name}}\n--B\nContent-Disposition: form-data; name="doc"; filename="a.pdf"\nContent-Type: application/pdf\n\n< ./files/a.pdf\n--B--';
  const rows = bodyApi.multipartToRows(body, 'multipart/form-data; boundary=B');
  assert.deepEqual(rows, [
    { key: 'title', value: 'Hello {{name}}', enabled: true, file: false, contentType: '' },
    { key: 'doc', value: './files/a.pdf', enabled: true, file: true, contentType: 'application/pdf' },
  ]);
  assert.equal(bodyApi.rowsToMultipart([...rows, { key: 'off', value: 'x', enabled: false, file: false, contentType: '' }, { key: '', value: 'y', enabled: true, file: false, contentType: '' }], 'B'), body);
  assert.equal(bodyApi.rowsToMultipart([], 'B'), '');
  assert.deepEqual(bodyApi.multipartToRows('', 'multipart/form-data; boundary=B'), []);
  assert.deepEqual(bodyApi.multipartToRows('plain text', 'multipart/form-data'), []);
});

test('Batch Edit: key:value per baris, file = < ./path, Content Type lama ikut per key', () => {
  assert.equal(bodyApi.rowsToBatch([{ key: 'a', value: '1' }, { key: 'f', value: './x.png', file: true }, { key: 'u', value: 'http://h:8/p' }]), 'a:1\nf:< ./x.png\nu:http://h:8/p');
  assert.deepEqual(bodyApi.batchToRows('a:1\n\nf:< ./x.png\nu: http://h:8/p\nnovalue', [{ key: 'f', contentType: 'image/png' }]), [
    { key: 'a', value: '1', enabled: true, file: false, contentType: '' },
    { key: 'f', value: './x.png', enabled: true, file: true, contentType: 'image/png' },
    { key: 'u', value: 'http://h:8/p', enabled: true, file: false, contentType: '' },
    { key: 'novalue', value: '', enabled: true, file: false, contentType: '' },
  ]);
});

test('fix: Invalid request index setelah Delete request — activeBlock diperbarui sebelum state dirender (authSourceGet pakai index baru)', () => {
  const js = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.js'), 'utf8') as string;
  const blocks = js.indexOf('if (m.blocks) renderBlocks(m.blocks, m.active);');
  const state = js.indexOf("if (m.type === 'state') {\n      docDirty = m.dirty;");
  assert.ok(blocks > 0 && state > 0 && blocks < state, 'renderBlocks sebelum renderRequest');
});

test('fix: Batch Edit / Beautify (.btn.link) benar-benar tersembunyi saat hidden', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.match(html, /\.btn\.link\[hidden\] \{ display: none; \}/);
});

test('Find body: Replace All mengganti semua kecocokan sekaligus (posisi dari findMatches)', () => {
  const p = panel as unknown as { replaceAll(text: string, hits: { start: number; end: number }[], repl: string): string; findMatches(text: string, q: string): { start: number; end: number }[] };
  const text = '{"polis":"552","file":"bjb_552_v2"}';
  assert.equal(p.replaceAll(text, p.findMatches(text, '552'), '9'), '{"polis":"9","file":"bjb_9_v2"}');
  assert.equal(p.replaceAll(text, [], 'x'), text);
});

test('Find body melayang di pojok kanan atas editor (tidak menambah baris), toggle Replace + Replace / Replace All', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.match(html, /<div class="bodyed" id="bodyEd"><div class="findbar" id="bodyFindBar" hidden>/, 'find bar di dalam editor body');
  assert.match(html, /#bodyFindBar \{ position: absolute;/);
  assert.match(html, /id="bodyReplToggle"[^>]*title="Toggle Replace"/);
  assert.match(html, /<div class="frow" id="bodyReplRow" hidden><div class="fbox"><input id="bodyReplInput"/);
  assert.match(html, /id="bodyRepl"[^>]*title="Replace \(Enter\)"/);
  assert.match(html, /id="bodyReplAll"[^>]*title="Replace All \(Ctrl\+Alt\+Enter\)"/);
});

type Rng = { start: number; end: number };
const mc = panel as unknown as {
  wordAt(text: string, pos: number): Rng | undefined;
  nextOccurrence(text: string, ranges: Rng[]): Rng | undefined;
  multiEdit(text: string, ranges: Rng[], op: { type: 'insert'; data: string } | { type: 'back' } | { type: 'del' }): { text: string; ranges: Rng[] };
};

test('Ctrl+D: wordAt = kata di kursor (huruf, angka, _ , $)', () => {
  const t = 'TblMessage update = TblMessage.builder()';
  assert.deepEqual(mc.wordAt(t, 3), { start: 0, end: 10 });
  assert.deepEqual(mc.wordAt(t, 10), { start: 0, end: 10 }, 'kursor tepat setelah kata');
  assert.deepEqual(mc.wordAt(t, 18), undefined, 'di antara spasi dan =');
  assert.deepEqual(mc.wordAt('', 0), undefined);
});

test('Ctrl+D: nextOccurrence = kecocokan berikutnya setelah seleksi terakhir, berputar ke awal, yang sudah dipilih dilewati', () => {
  const t = 'ab x ab y ab';
  assert.deepEqual(mc.nextOccurrence(t, [{ start: 5, end: 7 }]), { start: 10, end: 12 });
  assert.deepEqual(mc.nextOccurrence(t, [{ start: 5, end: 7 }, { start: 10, end: 12 }]), { start: 0, end: 2 }, 'berputar ke awal');
  assert.deepEqual(mc.nextOccurrence(t, [{ start: 5, end: 7 }, { start: 10, end: 12 }, { start: 0, end: 2 }]), undefined, 'semua sudah dipilih');
  assert.deepEqual(mc.nextOccurrence('Ab ab', [{ start: 3, end: 5 }]), undefined, 'peka huruf besar / kecil');
  assert.deepEqual(mc.nextOccurrence(t, [{ start: 3, end: 3 }]), undefined, 'seleksi kosong');
});

test('Ctrl+D: multiEdit mengetik / Backspace / Delete di semua seleksi sekaligus', () => {
  const t = 'ab x ab y ab';
  const sel = [{ start: 0, end: 2 }, { start: 5, end: 7 }, { start: 10, end: 12 }];
  const ins = mc.multiEdit(t, sel, { type: 'insert', data: 'Q' });
  assert.deepEqual(ins, { text: 'Q x Q y Q', ranges: [{ start: 1, end: 1 }, { start: 5, end: 5 }, { start: 9, end: 9 }] });
  const more = mc.multiEdit(ins.text, ins.ranges, { type: 'insert', data: 'rs' });
  assert.deepEqual(more, { text: 'Qrs x Qrs y Qrs', ranges: [{ start: 3, end: 3 }, { start: 9, end: 9 }, { start: 15, end: 15 }] });
  assert.deepEqual(mc.multiEdit(more.text, more.ranges, { type: 'back' }), { text: 'Qr x Qr y Qr', ranges: [{ start: 2, end: 2 }, { start: 7, end: 7 }, { start: 12, end: 12 }] });
  assert.deepEqual(mc.multiEdit('ab ab', [{ start: 0, end: 0 }, { start: 3, end: 3 }], { type: 'del' }), { text: 'b b', ranges: [{ start: 0, end: 0 }, { start: 2, end: 2 }] });
  assert.deepEqual(mc.multiEdit('ab', [{ start: 0, end: 0 }], { type: 'back' }), { text: 'ab', ranges: [{ start: 0, end: 0 }] }, 'awal teks: tidak ada yang dihapus');
  assert.deepEqual(mc.multiEdit(t, [sel[2], sel[0]], { type: 'insert', data: 'Z' }).text, 'Z x ab y Z', 'urutan seleksi bebas');
});

test('Ctrl+D tersambung di editor body (keydown d + beforeinput multi-seleksi, sorotan mirror)', () => {
  const js = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.js'), 'utf8') as string;
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.match(js, /e\.key\.toLowerCase\(\) === 'd'\) \{\n\s+e\.preventDefault\(\);/);
  assert.match(js, /\$\('bodyText'\)\.addEventListener\('beforeinput'/);
  assert.match(html, /\.jx-mc-sel \{/);
});

const fo = panel as unknown as {
  findMatches(t: string, q: string, o?: { caseSensitive?: boolean; word?: boolean; regex?: boolean }): { start: number; end: number }[];
  preserveCase(orig: string, repl: string): string;
  replacement(match: string, q: string, repl: string, o: { caseSensitive?: boolean; regex?: boolean; preserve?: boolean }): string;
};
test('Find body ala Search VS Code: Aa (Match Case), ab (Whole Word), .* (Regex); regex tidak valid = tanpa hasil', () => {
  const t = 'Polis polis POLIS polisNo';
  const pos = (o: object, q = 'polis') => fo.findMatches(t, q, o).map((m) => m.start);
  assert.deepEqual(pos({}), [0, 6, 12, 18], 'default tanpa beda huruf');
  assert.deepEqual(pos({ caseSensitive: true }), [6, 18]);
  assert.deepEqual(pos({ word: true }), [0, 6, 12], 'polisNo bukan kata utuh');
  assert.deepEqual(pos({ regex: true }, 'p\\w+s'), [0, 6, 12, 18]);
  assert.deepEqual(pos({ regex: true, caseSensitive: true, word: true }, 'p\\w+s'), [6]);
  assert.deepEqual(pos({ regex: true }, '(unclosed'), []);
  assert.deepEqual(pos({ regex: true }, 'x*'), [], 'kecocokan kosong diabaikan');
});

test('Replace: AB (Preserve Case) + regex $1', () => {
  assert.deepEqual(['POLIS', 'polis', 'Polis', 'pOLis'].map((m) => fo.preserveCase(m, 'nomor')), ['NOMOR', 'nomor', 'Nomor', 'nomor']);
  assert.equal(fo.replacement('POLIS', 'polis', 'nomor', { preserve: true }), 'NOMOR');
  assert.equal(fo.replacement('polis', 'polis', 'Nomor', {}), 'Nomor', 'tanpa AB: apa adanya');
  assert.equal(fo.replacement('id_552', 'id_(\\d+)', 'no-$1', { regex: true }), 'no-552');
});

test('UI find bar body ala Search VS Code: toggle di dalam kotak input', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  assert.match(html, /<div class="fbox"><input id="bodyFindInput"[^>]*placeholder="Search"[^>]*><button[^>]*id="bodyCase"[^>]*title="Match Case"[^>]*aria-pressed="false"[^>]*>Aa<\/button><button[^>]*id="bodyWord"[^>]*title="Match Whole Word"[^>]*>ab<\/button><button[^>]*id="bodyRegex"[^>]*title="Use Regular Expression"[^>]*>\.\*<\/button><\/div>/);
  assert.match(html, /<div class="fbox"><input id="bodyReplInput"[^>]*placeholder="Replace"[^>]*><button[^>]*id="bodyPreserve"[^>]*title="Preserve Case"[^>]*>AB<\/button><\/div>/);
});

const wsApi = panel as unknown as {
  wsMarks(text: string): { start: number; end: number; val: string }[];
  wsHtml(html: string): string;
  jsonRows(html: string, ws?: (line: string) => string): string;
};
test('whitespace ala VS Code: indentasi & spasi beruntun = titik, spasi di akhir baris = merah', () => {
  const t = '{\n    "a": "x",  \n  "b":  1\n}';
  assert.deepEqual(wsApi.wsMarks(t), [
    { start: 2, end: 6, val: 'dot' }, { start: 15, end: 17, val: 'trail' },
    { start: 18, end: 20, val: 'dot' }, { start: 24, end: 26, val: 'dot' },
  ]);
  assert.deepEqual(wsApi.wsMarks('a b\n\t\tc'), [{ start: 4, end: 6, val: 'dot' }], 'satu spasi antar kata tanpa titik; tab ikut');
  assert.deepEqual(wsApi.wsMarks('   '), [{ start: 0, end: 3, val: 'trail' }], 'baris hanya spasi = merah');
  assert.deepEqual(wsApi.wsMarks(''), []);
});

test('wsHtml (body response): penanda di teks, atribut tag tidak disentuh', () => {
  assert.equal(wsApi.wsHtml('  <span class="k">"a"</span>: 1  \n}'), '<span class="ws-dot">  </span><span class="k">"a"</span>: 1<span class="ws-trail">  </span>\n}');
  assert.equal(wsApi.wsHtml('a b'), 'a b');
  assert.match(wsApi.jsonRows('{\n  "a": 1\n}', wsApi.wsHtml), /<span class="lc"><span class="ws-dot">  <\/span>"a": 1<\/span>/);
  assert.match(wsApi.jsonRows('{\n  "a": 1\n}', wsApi.wsHtml), /data-end="2"/, 'lipatan tetap terdeteksi');
});

test('whitespace dipakai di editor body request (mirror) dan body response, gaya titik + merah', () => {
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const js = require('node:fs').readFileSync(join(dir, 'panel.js'), 'utf8') as string;
  const html = require('node:fs').readFileSync(join(dir, 'panel.html'), 'utf8') as string;
  assert.match(js, /applyRanges\(segs, wsMarks\(input\.value\), 'ws'\)/);
  assert.match(js, /jsonRows\(res\.bodyHtml, wsHtml\) : wsHtml\(res\.bodyHtml\)/);
  assert.match(html, /\.ws-dot \{/);
  assert.match(html, /\.ws-trail \{/);
});

test('fix: baris Replace tersembunyi sampai chevron diklik ([hidden] menang atas #bodyFindBar .frow)', () => {
  const html = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8') as string;
  const flex = html.indexOf('#bodyFindBar .frow {');
  const hid = html.indexOf('#bodyFindBar .frow[hidden] { display: none; }');
  assert.ok(flex > 0 && hid > flex, 'aturan [hidden] sesudah .frow');
  assert.match(html, /#bodyReplToggle \{ align-self: stretch;/, 'chevron setinggi kotak (ala VS Code)');
});

test('Actual Request: body JSON / XML berwarna (segmen jx-*), tipe lain teks polos; tombol Copy body', () => {
  const p = panel as unknown as { codeSegs(text: string, type: string): { text: string; j?: string }[] };
  const segs = p.codeSegs('{"a": 1, "b": "x"}', 'json');
  assert.equal(segs.map((s) => s.text).join(''), '{"a": 1, "b": "x"}');
  assert.deepEqual(segs.filter((s) => s.j).map((s) => `${s.text}:${s.j}`), ['"a":k', '1:n', '"b":k', '"x":s']);
  assert.ok(p.codeSegs('<a>1</a>', 'xml').some((s) => s.j), 'xml');
  assert.deepEqual(p.codeSegs('a=1', 'urlencoded'), [{ text: 'a=1' }]);
  const dir = join(__dirname, '..', '..', '..', 'media', 'webview');
  const html = require('node:fs').readFileSync(join(dir, 'panel.html'), 'utf8') as string;
  const js = require('node:fs').readFileSync(join(dir, 'panel.js'), 'utf8') as string;
  assert.match(html, /<button class="icon-btn" id="sentCopy" type="button" title="Copy request body"[^>]*hidden>/);
  assert.match(js, /post\(\{ type: 'copyText', text: s\.body, what: 'Request body' \}\)/);
  const host = require('node:fs').readFileSync(join(__dirname, '..', '..', '..', 'src', 'httpEditor.ts'), 'utf8') as string;
  assert.equal(host.match(/m\.type === 'copyText'/g)?.length, 2, 'panel request & panel output');
});

test('review: double-click di body tidak menggambar teks seleksi textarea di atas lapisan mirror', () => {
  const html = readFileSync(join(__dirname, '..', '..', '..', 'media', 'webview', 'panel.html'), 'utf8');
  assert.match(html, /\.vwrap\.tokd > \.mirrored::selection \{[^}]*color: transparent;/);
});

test('review: + Add request tidak menyalin request lama (tulis dokumen berurutan, pick dari teks sendiri, tanpa edit ganda)', () => {
  const root = join(__dirname, '..', '..', '..');
  const js = readFileSync(join(root, 'media', 'webview', 'panel.js'), 'utf8');
  const host = readFileSync(join(root, 'src', 'httpEditor.ts'), 'utf8');
  assert.match(js, /editTimer = setTimeout\(\(\) => \{ editTimer = undefined; post\(\{ type: 'edit', req, index: activeBlock \}\); \}, 250\);/, 'timer yang sudah jalan tidak dikirim ulang oleh flush()');
  assert.match(host, /m\.type === 'edit' && isRequest\(m\.req\)\) await serial\(/);
  assert.match(host, /m\.type === 'addBlock'\) await serial\(async \(\) => \{\s*const text = appendBlock\(doc\.getText\(\)\);/);
  assert.match(host, /picker\.pick\(splitBlocks\(text\)\.length - 1\);/);
});
