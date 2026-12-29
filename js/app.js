/* 画面: 目次、教材の表示、エディタ、実行と採点 */
(function () {
  'use strict';
  const { LESSONS, PLAYGROUND, REFERENCE, grade } = window.Lessons;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ── 保存(書きかけのコードと合格の記録。このブラウザの中だけ)
  const KEY = 'cobol-renshucho';
  let store = { code: {}, done: {}, last: '' };
  try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* 壊れていれば最初から */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* 保存できなくても使える */ } };

  // ── いま開いている課題 unit = { key, code, files, ex }
  let lesson = null, unit = null, files = {};
  const total = LESSONS.reduce((n, l) => n + l.exercises.length, 0);
  const exKey = (l, i) => `${l.id}/ex${i + 1}`;

  function drawNav() {
    let part = '';
    const cur = location.hash.slice(2).split('/')[0];
    $('nav').innerHTML = LESSONS.map((l) => {
      const d = l.exercises.filter((_, i) => store.done[exKey(l, i)]).length;
      const h = l.part !== part ? `<h2>${(part = l.part)}</h2>` : '';
      return `${h}<a href="#/${l.id}"${l.id === cur ? ' aria-current="page"' : ''}><span>${l.title}</span>${d ? `<b>${d === l.exercises.length ? '合格' : `${d}/${l.exercises.length}`}</b>` : ''}</a>`;
    }).join('');
    const done = LESSONS.reduce((n, l) => n + l.exercises.filter((_, i) => store.done[exKey(l, i)]).length, 0);
    $('progress').textContent = `練習 ${done} / ${total} 問 合格`;
    document.querySelectorAll('.top a').forEach((a) => a.toggleAttribute('aria-current', a.hash === `#/${cur}`));
  }

  function route() {
    const [id, sub] = location.hash.slice(2).split('/');
    lesson = LESSONS.find((l) => l.id === id) || null;
    if (!lesson && id !== 'free' && id !== 'ref') {
      location.replace('#/' + (store.last || LESSONS[0].id));
      return;
    }
    halt();
    closeNav();
    $('app').classList.toggle('wide', id === 'ref');
    const T = $('text');
    if (id === 'ref') {
      document.title = '早見表 | COBOL練習帳';
      T.innerHTML = `<h1>早見表</h1><p class="lead">このサイトで使える主な書き方です。説明を選ぶと、くわしいレッスンへ移れます。</p>` +
        REFERENCE.map(([h, rows]) => `<h3>${h}</h3><table class="ref"><tbody>${rows.map(([c, d, l]) => `<tr><td><code>${esc(c)}</code></td><td><a href="#/${l}">${d}</a></td></tr>`).join('')}</tbody></table>`).join('') +
        `<h3>実行環境について</h3><p>プログラムは、このサイト用に作った学習用のCOBOL実行エンジンがブラウザの中で動かしています。入力した内容が外部に送られることはありません。</p>
        <p>COBOLの基本的な命令に絞っているため、次の機能は使えません: 副プログラムの呼び出し(CALL)、COPY、SORT、索引ファイル・相対ファイル、画面制御、報告書作成。COMP や COMP-3 は書けますが、内部では通常の数字と同じ形で持ちます。</p>
        <p>手元のパソコンで本格的に動かすには、無料の <a href="https://gnucobol.sourceforge.io/" rel="noopener">GnuCOBOL</a> があります。</p>`;
    } else if (id === 'free') {
      document.title = '自由に書く | COBOL練習帳';
      T.innerHTML = `<h1>自由に書く</h1><p class="lead">思いついたプログラムを試す場所です。</p>
        <p>書いた内容はこのブラウザに自動で保存されます。書き方に迷ったら<a href="#/ref">早見表</a>を見てください。</p>
        <p>ファイルを読むプログラムを試すときは、「ファイル」タブで <code>DATA.TXT</code> の中身を書き換えるか、新しいファイルを追加します。</p>
        <h3>作ってみよう</h3><ul><li>西暦を入力すると、うるう年かどうかを答える</li><li>貯金額と年利から、10年後までの残高を表にする</li><li>1から100までの素数を並べる</li><li>名前と点数を5人分読み、点数の高い順に並べ替える</li></ul>`;
      open({ key: 'free', code: PLAYGROUND.code, files: PLAYGROUND.files });
    } else {
      store.last = id; save();
      const exN = /^ex\d+$/.test(sub || '') ? +sub.slice(2) - 1 : -1;
      const smp = /^s\d+$/.test(sub || '') ? +sub.slice(1) - 1 : 0;
      const ex = lesson.exercises[exN];
      document.title = `${lesson.title} | COBOL練習帳`;
      const tabs = [['', '説明と見本', !ex], ...lesson.exercises.map((e, i) => [`/ex${i + 1}`, `練習${lesson.exercises.length > 1 ? i + 1 : ''}`, i === exN])];
      const li = LESSONS.indexOf(lesson), nx = LESSONS[li + 1];
      const goNext = exN + 1 < lesson.exercises.length
        ? `<a class="btn main" href="#/${id}/ex${exN + 2}">${ex ? '次の練習へ' : '練習に進む'}</a>`
        : nx ? `<a class="btn main" href="#/${nx.id}">次のレッスン: ${nx.title}</a>` : `<a class="btn main" href="#/free">自由に書いてみる</a>`;
      T.innerHTML = `<div class="units">${tabs.map(([u, n, on]) => `<button type="button" data-go="#/${id}${u}"${on ? ' aria-current="true"' : ''}>${n}${u && store.done[id + u] ? ' ✓' : ''}</button>`).join('')}</div>` + (ex
        ? `<h1>${ex.title}</h1><p class="lead">${lesson.title}</p>${ex.task}
           <details><summary>ヒント</summary><p>${ex.hint}</p></details>
           <details><summary>解答例</summary><pre>${esc(ex.solution)}</pre></details><div class="next">${goNext}</div>`
        : `<h1>${lesson.title}</h1><p class="lead">${lesson.summary}</p>${lesson.body}
           ${lesson.samples.length > 1 ? `<h3>見本を選ぶ</h3><div class="next">${lesson.samples.map((s, i) => `<a class="btn" href="#/${id}/s${i + 1}"${i === smp ? ' aria-current="true"' : ''}>${s.title}</a>`).join('')}</div>` : ''}
           <div class="next">${goNext}</div>`);
      T.querySelectorAll('table').forEach((t) => { const w = document.createElement('div'); w.className = 'scroll'; t.replaceWith(w); w.append(t); });
      if (ex) open({ key: exKey(lesson, exN), code: ex.starter, files: ex.files || {}, ex });
      else { const s = lesson.samples[smp] || lesson.samples[0]; open({ key: `${id}/s${lesson.samples.indexOf(s) + 1}`, code: s.code, files: s.files || {} }); }
    }
    T.scrollTop = 0; window.scrollTo(0, 0);
    drawNav();
  }

  function open(u) {
    unit = u;
    files = { ...u.files };
    src.value = store.code[u.key] ?? u.code;
    $('grade').hidden = !u.ex;
    clearResult();
    paint();
    $('ed').scrollTo(0, 0);
    drawFiles(); drawVars(null);
    showPanel('out');
  }

  // ── エディタ
  const src = $('src'), KW = window.Cobol.KEYWORDS;
  const RULER = Array.from({ length: 8 }, (_, i) => `----+----${i + 1}`).join('');
  $('ruler').textContent = RULER.slice(0, 6) + '*' + 'A---' + RULER.slice(11, 11) + 'B' + RULER.slice(12, 72) + '|' + RULER.slice(73);
  const TOK = /(\*>.*$)|("(?:[^"]|"")*"?|'(?:[^']|'')*'?)|([\p{L}\p{N}_][\p{L}\p{N}_ー-]*)/gu;
  const hlCode = (t) => {
    let o = '', at = 0;
    for (const m of t.matchAll(TOK)) {
      o += esc(t.slice(at, m.index)); at = m.index + m[0].length;
      const c = m[1] ? 'c' : m[2] ? 's' : /^\d+$/.test(m[3]) ? 'n' : KW.has(m[3].toUpperCase()) || /^END-/i.test(m[3]) ? 'k' : '';
      o += c ? `<span class="${c}">${esc(m[0])}</span>` : esc(m[0]);
    }
    return o + esc(t.slice(at));
  };
  function paint() {
    const { free } = window.Cobol.splitLines(src.value);
    const lines = src.value.split('\n');
    document.querySelector('.code').classList.toggle('fixed', !free);
    $('hl').innerHTML = lines.map((l) => {
      if (free) return hlCode(l);
      if (l[6] === '*' || l[6] === '/') return `<span class="c">${esc(l)}</span>`;
      return `<span class="x">${esc(l.slice(0, 6))}</span>` + hlCode(l.slice(6, 72)) + (l.length > 72 ? `<span class="x">${esc(l.slice(72))}</span>` : '');
    }).join('\n') + '\n';
    $('gutter').textContent = lines.map((_, i) => i + 1).join('\n');
  }
  function mark(line, err) {
    const m = $('mark');
    m.hidden = !line;
    if (!line) return;
    m.className = err ? 'err' : '';
    m.style.top = (line - 1) * 24 + 'px';
    const ed = $('ed'), y = (line - 1) * 24;
    if (y < ed.scrollTop + 24 || y > ed.scrollTop + ed.clientHeight - 80) ed.scrollTop = Math.max(0, y - ed.clientHeight / 3);
  }
  const insert = (t) => { if (!document.execCommand('insertText', false, t)) { src.setRangeText(t, src.selectionStart, src.selectionEnd, 'end'); src.dispatchEvent(new Event('input')); } };
  src.addEventListener('input', () => {
    store.code[unit.key] = src.value;
    if (src.value === unit.code) delete store.code[unit.key];
    save(); mark(0); paint();
  });
  src.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const a = src.selectionStart, bol = src.value.lastIndexOf('\n', a - 1) + 1, col = a - bol;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('run').click(); } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const cur = src.value.slice(bol, a), ind = cur[6] === '*' ? ' '.repeat(11) : /^ */.exec(cur)[0];
      insert('\n' + ind);
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const stop = col < 7 ? 7 : 7 + 4 * (Math.floor((col - 7) / 4) + 1);
      insert(' '.repeat(stop - col));
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const back = col <= 7 ? col : ((col - 7 - 1) % 4) + 1;
      const n = Math.min(back, /( *)$/.exec(src.value.slice(bol, a))[1].length);
      if (n) { src.setSelectionRange(a - n, a); document.execCommand('delete'); }
    } else if (e.key === 'Escape') $('run').focus();
  });

  // ── 結果の表示
  let outText = '', shown = '';
  function flush() { if (shown !== outText) { $('out').textContent = shown = outText; } }
  function clearResult() { outText = ''; flush(); $('notes').textContent = ''; $('result').textContent = ''; $('state').textContent = ''; $('ask').hidden = true; mark(0); }
  function note({ message, line }, err) {
    const d = document.createElement('div');
    if (err) d.className = 'err';
    if (line) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = `${line}行目`;
      b.onclick = () => {
        mark(line, err);
        const ls = src.value.split('\n'), p = ls.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
        src.focus({ preventScroll: true }); src.setSelectionRange(p, p + (ls[line - 1] || '').length);
      };
      d.append(b);
    }
    d.append((err ? '' : '注意: ') + message);
    $('notes').append(d);
    if (err && line) mark(line, true);
  }
  let panel = 'out';
  function showPanel(p) {
    panel = p;
    const both = !!job && job.rt.stepping && p !== 'files';
    document.querySelector('.views').classList.toggle('both', both);
    for (const x of ['out', 'vars', 'files']) {
      $('tab-' + x).setAttribute('aria-selected', x === p);
      $('p-' + x).hidden = both ? x === 'files' : x !== p;
    }
  }
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => showPanel(b.dataset.p)));

  let prevVars = {};
  function drawVars(rt) {
    if (!rt) { prevVars = {}; $('p-vars').innerHTML = '<p class="empty">実行すると、終わったときの各項目の中身が表示されます。「1行ずつ」なら、変化を順に追えます。</p>'; return; }
    const rows = rt.snapshot(), now = {};
    $('p-vars').innerHTML = rows.length ? `<table><thead><tr><th>項目</th><th>PIC</th><th>中身</th></tr></thead><tbody>${rows.map((r, i) => {
      now[i] = r.value;
      const ch = i in prevVars && prevVars[i] !== r.value;
      return `<tr${ch ? ' class="ch"' : ''}><td>${'  '.repeat(r.depth)}${esc(r.name)}</td><td>${esc(r.pic)}</td><td><i>${esc(r.value.replace(/[\0\uffff]/g, '·'))}</i></td></tr>`;
    }).join('')}</tbody></table>` : '<p class="empty">このプログラムにはデータ項目がありません。</p>';
    prevVars = now;
  }

  function drawFiles() {
    const P = $('p-files');
    P.textContent = '';
    const names = Object.keys(files);
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = names.length ? 'ブラウザの中の仮のファイルです。書き換えると、次の実行で使われます。' : 'この課題ではファイルを使いません。プログラムがファイルを書き出すと、ここに現れます。';
    P.append(p);
    names.forEach((n, i) => {
      const l = document.createElement('label'), t = document.createElement('textarea');
      t.id = 'file' + i; t.rows = Math.min(12, files[n].split('\n').length + 1); t.value = files[n]; t.spellcheck = false;
      t.oninput = () => { files[n] = t.value; };
      l.append(n, t); P.append(l);
    });
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = 'ファイルを追加';
    b.onclick = () => { const n = (prompt('ファイル名(例: INPUT.DAT)') || '').trim().toUpperCase(); if (n) { files[n] = files[n] || ''; drawFiles(); } };
    P.append(b);
  }

  // ── 実行
  let job = null; // { rt, wake }
  const pause = () => new Promise((r) => setTimeout(r, 0));
  function busy(on) { $('stop').disabled = !on; $('grade').disabled = on; $('run').textContent = on && job.rt.stepping ? '続ける' : '実行'; $('run').disabled = on && !(job && job.rt.stepping); $('step').disabled = on && !(job && job.rt.stepping); }
  function halt() { if (job) { const j = job; job = null; j.dead = true; if (j.wake) j.wake(''); } $('ask').hidden = true; busy(false); }

  async function start(stepping) {
    halt(); clearResult();
    let prog;
    try { prog = window.Cobol.compile(src.value); } catch (e) {
      if (!(e instanceof window.Cobol.CobolError)) throw e;
      showPanel('out'); note(e, true); $('state').textContent = '文法エラー';
      return;
    }
    prog.warnings.forEach((w) => note(w));
    const me = { wake: null, dead: false };
    let touched = false;
    me.rt = window.Cobol.createRuntime(prog, {
      files, warn: (w) => { if (!me.dead) note(w); }, onFile: () => { touched = true; },
      out: (s) => { if (me.dead) return; outText += s; if (outText.length > 3e5) throw new window.Cobol.CobolError('出力が多すぎるため止めました。無限ループになっていないか確認してください。'); },
    });
    me.rt.stepping = stepping;
    job = me; prevVars = {};
    busy(true); showPanel(panel === 'files' ? 'out' : panel === 'vars' && stepping ? 'vars' : 'out');
    $('state').textContent = stepping ? '1行ずつ実行中' : '実行中';
    let err = null;
    try {
      const it = me.rt.run();
      let r = it.next(), t = performance.now();
      while (!r.done && !me.dead) {
        const v = r.value; let send;
        if (v.t === 'tick') {
          if (performance.now() - t > 30) { flush(); await pause(); t = performance.now(); }
        } else {
          flush();
          if (me.rt.stepping || v.t === 'step') drawVars(me.rt);
          if (v.t === 'step') {
            mark(v.line); $('state').textContent = `次は ${v.line}行目`;
            await new Promise((ok) => { me.wake = ok; });
          } else {
            $('asklabel').textContent = `入力(${v.name})`;
            $('ask').hidden = false; $('line').value = ''; $('state').textContent = '入力待ち';
            showPanel(me.rt.stepping ? panel : 'out');
            $('line').focus({ preventScroll: innerWidth > 860 });
            $('ask').scrollIntoView({ block: 'nearest' });
            send = await new Promise((ok) => { me.wake = ok; });
            if (me.dead) break;
            $('ask').hidden = true; outText += send + '\n';
            $('state').textContent = me.rt.stepping ? '1行ずつ実行中' : '実行中';
          }
          me.wake = null; t = performance.now();
        }
        if (me.dead) break;
        r = it.next(send);
      }
    } catch (e) {
      if (!(e instanceof window.Cobol.CobolError)) throw e;
      err = e;
    }
    if (me.dead) return;
    flush();
    if (touched) drawFiles();
    drawVars(me.rt);
    const wasStep = me.rt.stepping;
    job = null; busy(false); mark(0);
    if (!wasStep) showPanel(panel);
    if (err) { note(err, true); $('state').textContent = '実行エラー'; } else $('state').textContent = outText ? '終了' : '終了(表示なし)';
  }

  $('run').onclick = () => {
    if (job && job.rt.stepping) { job.rt.stepping = false; mark(0); $('state').textContent = '実行中'; busy(true); showPanel('out'); if (job.wake && $('ask').hidden) job.wake(); } else if (!job) start(false);
  };
  $('step').onclick = () => { if (!job) start(true); else if (job.wake && $('ask').hidden) job.wake(); else $('line').focus(); };
  $('stop').onclick = () => { flush(); halt(); mark(0); showPanel(panel); $('state').textContent = '停止しました'; };
  $('ask').onsubmit = (e) => { e.preventDefault(); if (job && job.wake) job.wake($('line').value); };
  $('reset').onclick = () => {
    if (src.value !== unit.code && !confirm('書いた内容を消して、最初の状態に戻しますか?')) return;
    halt(); delete store.code[unit.key]; save(); open(unit);
  };

  // ── 採点
  const diffPre = (got, want) => {
    const w = want.trimEnd().split('\n').map((l) => l.trimEnd()), g = (got || '').trimEnd().split('\n').map((l) => l.trimEnd());
    return `<pre>${g.map((l, i) => (l === w[i] ? esc(l) : `<span class="d">${esc(l) || ' '}</span>`)).join('\n')}</pre>`;
  };
  $('grade').onclick = () => {
    halt(); clearResult(); showPanel('out');
    const g = grade(unit.ex, src.value), R = $('result');
    if (g.pass) {
      store.done[unit.key] = 1; save(); drawNav();
      outText = g.results[0].out; flush();
      const n = document.querySelector('#text .next .main');
      R.innerHTML = `<div class="pass"><div class="stamp">合格</div><div><p>${g.results.length > 1 ? `${g.results.length}通りの確認に、すべて正しく答えました。` : '正しく表示できました。'}</p>${n ? n.outerHTML : ''}</div></div>`;
      const tab = document.querySelector('.units [aria-current]');
      if (tab && !tab.textContent.includes('✓')) tab.append(' ✓');
      $('state').textContent = '合格';
      return;
    }
    $('state').textContent = 'もう少し';
    const bad = g.results.find((r) => !r.ok);
    if (bad && bad.error && !bad.error.line && !bad.out) { note(bad.error, true); return; }
    if (bad) {
      const okN = g.results.filter((r) => r.ok).length;
      const inp = bad.test.input ? `<div>入力<pre>${esc(bad.test.input.join('\n'))}</pre></div>` : bad.test.files ? Object.entries(bad.test.files).map(([n, t]) => `<div>${esc(n)}<pre>${esc(t) || '(空のファイル)'}</pre></div>`).join('') : '';
      const fd = bad.fileDiff;
      R.innerHTML = `<div class="fail"><p><b>まだ正しくありません。</b>${g.results.length > 1 ? `${g.results.length}通りのうち${okN}通りが正解です。次の場合に違いがあります。` : ''}</p><div class="cmp">${inp}` +
        (fd && !bad.error ? `<div>期待する ${esc(fd.name)}<pre>${esc(fd.want) || '(空のファイル)'}</pre></div><div>あなたの ${esc(fd.name)}${fd.got === undefined ? '<pre>(作られていません)</pre>' : diffPre(fd.got, fd.want)}</div>`
          : `<div>期待する表示<pre>${esc(bad.test.expect) || '(何も表示しない)'}</pre></div><div>あなたの表示${diffPre(bad.out, bad.test.expect)}</div>`) + '</div></div>';
      if (bad.error) note(bad.error, true);
      bad.warnings.forEach((w) => note(w));
    } else R.innerHTML = `<div class="fail"><p><b>表示は正しいですが、書き方の条件が残っています。</b></p>${g.missing.map((m) => `<p>${esc(m)}</p>`).join('')}</div>`;
  };

  // ── 目次の開閉など
  const closeNav = () => { $('nav').classList.remove('open'); $('menu').setAttribute('aria-expanded', 'false'); };
  $('menu').onclick = () => $('menu').setAttribute('aria-expanded', $('nav').classList.toggle('open'));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#nav, #menu')) closeNav();
    const go = e.target.closest('[data-go]');
    if (go) location.hash = go.dataset.go;
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNav(); });
  window.addEventListener('hashchange', route);
  route();
})();
