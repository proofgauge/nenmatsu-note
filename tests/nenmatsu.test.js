'use strict';
/* 年末調整ノート: 画面・次にやること・出す物の一覧・確定申告への案内・v0.3 のファイル */
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
globalThis.SN_TOOL = 'nenmatsu';
const SN = require('../core/src/index.js'); SN.useTool('nenmatsu');
const M = SN.model, T = SN.tebiki, ROOT = path.join(__dirname, '..');
const rd = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('年末調整ノートの画面: 年末調整・確定申告も要る？・期限・手引き・設定だけ', () => {
  const v = M.newVault();
  assert.deepEqual(SN.steps.visibleTabs(v), ['home', 'nencho', 'flow', 'schedule', 'tebiki', 'settings']);
  assert.equal(SN.tool.roles.length, 1); assert.equal(SN.tool.nta, false); assert.equal(SN.tool.key, 'nenmatsu-note.v1');
  for (const t of ['medical', 'pension', 'business', 'forms', 'kc']) assert.ok(!SN.tools.hasTab(t), t);
  assert.equal(SN.tools.whereTab('medical').id, 'iryouhi'); assert.equal(SN.tools.whereTab('business').id, 'shinkoku');
});
test('次にやること: 年末調整 → 確定申告も要るか。答えると済みになる', () => {
  const v = M.newVault(); const a = M.addPerson(v, { label: 'わたし', name: '試験 太郎', birthYear: 1985 }); v.settings.filer = a.id; v.settings.role = 'employee';
  const f = M.filing(v, 2026, a.id, true); let st = SN.steps.steps(v, 2026, a.id);
  assert.deepEqual(st.map((s) => s.id), ['nencho', 'flow']); assert.equal(SN.steps.next(st).id, 'nencho');
  f.nencho = { answers: { spouse: true }, done: true }; assert.equal(SN.steps.next(SN.steps.steps(v, 2026, a.id)).id, 'flow');
  f.flowAnswers = { work: 'salary' }; assert.equal(SN.steps.next(SN.steps.steps(v, 2026, a.id)), null);
});
test('出す物の一覧: 答えに合わせて申告書と証明書が出る（出典つき）', () => {
  const p0 = T.nenchoPlan({}); assert.equal(p0.forms.length, 2); assert.equal(p0.certs.length, 0);
  const p = T.nenchoPlan({ spouse: true, life: true, quake: true });
  assert.equal(p.forms.length, 3); assert.ok(p.forms.some((x) => x.id === 'hoken'));
  assert.ok(p.certs.length >= 2); assert.ok(p.certs.includes('地震保険料控除証明書'));
});
test('手引き: 年末調整の章・用語集・期限。医療費や事業の章は無い。簡潔版と詳しい版で出典は同じ', () => {
  const v = SN.demo.build(); const Y = 2026, P = v.settings.filer;
  const ids = T.chapters(v, Y, P).mine.map((c) => c.id); assert.ok(ids.includes('nencho') && ids.includes('yougo') && ids.includes('karenda'));
  assert.ok(!ids.includes('iryou') && !ids.includes('jigyou') && !ids.includes('kc-medical'));
  const s = strip(T.chapterHTML(v, Y, P, 'nencho', 'short')), l = strip(T.chapterHTML(v, Y, P, 'nencho', 'long'));
  assert.ok(s.length < l.length); assert.match(l, /よくある間違い/);
  const words = T.yougo().map((x) => x[0]); assert.ok(words.includes('年末調整')); assert.ok(words.includes('特定扶養親族')); assert.ok(!words.includes('棚卸') && !words.includes('セルフメディケーション税制'));
  const dates = SN.checklist.items(v, Y, P, '2026-11-01').items.map((i) => i.id || i.title).join(' ');
  assert.ok(/nencho|年末調整/.test(dates)); assert.ok(!/セルフメディケーション/.test(dates));
});
test('確定申告への案内: 年末調整で済まない人には、申告ノート・医療費ノートの名前を出す', () => {
  const d = SN.flow.decide(2026, { work: 'salary', iryou: true, furusato: 0, housing: '', otherIncome: 0 });
  assert.ok(d.verdict); assert.ok(d.sources.length > 0);
  assert.match(SN.tools.nm('iryouhi'), /医療費ノート/); assert.match(SN.tools.nm('shinkoku'), /申告ノート/);
});
test('練習用の会社員（架空）: 答えが入っていて、医療費・年金は無い', () => {
  const v = rd('examples/demo-household.json'); assert.equal(v.madeBy, 'nenmatsu');
  const f = v.filings['2026'][v.settings.filer]; assert.deepEqual(Object.keys(f.nencho.answers).sort(), ['life', 'quake', 'spouse']);
  assert.equal(f.medical.length, 0); assert.equal(f.pension.length, 0);
});
test('v0.3 の申告ノートのファイル: 年末調整の答えはそのまま使え、ほかの記録は消さずに残る', () => {
  const v = rd('tests/fixtures/v03-note.json'); const c = M.contents(v);
  assert.equal(c.nencho, true); assert.ok(c.medical > 0); assert.equal(c.pension, true);
  const fid = Object.keys(v.filings['2026']).find((k) => v.filings['2026'][k].nencho);
  assert.deepEqual(v.filings['2026'][fid].nencho.answers, { spouse: true, life: true });
  const into = M.newVault(); M.merge(into, v); assert.equal(M.contents(into).medical, c.medical, '合わせても医療費は消えない');
});
test('ビルド: 国税庁の様式は入れない。通信の記述なし', () => {
  const html = fs.readFileSync(path.join(ROOT, 'site', 'nenmatsu-note.html'), 'utf8');
  assert.match(html, /<title>年末調整ノート/); assert.match(html, /connect-src 'none'/);
  assert.ok(!html.includes('SN.template =')); assert.ok(!/fetch\(|XMLHttpRequest|WebSocket\(/.test(html));
});
