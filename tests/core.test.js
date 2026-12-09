'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const SN = (globalThis.SN_TOOL = 'nenmatsu', require('../core/src/index.js')); const U = SN.util, G = SN.guard;
test('数字・日付の読み取り', () => {
  assert.equal(U.parseYen('１，２３０円'), 1230); assert.equal(U.parseYen('¥980'), 980); assert.equal(U.parseYen('abc'), null); assert.equal(U.parseYen('-5'), null);
  assert.equal(U.parseDate('2026/3/5'), '2026-03-05'); assert.equal(U.parseDate('令和8年3月5日'), '2026-03-05'); assert.equal(U.parseDate('R8.3.5'), '2026-03-05');
  assert.equal(U.parseDate('3/5', 2026), '2026-03-05'); assert.equal(U.parseDate('20260305'), '2026-03-05'); assert.equal(U.parseDate('2026-02-30'), null);
  assert.equal(U.serialToISO(43467), '2019-01-02'); assert.equal(U.isoToSerial('2019-01-02'), 43467); assert.equal(U.wareki(2026), '令和8年'); assert.equal(U.wareki(2019), '令和元年');
});
test('番号を伏せる: 種類ごとに4つの選び方（伏せない・全部・下2桁・下4桁）', () => {
  assert.deepEqual(G.DEFAULTS, { mynumber: 'all', secret: 'all', card: 'keep4' });
  const S = (t, m) => Object.assign({}, G.DEFAULTS, { [t]: m });
  const want = {
    mynumber: ['マイナンバー 123456789018', { none: 'マイナンバー 123456789018', all: 'マイナンバー ＊＊＊＊＊＊＊＊＊＊＊＊', keep2: 'マイナンバー ＊＊＊＊＊＊＊＊＊＊18', keep4: 'マイナンバー ＊＊＊＊＊＊＊＊9018' }],
    secret: ['暗証番号は 12345678', { none: '暗証番号は 12345678', all: '暗証番号は ＊＊＊＊＊＊＊＊', keep2: '暗証番号は ＊＊＊＊＊＊78', keep4: '暗証番号は ＊＊＊＊5678' }],
    card: ['4111 1111 1111 1111', { none: '4111 1111 1111 1111', all: '＊＊＊＊ ＊＊＊＊ ＊＊＊＊ ＊＊＊＊', keep2: '＊＊＊＊ ＊＊＊＊ ＊＊＊＊ ＊＊11', keep4: '＊＊＊＊ ＊＊＊＊ ＊＊＊＊ 1111' }]
  };
  for (const [t, [src, modes]] of Object.entries(want)) for (const m of G.MODES) assert.equal(G.clean(src, S(t, m)), modes[m], t + ' ' + m);
  // 既定の設定
  assert.equal(G.clean('個人番号：1234 5678 9018'), '個人番号：＊＊＊＊ ＊＊＊＊ ＊＊＊＊');
  assert.equal(G.clean('暗証番号は1234です'), '暗証番号は＊＊＊＊です');
  assert.equal(G.clean('パスワード: abc123xyz'), 'パスワード: ＊＊＊＊＊＊＊＊＊');
  assert.equal(G.clean('暗証 1234', S('secret', 'keep4')), '暗証 ＊＊34', '短い番号は下を残す設定でも半分以上伏せる');
  assert.equal(G.clean('1234567890 12 4242424242424242'), '1234567890 12 ＊＊＊＊＊＊＊＊＊＊＊＊4242');
  assert.equal(G.clean('2025 1234-5678-9018 1000円'), '2025 ＊＊＊＊-＊＊＊＊-＊＊＊＊ 1000円', '区切られた並びの中のマイナンバー');
  // 検査用数字が合わない12桁・登録番号・JANコード・取引番号・日付・電話は伏せない
  for (const s of ['1234 5678 9012', 'T1234567890123', 'JAN 4901234567894', '取引番号 123456789018', '2026-01-05 2026-01-12', '電話 03-1234-5678', 'みどり整形外科', '3,200円', '']) assert.equal(G.clean(s), s, s);
  // マイナンバーの検査用数字（平成26年総務省令第85号 第5条。rules の EGOV-MYNUMBER-CD）
  assert.equal(G.myNumberValid('123456789018'), true); assert.equal(G.myNumberValid('123456789012'), false);
  assert.equal(G.luhnValid('4111111111111111'), true); assert.equal(G.luhnValid('4111111111111112'), false);
  // 選んだ所を手で伏せる
  assert.equal(G.maskRange('メモ 0901234 です', 3, 10, 'keep2'), 'メモ ＊＊＊＊＊34 です');
  // ファイル全体: 項目名が番号の種類なら丸ごと、id は触らない
  const o = { people: [{ id: 'p123456789018', name: 'A' }], x: { pin: '0000', note: 'マイナンバー 123456789018' } };
  assert.equal(G.applyDeep(o), 2); assert.equal(o.x.pin, '＊＊＊＊'); assert.equal(o.people[0].id, 'p123456789018');
});
test('zip の書き出しと読み込み', async () => {
  const z = SN.zip.zip([{ name: 'a.txt', data: 'あいう' }, { name: 'フォルダ/b.bin', data: new Uint8Array([1, 2, 3]) }]);
  const u = await SN.zip.unzip(z); assert.equal(new TextDecoder().decode(u['a.txt']), 'あいう'); assert.deepEqual(Array.from(u['フォルダ/b.bin']), [1, 2, 3]);
});
test('規則ファイル: すべての決まりに出典URLと年がある', () => {
  for (const y of SN.rules.years()) {
    const rs = SN.rules.get(y); assert.equal(rs.taxYear, y); assert.ok(rs.verifiedOn);
    for (const [k, s] of Object.entries(rs.sources)) { assert.match(s.url, /^https:\/\//, k); assert.ok(s.title, k); }
    for (const r of rs.rules) { assert.ok(r.sources.length, r.id); r.sources.forEach((k) => assert.ok(rs.sources[k], r.id + ' ' + k)); if (r.status !== 'verified') assert.ok(r.unsure, r.id + ' は要確認の説明が要る'); }
    for (const d of rs.dates) { assert.ok(rs.sources[d.source], d.id); assert.ok(['公式', '目安', '要確認'].includes(d.kind), d.id); if (d.kind === '要確認') assert.equal(d.date, null, d.id); else assert.match(d.date, /^\d{4}-\d{2}-\d{2}$/); }
    for (const f of rs.flow) f.sources.forEach((k) => assert.ok(rs.sources[k], f.id + ' ' + k));
  }
  assert.equal(SN.rules.get(2031), null); assert.equal(SN.rules.missing(2031).level, '要確認');
});
