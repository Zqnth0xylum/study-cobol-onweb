/*
 * ブラウザで動く学習用 COBOL インタプリタ
 *
 *   const prog = Cobol.compile(source);        // 文法エラーは CobolError(line つき) を投げる
 *   const rt = Cobol.createRuntime(prog, { out, warn, files });
 *   const it = rt.run();                       // ジェネレータ。次のいずれかを yield する
 *     { t: 'input' }  → it.next('入力された1行')
 *     { t: 'tick' }   → 画面に制御を返す機会
 *     { t: 'step', line } → rt.stepping が true のとき、各命令の直前
 *
 * 記憶域は「1文字=1桁」の配列で、集団項目・REDEFINES・OCCURS は同じ配列への窓として扱う。
 */
(function (root) {
  'use strict';

  class CobolError extends Error {
    constructor(message, line) { super(message.replace(/」 (?=[ぁ-ん])/g, '」')); this.name = 'CobolError'; this.line = line || 0; }
  }

  // ───────────────────────── 十進数 { n: BigInt, s: 小数桁数 }
  const P10 = [1n];
  const p10 = (k) => { while (P10.length <= k) P10.push(P10[P10.length - 1] * 10n); return P10[k]; };
  const D = (n, s = 0) => ({ n: BigInt(n), s });
  const ZERO = D(0);
  const babs = (x) => (x < 0n ? -x : x);
  function align(a, b) {
    if (a.s === b.s) return [a.n, b.n, a.s];
    return a.s > b.s ? [a.n, b.n * p10(a.s - b.s), a.s] : [a.n * p10(b.s - a.s), b.n, b.s];
  }
  const dadd = (a, b) => { const [x, y, s] = align(a, b); return { n: x + y, s }; };
  const dsub = (a, b) => { const [x, y, s] = align(a, b); return { n: x - y, s }; };
  const dcmp = (a, b) => { const [x, y] = align(a, b); return x < y ? -1 : x > y ? 1 : 0; };
  const trimDec = (a) => { let { n, s } = a; while (s > 0 && n % 10n === 0n) { n /= 10n; s--; } return { n, s }; };
  const dmul = (a, b) => ({ n: a.n * b.n, s: a.s + b.s });
  class DivZero extends Error {}
  function ddiv(a, b) {
    if (b.n === 0n) throw new DivZero();
    return trimDec({ n: (a.n * p10(30 + b.s)) / b.n, s: 30 + a.s });
  }
  function rescale(v, s, round) {
    if (v.s <= s) return v.n * p10(s - v.s);
    const f = p10(v.s - s);
    let q = v.n / f;
    if (round && babs(v.n % f) * 2n >= f) q += v.n < 0n ? -1n : 1n;
    return q;
  }
  const dint = (v) => Number(rescale(v, 0, false));
  function dparse(t) {
    const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(t);
    const n = BigInt((m[2] + (m[3] || '')) || '0');
    return { n: m[1] === '-' ? -n : n, s: (m[3] || '').length };
  }
  const dfromFloat = (x) => {
    if (!isFinite(x)) return ZERO;
    return trimDec(dparse(x.toFixed(15)));
  };
  function dpow(a, b) {
    const e = trimDec(b);
    if (e.s === 0 && babs(e.n) <= 999n) {
      const k = Number(babs(e.n));
      const r = { n: a.n ** BigInt(k), s: a.s * k };
      return e.n < 0n ? ddiv(D(1), r) : r;
    }
    return dfromFloat(Math.pow(Number(dtext(a)), Number(dtext(b))));
  }
  function dtext(v) {
    const t = trimDec(v);
    const neg = t.n < 0n;
    let d = babs(t.n).toString();
    if (t.s) { d = d.padStart(t.s + 1, '0'); d = d.slice(0, -t.s) + '.' + d.slice(-t.s); }
    return (neg ? '-' : '') + d;
  }

  // ───────────────────────── 字句解析
  const VERBS = new Set(('ACCEPT ADD CALL CLOSE COMPUTE CONTINUE DELETE DISPLAY DIVIDE EVALUATE EXIT GO GOBACK IF INITIALIZE ' +
    'INSPECT MERGE MOVE MULTIPLY OPEN PERFORM READ RELEASE RETURN REWRITE SEARCH SET SORT START STOP STRING SUBTRACT UNSTRING WRITE NEXT ALTER CANCEL COPY').split(' '));
  const CONNECT = new Set('UPON NO ON OVERFLOW UP DOWN OF IN FOR INITIAL CONVERTING CHARACTERS ADVANCING DELIMITER SENTENCE'.split(' '));
  const FIGS = {
    ZERO: '0', ZEROS: '0', ZEROES: '0', SPACE: ' ', SPACES: ' ', QUOTE: '"', QUOTES: '"',
    'HIGH-VALUE': '\uffff', 'HIGH-VALUES': '\uffff', 'LOW-VALUE': '\0', 'LOW-VALUES': '\0',
  };
  const RESERVED = new Set([...VERBS, ...Object.keys(FIGS), ...('ELSE WHEN UNTIL VARYING TIMES THRU THROUGH TO FROM BY INTO GIVING ' +
    'ROUNDED AND OR NOT IS THAN EQUAL GREATER LESS NUMERIC ALPHABETIC DATA DIVISION SECTION PROCEDURE PIC PICTURE VALUE ' +
    'OCCURS REDEFINES INDEXED FILLER RUN THEN ALSO OTHER ANY TRUE FALSE FUNCTION END-IF END-PERFORM END-EVALUATE AT END ' +
    'DATE TIME DAY COUNT LENGTH LINE INPUT OUTPUT FILE RECORD SIZE ERROR TALLYING REPLACING ALL LEADING FIRST ' +
    'USAGE COMP DISPLAY POINTER DELIMITED REMAINDER TEST BEFORE AFTER WITH STATUS KEY SIGN TITLE TYPE').split(' ')]);

  /** 固定形式か自由形式かを決め、行ごとの本文と桁位置を返す */
  function splitLines(src) {
    const raw = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
    let free = false;
    for (const l of raw) {
      if (!l.trim()) continue;
      if (/^\s*>>\s*SOURCE\b.*FREE/i.test(l)) { free = true; break; }
      if (/^\s*\*/.test(l)) { if (/^\s*\*>/.test(l) && l.search(/\S/) !== 6) continue; if (l[6] === '*') break; continue; }
      free = l.search(/\S/) < 6 && !/^\d{6}/.test(l);
      break;
    }
    return { raw, free };
  }

  const WORD_RE = /[\p{L}\p{N}\p{M}_ー][\p{L}\p{N}\p{M}_ー-]*/uy;
  const NUM_RE = /\d+(?:\.\d+)?(?![\p{L}\p{N}_-])|\.\d+/uy;

  function lex(src, warnings) {
    const { raw, free } = splitLines(src);
    const toks = [];
    let expectPic = false;
    raw.forEach((full, li) => {
      const line = li + 1;
      const err = (m) => { throw new CobolError(m, line); };
      let text = full, i = 0;
      if (!text.trim()) return;
      if (/^\s*>>/.test(text)) return;
      if (!free) {
        const ind = text[6] || ' ';
        if (ind === '*' || ind === '/') return;
        if (/^\s*\*>/.test(text)) return;
        const seq = text.slice(0, 6);
        if (/[^\s\d]/.test(seq)) {
          err('1〜6桁目(行番号の欄)に命令が書かれています。固定形式では8桁目以降に書きます。行の先頭に空白を7つ入れてください。');
        }
        if (ind === '-') err('7桁目の「-」(行の継続)には、このサイトの実行環境は対応していません。長い文字列は & でつないでください。');
        if (ind === 'D' || ind === 'd') return;
        if (ind !== ' ') err(`7桁目に「${ind}」があります。7桁目は注記(*)などの専用の欄です。命令は8桁目から書きます。`);
        if (text.length > 72 && text.slice(72).trim()) {
          warnings.push({ line, message: `73桁目以降「${text.slice(72).trim().slice(0, 12)}」は無視されました。命令は72桁目までに書きます。` });
        }
        text = text.slice(0, 72);
        i = 7;
      }
      while (i < text.length) {
        const c = text[i];
        if (c === ' ') { i++; continue; }
        if (c === '\u3000') err('命令の中に全角スペースがあります。半角スペースに直してください。');
        if (c === '*' && text[i + 1] === '>') return;
        const col = i;
        if (expectPic) {
          const m = /^\S+/.exec(text.slice(i))[0];
          if (/^IS$/i.test(m)) { i += m.length; continue; }
          let pic = m, dot = false;
          if (/[.,;]$/.test(pic)) { dot = pic.endsWith('.'); pic = pic.slice(0, -1); }
          toks.push({ t: 'pic', v: pic, line, col });
          i += m.length;
          if (dot) toks.push({ t: '.', v: '.', line, col: i - 1 });
          expectPic = false;
          continue;
        }
        if (c === '"' || c === "'") {
          let j = i + 1, s = '';
          for (;;) {
            if (j >= text.length) err(`文字列が ${c} で閉じられていません。${!free && full.length > 72 ? '72桁目を越えていないかも確認してください。' : ''}`);
            if (text[j] === c) { if (text[j + 1] === c) { s += c; j += 2; continue; } break; }
            s += text[j++];
          }
          toks.push({ t: 'str', v: s, line, col });
          i = j + 1;
          continue;
        }
        if (/[“”‘’＂＇]/.test(c)) err('全角の引用符が使われています。半角の " または \' に直してください。');
        if (/[\uff01-\uff5e]/.test(c)) err(`命令の中に全角文字「${c}」があります。半角に直してください。`);
        if ((c === ',' || c === ';') && (i + 1 >= text.length || text[i + 1] === ' ')) { i++; continue; }
        NUM_RE.lastIndex = i;
        let m = NUM_RE.exec(text);
        if (m && (c !== '.' || /[\s(+\-*/=<>]/.test(text[i - 1] || ' '))) {
          toks.push({ t: 'num', v: m[0], line, col });
          i += m[0].length;
          continue;
        }
        WORD_RE.lastIndex = i;
        m = WORD_RE.exec(text);
        if (m) {
          let w = m[0];
          const zen = /[\uff01-\uff5e]/.exec(w);
          if (zen) err(`「${w}」に全角文字「${zen[0]}」が含まれています。半角に直してください。`);
          while (w.endsWith('-')) w = w.slice(0, -1);
          const v = w.toUpperCase();
          if (v === 'PIC' || v === 'PICTURE') expectPic = true;
          toks.push({ t: 'word', v, raw: w, line, col });
          i += w.length;
          continue;
        }
        const two = text.slice(i, i + 2);
        if (['**', '>=', '<=', '<>'].includes(two)) { toks.push({ t: two, v: two, line, col }); i += 2; continue; }
        if ('.+-*/=<>():&'.includes(c)) { toks.push({ t: c, v: c, line, col }); i++; continue; }
        err(`「${c}」はここでは使えない文字です。`);
      }
    });
    toks.push({ t: 'eof', v: 'プログラムの終わり', line: toks.length ? toks[toks.length - 1].line : 1, col: 0 });
    return toks;
  }

  // ───────────────────────── PICTURE
  function parsePic(p, line) {
    const src = p.toUpperCase();
    if (/[()]/.test(src.replace(/\(\d+\)/g, ''))) throw new CobolError(`PIC ${p} のかっこの書き方が正しくありません。例: PIC X(10)`, line);
    const full = src.replace(/(.)\((\d+)\)/g, (_, c, n) => {
      if (+n < 1 || +n > 100000) throw new CobolError(`PIC ${p} の桁数が正しくありません。`, line);
      return c.repeat(+n);
    });
    if (full.includes('P')) throw new CobolError('PIC の P には対応していません。', line);
    if (/^S?9*V?9*$/.test(full) && full.includes('9')) {
      const [a, b = ''] = full.replace('S', '').split('V');
      if (a.length + b.length > 38) throw new CobolError('数値項目の桁数が大きすぎます(最大38桁)。', line);
      return { cat: 'num', size: a.length + b.length, int: a.length, dec: b.length, signed: full[0] === 'S', text: p };
    }
    if (/^[XA9N]+$/.test(full)) return { cat: 'alnum', size: full.length, text: p, alpha: /^A+$/.test(full) };
    if (/^[XA9NB0/]+$/.test(full) && /[XAN]/.test(full)) return { cat: 'aedit', size: full.length, syms: [...full], text: p };
    if (/^[9Z*,.B0/+\-$\\¥VCRDB]+$/.test(full)) {
      const syms = full.match(/CR|DB|./g);
      if (!syms.some((c) => c === 'C' || c === 'R' || c === 'D')) {
        const count = (c) => syms.filter((x) => x === c).length;
        const float = ['+', '-', '$', '\\', '¥'].find((c) => count(c) > 1) || null;
        let int = 0, dec = 0, seen = false, first = true, hasNine = false;
        for (const c of syms) {
          if (c === '.' || c === 'V') { if (seen) throw new CobolError(`PIC ${p} に小数点が2つあります。`, line); seen = true; continue; }
          if (c === float && first) { first = false; continue; }
          if (c === '9' || c === 'Z' || c === '*' || c === float) { if (seen) dec++; else int++; }
          if (c === '9') hasNine = true;
        }
        if (int + dec > 0) {
          const signed = syms.some((c) => '+-'.includes(c) || c === 'CR' || c === 'DB');
          return { cat: 'edit', size: full.replace('V', '').length, syms, float, int, dec, hasNine, signed, text: p };
        }
      }
    }
    throw new CobolError(`PIC ${p} の書き方が正しくありません。`, line);
  }

  function formatEdited(pic, v) {
    const neg = v.n < 0n;
    const digits = babs(rescale(v, pic.dec, false)).toString().padStart(pic.int + pic.dec, '0').slice(-(pic.int + pic.dec));
    const isZero = /^0*$/.test(digits);
    const star = pic.syms.includes('*');
    if (isZero && !pic.hasNine && (pic.float || pic.syms.includes('Z') || star)) {
      if (star) return pic.syms.filter((c) => c !== 'V').map((c) => (c === '.' ? '.' : c === 'CR' || c === 'DB' ? '**' : '*')).join('');
      return ' '.repeat(pic.size);
    }
    const out = [];
    let di = 0, leading = true, suppress = false, firstFloat = true, firstPos = -1;
    const fill = star ? '*' : ' ';
    const shown = () => { if (leading) { leading = false; firstPos = out.length; } };
    for (const c of pic.syms) {
      if (c === '9') { shown(); out.push(digits[di++]); continue; }
      if (c === 'Z' || c === '*' || c === pic.float) {
        suppress = true;
        if (c === pic.float && firstFloat) { firstFloat = false; out.push(' '); continue; }
        const d = digits[di++];
        if (leading && d === '0') out.push(fill); else { shown(); out.push(d); }
        continue;
      }
      switch (c) {
        case 'V': shown(); break;
        case '.': shown(); out.push('.'); break;
        case ',': case '/': case '0': out.push(leading && suppress ? fill : c); break;
        case 'B': out.push(leading && suppress ? fill : ' '); break;
        case '+': out.push(neg ? '-' : '+'); break;
        case '-': out.push(neg ? '-' : ' '); break;
        case 'CR': case 'DB': out.push(...(neg && !isZero ? c : '  ')); break;
        default: out.push(c);
      }
    }
    if (pic.float) {
      const f = pic.float;
      const sign = f === '+' ? (neg ? '-' : '+') : f === '-' ? (neg ? '-' : ' ') : f;
      const at = (firstPos < 0 ? out.length : firstPos) - 1;
      if (at >= 0) out[at] = sign;
    }
    return out.join('');
  }

  // ───────────────────────── 構文解析 + クロージャへの変換
  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function suggest(name, list) {
    let best = null, bd = Math.max(1, Math.floor(name.length / 3)) + 1;
    for (const n of list) { const k = lev(name, n); if (k < bd) { bd = k; best = n; } }
    return best ? ` もしかして「${best}」ですか?` : '';
  }

  function compile(src) {
    const warnings = [];
    const toks = lex(src, warnings);
    let p = 0;
    const names = new Map();      // データ名 → 項目[]
    const conds = new Map();      // 88条件名 → 条件[]
    const records = [];           // 01/77レベル
    const files = new Map();
    const procs = [];             // 段落
    const procNames = new Map();
    const fixups = [];
    let memSize = 0;

    const fail = (m, tok) => { throw new CobolError(m, (tok || toks[p]).line); };
    const peek = (k = 0) => toks[Math.min(p + k, toks.length - 1)];
    const next = () => toks[Math.min(p++, toks.length - 1)];
    const isW = (w, k = 0) => peek(k).t === 'word' && peek(k).v === w;
    const eat = (...ws) => { for (const w of ws) if (isW(w)) { p++; return w; } return null; };
    const eatT = (t) => (peek().t === t ? next() : null);
    const show = (t) => (t.t === 'str' ? `"${t.v}"` : t.t === 'eof' ? t.v : `「${t.raw || t.v}」`);
    const prevLine = () => toks[Math.max(0, p - 1)].line;
    const need = (w) => { if (!eat(w)) throw new CobolError(`${w} が必要ですが、${show(peek())} があります。`, peek().line); };
    const needDot = (after) => {
      if (!eatT('.')) throw new CobolError(`${after || '文'}の終わりにピリオド(.)がありません。`, prevLine());
    };

    // ── DIVISION
    function parseProgram() {
      if (!eat('IDENTIFICATION', 'ID')) fail('プログラムは IDENTIFICATION DIVISION. で始めます。');
      need('DIVISION'); needDot('IDENTIFICATION DIVISION');
      if (!eat('PROGRAM-ID')) fail('IDENTIFICATION DIVISION の次に PROGRAM-ID. プログラム名. が必要です。');
      needDot('PROGRAM-ID');
      const nameTok = next();
      if (nameTok.t !== 'word' && nameTok.t !== 'str') fail('PROGRAM-ID. の次にプログラム名を書きます。', nameTok);
      needDot('プログラム名');
      const atDiv = () => peek().t === 'eof' || (peek().t === 'word' && isW('DIVISION', 1));
      while (!atDiv()) next();
      let seen = 0;
      const order = ['ENVIRONMENT', 'DATA', 'PROCEDURE'];
      while (peek().t !== 'eof') {
        const t = next();
        const k = order.indexOf(t.v);
        if (k < 0 || !isW('DIVISION')) fail(`${show(t)} は正しい DIVISION の名前ではありません。${suggest(t.v, order)}`, t);
        if (k < seen) fail('DIVISION の順番が違います。IDENTIFICATION → ENVIRONMENT → DATA → PROCEDURE の順に書きます。', t);
        seen = k + 1;
        next();
        if (t.v === 'PROCEDURE') {
          needDot('PROCEDURE DIVISION');
          layoutAll();
          parseProcedure();
          return;
        }
        needDot(`${t.v} DIVISION`);
        if (t.v === 'ENVIRONMENT') parseEnvironment(atDiv); else parseData(atDiv);
      }
      fail('PROCEDURE DIVISION. がありません。');
    }

    function parseEnvironment(atDiv) {
      while (!atDiv()) {
        if (!eat('SELECT')) { next(); continue; }
        eat('OPTIONAL');
        const n = next();
        const f = { name: n.v, assign: null, statusTok: null, record: null, line: n.line };
        need('ASSIGN'); eat('TO');
        const a = next();
        if (a.t !== 'str' && a.t !== 'word') fail('ASSIGN TO の次にファイル名を "SALES.DAT" のように書きます。', a);
        f.assign = a.v;
        while (peek().t !== '.') {
          if (atDiv()) fail('SELECT 文の終わりにピリオド(.)がありません。', n);
          const w = next();
          if (w.v === 'ORGANIZATION') { eat('IS'); eat('LINE'); if (!eat('SEQUENTIAL')) fail('このサイトの実行環境は順編成(LINE SEQUENTIAL)のみに対応しています。'); } else if (w.v === 'STATUS') { eat('IS'); f.statusTok = next(); } else if (!['FILE', 'ACCESS', 'MODE', 'IS', 'SEQUENTIAL', 'LINE'].includes(w.v)) fail(`SELECT 文の ${show(w)} には対応していません。`, w);
        }
        next();
        files.set(f.name, f);
      }
    }

    function parseData(atDiv) {
      let curFile = null;
      while (!atDiv()) {
        const t = next();
        if (t.t === 'word' && ['WORKING-STORAGE', 'LOCAL-STORAGE', 'FILE'].includes(t.v)) {
          need('SECTION'); needDot(`${t.v} SECTION`); curFile = null; continue;
        }
        if (t.v === 'LINKAGE' || t.v === 'SCREEN' || t.v === 'REPORT') fail(`${t.v} SECTION には対応していません。`, t);
        if (t.v === 'FD') {
          const n = next();
          curFile = files.get(n.v);
          if (!curFile) fail(`ファイル ${show(n)} が FILE-CONTROL の SELECT で定義されていません。`, n);
          while (peek().t !== '.' && peek().t !== 'eof') next();
          needDot('FD');
          continue;
        }
        if (t.t !== 'num') {
          if (t.t === 'word' && /SECTION/.test(peek().v)) fail(`${show(t)} SECTION は正しくありません。${suggest(t.v, ['WORKING-STORAGE', 'FILE'])}`, t);
          fail(`データ定義は 01 や 05 などのレベル番号で始めます。${show(t)} があります。`, t);
        }
        parseItem(t, curFile);
      }
    }

    const stack = [];
    let lastItem = null;
    function parseItem(t, curFile) {
      const level = +t.v;
      if (level === 88) {
        const n = next();
        if (!lastItem) fail('88レベルの前に、対象になるデータ項目が必要です。', t);
        if (!eat('VALUE', 'VALUES')) fail(`条件名 ${show(n)} には VALUE が必要です。`);
        eat('IS', 'ARE');
        const vals = [];
        while (peek().t !== '.' && peek().t !== 'eof') {
          const a = literal('88レベルの VALUE');
          vals.push([a, eat('THRU', 'THROUGH') ? literal('THRU') : null]);
        }
        needDot('88レベル');
        const c = { name: n.v, item: lastItem, vals };
        (conds.get(n.v) || conds.set(n.v, []).get(n.v)).push(c);
        return;
      }
      if (!((level >= 1 && level <= 49) || level === 77)) fail(`レベル番号 ${t.v} は使えません(01〜49、77、88)。`, t);
      const it = { level, name: 'FILLER', filler: true, children: [], parent: null, pic: null, line: t.line, value: null, occurs: 0, index: [], redef: null, file: null };
      if (peek().t === 'word' && !['PIC', 'PICTURE', 'VALUE', 'OCCURS', 'REDEFINES', 'USAGE', 'COMP', 'COMP-3', 'BINARY'].includes(peek().v)) {
        const n = next();
        if (n.v !== 'FILLER') {
          if (RESERVED.has(n.v)) fail(`${show(n)} は COBOL の予約語なので、データ名に使えません。WS-${n.v} などに変えてください。`, n);
          if (n.v.length > 31) fail(`データ名 ${show(n)} が長すぎます(31文字まで)。`, n);
          it.name = n.v; it.filler = false;
        }
      }
      if (level === 1 || level === 77) stack.length = 0;
      else {
        while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
        if (!stack.length) fail(`レベル ${t.v} の項目の上に、01レベルの項目がありません。`, t);
        it.parent = stack[stack.length - 1];
        if (it.parent.pic) fail(`「${it.parent.name}」には PIC があるので、下位の項目を持てません。レベル番号を確認してください。`, t);
      }
      while (peek().t !== '.') {
        const w = next();
        if (w.t === 'eof' || w.t === 'num' || (w.t === 'word' && (isW('DIVISION') || isW('SECTION')))) throw new CobolError(`「${it.name}」の定義の終わりにピリオド(.)がありません。`, toks[p - 2].line);
        switch (w.v) {
          case 'PIC': case 'PICTURE': {
            const q = next();
            if (q.t !== 'pic') fail('PIC の次に X(10) や 9(3) のような形を書きます。', w);
            it.pic = parsePic(q.v, q.line);
            break;
          }
          case 'VALUE': eat('IS'); it.value = literal('VALUE'); it.valueLine = w.line; break;
          case 'OCCURS': {
            const n = next();
            if (n.t !== 'num' || +n.v < 1) fail('OCCURS の次に繰り返し回数を数字で書きます。', n);
            if (level === 1 || level === 77) fail('OCCURS は 01 レベルには書けません。01 の下に 05 などで書きます。', w);
            it.occurs = +n.v;
            if (eat('TO')) fail('OCCURS ... DEPENDING ON(可変長の表)には対応していません。');
            eat('TIMES');
            while (eat('ASCENDING', 'DESCENDING')) { eat('KEY'); eat('IS'); next(); }
            if (eat('INDEXED')) {
              eat('BY');
              while (peek().t === 'word' && !['PIC', 'PICTURE', 'VALUE', 'USAGE', 'ASCENDING', 'DESCENDING'].includes(peek().v)) it.index.push(next());
            }
            break;
          }
          case 'REDEFINES': it.redef = next(); break;
          case 'USAGE': eat('IS'); break;
          case 'COMP': case 'COMP-3': case 'COMP-5': case 'COMP-4': case 'COMPUTATIONAL': case 'COMPUTATIONAL-3': case 'BINARY': case 'PACKED-DECIMAL': case 'DISPLAY': break;
          case 'BLANK': eat('WHEN'); eat('ZERO', 'ZEROS', 'ZEROES'); it.bwz = true; break;
          case 'JUSTIFIED': case 'JUST': eat('RIGHT'); it.just = true; break;
          case 'SIGN': eat('IS'); eat('LEADING', 'TRAILING'); if (eat('SEPARATE')) fail('SIGN SEPARATE には対応していません。'); break;
          case 'GLOBAL': case 'EXTERNAL': break;
          default:
            fail(`データ定義の中に ${show(w)} は書けません。${suggest(w.v, ['PIC', 'VALUE', 'OCCURS', 'REDEFINES', 'INDEXED', 'USAGE'])}`, w);
        }
      }
      next();
      if (it.parent) it.parent.children.push(it); else { records.push(it); if (curFile) { it.file = curFile; curFile.record = curFile.record || it; if (curFile.record !== it) it.shareWith = curFile.record; } }
      if (!it.filler) (names.get(it.name) || names.set(it.name, []).get(it.name)).push(it);
      stack.push(it);
      lastItem = it;
      for (const n of it.index) {
        const ix = { level: 77, name: n.v, children: [], parent: null, line: n.line, value: null, occurs: 0, index: [], isIndex: true, pic: { cat: 'num', size: 9, int: 9, dec: 0, signed: true, text: 'S9(9)' } };
        records.push(ix); names.set(n.v, [ix]); it.indexItem = it.indexItem || ix;
      }
    }

    function literal(where) {
      let sign = '';
      if (peek().t === '-' || peek().t === '+') sign = next().t;
      const t = next();
      if (t.t === 'num') return { k: 'num', v: dparse(sign + t.v), text: (sign === '-' ? '-' : '') + t.v };
      if (t.t === 'str' && !sign) {
        let v = t.v;
        while (peek().t === '&') { next(); const u = next(); if (u.t !== 'str') fail('& の次には文字列を書きます。', u); v += u.v; }
        if (!v) fail('空の文字列は使えません。空白なら SPACE と書きます。', t);
        return { k: 'str', v };
      }
      if (t.t === 'word') {
        if (t.v === 'ALL') { const u = literal(where); return u.k === 'str' ? { k: 'fig', ch: u.v } : u; }
        if (t.v in FIGS) return { k: 'fig', ch: FIGS[t.v], zero: FIGS[t.v] === '0' };
      }
      return fail(`${where} には、数字か "文字列" を書きます。${show(t)} があります。`, t);
    }

    // ── 記憶域の割り付け
    function layoutAll() {
      for (const r of records) {
        if (r.shareWith) { layout(r, r.shareWith.offset, []); memSize = Math.max(memSize, r.offset + r.total); continue; }
        if (r.redef) {
          const tgt = records.find((x) => x.name === r.redef.v);
          if (!tgt) fail(`REDEFINES の対象 ${show(r.redef)} が見つかりません。`, r.redef);
          layout(r, tgt.offset, []);
          memSize = Math.max(memSize, r.offset + r.total);
          continue;
        }
        layout(r, memSize, []);
        memSize += r.total;
      }
      if (memSize > 5e6) throw new CobolError('データ領域が大きすぎます。', 1);
      for (const f of files.values()) {
        if (!f.record) throw new CobolError(`ファイル「${f.name}」の FD とレコード定義が FILE SECTION にありません。`, f.line);
        if (f.statusTok) { f.status = names.get(f.statusTok.v)?.[0]; if (!f.status) fail(`FILE STATUS の項目 ${show(f.statusTok)} が定義されていません。`, f.statusTok); }
      }
    }
    function layout(it, off, strides) {
      it.offset = off;
      const mine = it.occurs ? [...strides, { it }] : strides;
      it.strides = mine;
      if (it.children.length) {
        if (it.pic) throw new CobolError(`「${it.name}」は PIC と下位項目の両方を持っています。`, it.line);
        let o = off, end = off;
        for (const c of it.children) {
          if (c.redef) {
            const tgt = it.children.find((x) => x.name === c.redef.v);
            if (!tgt) fail(`REDEFINES の対象 ${show(c.redef)} が同じ集団の中に見つかりません。`, c.redef);
            layout(c, tgt.offset, mine);
          } else { layout(c, o, mine); o += c.total; }
          end = Math.max(end, c.offset + c.total);
        }
        it.size = end - off;
        it.cat = 'group';
      } else {
        if (!it.pic) throw new CobolError(`「${it.name}」に PIC がありません。`, it.line);
        it.size = it.pic.size;
        it.cat = it.pic.cat;
        if (it.value) checkValue(it);
      }
      it.total = it.size * (it.occurs || 1);
    }
    function checkValue(it) {
      const v = it.value;
      if (it.cat === 'num' && (v.k === 'str' || (v.k === 'fig' && !v.zero))) throw new CobolError(`数値項目「${it.name}」(PIC ${it.pic.text})の VALUE に文字は指定できません。数字を " で囲まずに書きます。`, it.valueLine);
      if (it.cat === 'alnum' && v.k === 'num') throw new CobolError(`英数字項目「${it.name}」(PIC ${it.pic.text})の VALUE は "${v.text}" のように引用符で囲みます。`, it.valueLine);
      if (it.cat === 'num' && v.k === 'num') {
        if (v.v.n < 0n && !it.pic.signed) throw new CobolError(`「${it.name}」には符号(S)がないので、負の値は入りません。PIC S9(n) とします。`, it.valueLine);
        const t = trimDec(v.v);
        if (babs(rescale(t, 0)) >= p10(it.pic.int) || t.s > it.pic.dec) throw new CobolError(`VALUE ${v.text} は「${it.name}」(PIC ${it.pic.text})の桁数に収まりません。`, it.valueLine);
      }
      if (it.cat === 'alnum' && v.k === 'str' && v.v.length > it.size) warnings.push({ line: it.valueLine, message: `VALUE の文字列(${v.v.length}文字)が PIC ${it.pic.text} より長いため、後ろが切り捨てられました。` });
    }

    // ── 一意名・作用対象
    function resolveName(map, tok, quals) {
      let list = map.get(tok.v) || [];
      if (quals.length) list = list.filter((x) => {
        let a = map === conds ? x.item : x.parent; let q = 0;
        while (a && q < quals.length) { if (a.name === quals[q].v) q++; a = a.parent; }
        return q === quals.length;
      });
      return list;
    }
    function parseRef(opts = {}) {
      const t = next();
      if (t.t !== 'word') fail(`データ名が必要ですが、${show(t)} があります。`, t);
      const quals = [];
      while ((isW('OF') || isW('IN')) && peek(1).t === 'word') { next(); quals.push(next()); }
      const cl = resolveName(conds, t, quals);
      if (opts.cond && cl.length) return finishRef(cl[0].item, t, cl[0]);
      const list = resolveName(names, t, quals);
      if (!list.length) {
        if (cl.length) fail(`「${t.raw}」は88レベルの条件名です。IF ${t.raw} のように条件として使うか、SET ${t.raw} TO TRUE とします。`, t);
        if (files.has(t.v)) fail(`「${t.raw}」はファイル名です。ここにはデータ名を書きます。`, t);
        if (RESERVED.has(t.v)) fail(`ここにはデータ名が必要ですが、予約語 ${show(t)} があります。`, t);
        fail(`「${t.raw}」は定義されていません。WORKING-STORAGE SECTION で定義しましたか?${suggest(t.v, [...names.keys(), ...VERBS])}`, t);
      }
      if (list.length > 1) fail(`「${t.raw}」という名前が複数あります。「${t.raw} OF 集団名」と書いて区別してください。`, t);
      return finishRef(list[0], t, null);
    }
    function finishRef(item, tok, cond) {
      const ref = { k: 'ref', item, cat: item.cat, line: tok.line, cond, name: tok.raw };
      let subs = null, rm = null;
      for (let g = 0; g < 2 && peek().t === '('; g++) {
        next();
        const list = [parseExpr()];
        if (eatT(':')) {
          rm = [list[0], peek().t === ')' ? null : parseExpr()];
        } else {
          while (peek().t !== ')') { if (peek().t === 'eof' || peek().t === '.') fail('かっこ「)」が閉じられていません。', tok); list.push(parseExpr()); }
          subs = list;
        }
        if (!eatT(')')) fail('かっこ「)」が閉じられていません。', tok);
        if (rm) break;
      }
      const st = item.strides;
      ref.whole = !subs && st.length;
      if (subs && !st.length) fail(`「${tok.raw}」は表(OCCURS)ではないので、添字 ( ) は付けられません。`, tok);
      if (subs && subs.length !== st.length) fail(`「${tok.raw}」には添字が ${st.length} 個必要です(${subs.length} 個あります)。`, tok);
      const base = item.offset, size = item.size;
      if (rm) {
        ref.cat = 'alnum'; ref.refmod = true;
      }
      if (!subs && !rm) { const loc = { off: base, len: size }; ref.loc = () => loc; return ref; }
      ref.loc = (rt) => {
        let off = base, len = size;
        if (subs) for (let i = 0; i < subs.length; i++) {
          const n = dint(rt.num(subs[i])), max = st[i].it.occurs;
          if (n < 1 || n > max) throw new CobolError(`添字が範囲外です。「${tok.raw}」の添字に ${n} が指定されましたが、使えるのは 1〜${max} です。`, tok.line);
          off += (n - 1) * st[i].it.size;
        }
        if (rm) {
          const s = dint(rt.num(rm[0])), l = rm[1] ? dint(rt.num(rm[1])) : len - s + 1;
          if (s < 1 || l < 1 || s + l - 1 > len) throw new CobolError(`部分参照 (${s}:${l}) が「${tok.raw}」の長さ ${len} を越えています。`, tok.line);
          off += s - 1; len = l;
        }
        return { off, len };
      };
      return ref;
    }
    function checkWhole(ref) {
      if (ref.k === 'ref' && ref.whole) throw new CobolError(`「${ref.name}」は表(OCCURS)なので、${ref.name}(1) のように添字が必要です。`, ref.line);
      return ref;
    }

    const startsOperand = () => {
      const t = peek();
      if (t.t === 'num' || t.t === 'str') return true;
      if ((t.t === '-' || t.t === '+') && peek(1).t === 'num') return true;
      if (t.t !== 'word') return false;
      return t.v in FIGS || t.v === 'FUNCTION' || t.v === 'ALL' || names.has(t.v) || conds.has(t.v) || !(RESERVED.has(t.v) || /^END-/.test(t.v) || CONNECT.has(t.v));
    };
    function parseOperand() {
      const t = peek();
      if (t.t === 'word' && t.v === 'FUNCTION') return parseFunction();
      if (t.t === 'word' && t.v === 'LENGTH' && isW('OF', 1)) { next(); next(); const r = checkWhole(parseRef()); return { k: 'fn', num: true, f: (rt) => D(r.loc(rt).len) }; }
      if (t.t === 'word' && !(t.v in FIGS) && t.v !== 'ALL') return checkWhole(parseRef());
      return literal('ここ');
    }
    const FN = {
      LENGTH: [1, 'n', (rt, [a]) => D(rt.str(a).length)],
      'UPPER-CASE': [1, 's', (rt, [a]) => rt.str(a).toUpperCase()],
      'LOWER-CASE': [1, 's', (rt, [a]) => rt.str(a).toLowerCase()],
      REVERSE: [1, 's', (rt, [a]) => [...rt.str(a)].reverse().join('')],
      TRIM: [1, 's', (rt, [a], mode) => { const s = rt.str(a); const r = mode === 'LEADING' ? s.replace(/^ +/, '') : mode === 'TRAILING' ? s.replace(/ +$/, '') : s.replace(/^ +| +$/g, ''); return r || ' '; }],
      'CURRENT-DATE': [0, 's', (rt) => { const d = rt.now(); return ymd(d) + hms(d) + '+0900'; }],
      NUMVAL: [1, 'n', (rt, [a]) => { const s = rt.str(a).replace(/\s/g, ''); return /^[+-]?\d*\.?\d*$/.test(s) ? dparse(s) : ZERO; }],
      MOD: [2, 'n', (rt, [a, b]) => { const x = rescale(rt.num(a), 0), y = rescale(rt.num(b), 0); if (!y) throw new DivZero(); return D(((x % y) + y) % y); }],
      REM: [2, 'n', (rt, [a, b]) => { const y = rescale(rt.num(b), 0); if (!y) throw new DivZero(); return D(rescale(rt.num(a), 0) % y); }],
      ABS: [1, 'n', (rt, [a]) => { const v = rt.num(a); return { n: babs(v.n), s: v.s }; }],
      INTEGER: [1, 'n', (rt, [a]) => { const v = rt.num(a), q = rescale(v, 0); return D(v.n < 0n && dcmp(D(q), v) !== 0 ? q - 1n : q); }],
      'INTEGER-PART': [1, 'n', (rt, [a]) => D(rescale(rt.num(a), 0))],
      SQRT: [1, 'n', (rt, [a]) => dfromFloat(Math.sqrt(Number(dtext(rt.num(a)))))],
      MAX: [-1, 'n', (rt, as) => as.map((a) => rt.num(a)).reduce((x, y) => (dcmp(x, y) >= 0 ? x : y))],
      MIN: [-1, 'n', (rt, as) => as.map((a) => rt.num(a)).reduce((x, y) => (dcmp(x, y) <= 0 ? x : y))],
      SUM: [-1, 'n', (rt, as) => as.map((a) => rt.num(a)).reduce(dadd)],
    };
    function parseFunction() {
      next();
      const t = next(), d = FN[t.v];
      if (!d) fail(`FUNCTION ${t.raw || t.v} には対応していません。${suggest(t.v, Object.keys(FN))}`, t);
      const args = []; let mode = null;
      if (d[0] !== 0) {
        if (!eatT('(')) fail(`FUNCTION ${t.v} の次に ( ) で引数を書きます。`);
        while (peek().t !== ')') {
          if (peek().t === 'eof' || peek().t === '.') fail('かっこ「)」が閉じられていません。', t);
          if (t.v === 'TRIM' && (mode = eat('LEADING', 'TRAILING'))) continue;
          const a = parseExpr();
          if (d[1] === 'n' && t.v !== 'LENGTH' && t.v !== 'NUMVAL') numeric(a, t);
          args.push(a);
        }
        next();
      }
      if (d[0] >= 0 && args.length !== d[0]) fail(`FUNCTION ${t.v} の引数は ${d[0]} 個です。`, t);
      if (d[0] < 0 && !args.length) fail(`FUNCTION ${t.v} には引数が必要です。`, t);
      const op = { k: 'fn', num: d[1] === 'n', f: (rt) => d[2](rt, args, mode) };
      if (peek().t === '(') { // 関数結果の部分参照
        next(); const s = parseExpr(); if (!eatT(':')) fail('FUNCTION の結果には (開始位置:長さ) の部分参照だけが使えます。'); const l = peek().t === ')' ? null : parseExpr();
        if (!eatT(')')) fail('かっこ「)」が閉じられていません。', t);
        return { k: 'fn', num: false, f: (rt) => { const v = op.num ? dtext(op.f(rt)) : op.f(rt); const a = dint(rt.num(s)) - 1; return v.slice(a, l ? a + dint(rt.num(l)) : undefined) || ' '; } };
      }
      return op;
    }

    const isNumeric = (o) => o.k === 'num' || o.k === 'expr' || (o.k === 'fig' && o.zero) || (o.k === 'fn' && o.num) || (o.k === 'ref' && o.cat === 'num');
    function numeric(o, tok) {
      if (!isNumeric(o)) {
        const w = o.k === 'ref' ? (o.cat === 'edit' ? `「${o.name}」は編集項目(表示用)なので計算に使えません。計算用の数値項目(PIC 9)を別に用意します。` : `「${o.name}」は数値項目(PIC 9)ではないので計算に使えません。`) : '文字は計算に使えません。数字が必要です。';
        throw new CobolError(w, o.line || (tok || toks[Math.max(0, p - 1)]).line);
      }
      return o;
    }

    // ── 算術式
    function parseExpr() { // 加減
      let a = parseTerm();
      while (peek().t === '+' || peek().t === '-') { const t = next(); const x = numeric(a, t), y = numeric(parseTerm(), t); const f = t.t === '+' ? dadd : dsub; a = { k: 'expr', f: (rt) => f(rt.num(x), rt.num(y)) }; }
      return a;
    }
    function parseTerm() {
      let a = parsePower();
      while (peek().t === '*' || peek().t === '/') { const t = next(); const x = numeric(a, t), y = numeric(parsePower(), t); const f = t.t === '*' ? dmul : ddiv; a = { k: 'expr', f: (rt) => f(rt.num(x), rt.num(y)) }; }
      return a;
    }
    function parsePower() {
      let a = parseUnary();
      while (peek().t === '**') { const t = next(); const x = numeric(a, t), y = numeric(parseUnary(), t); a = { k: 'expr', f: (rt) => dpow(rt.num(x), rt.num(y)) }; }
      return a;
    }
    function parseUnary() {
      if ((peek().t === '-' || peek().t === '+') && peek(1).t !== 'num') {
        const t = next(), x = numeric(parseUnary(), t);
        return t.t === '-' ? { k: 'expr', f: (rt) => dsub(ZERO, rt.num(x)) } : x;
      }
      if (eatT('(')) { const e = parseExpr(); if (!eatT(')')) fail('かっこ「)」が閉じられていません。'); return e.k === 'ref' || e.k === 'num' ? e : { ...e }; }
      return parseOperand();
    }

    // ── 条件
    function relop() {
      const s = p;
      eat('IS', 'ARE');
      const not = !!eat('NOT');
      const t = next();
      let op = null;
      if (['=', '<', '>', '<=', '>=', '<>'].includes(t.t)) op = t.t;
      else if (t.v === 'EQUAL' || t.v === 'EQUALS') { eat('TO'); op = '='; } else if (t.v === 'GREATER' || t.v === 'LESS') {
        eat('THAN'); op = t.v === 'GREATER' ? '>' : '<';
        if (isW('OR') && isW('EQUAL', 1)) { next(); next(); eat('TO'); op += '='; }
      }
      if (!op) { p = s; return null; }
      if (['>', '<'].includes(op) && peek().t === '=' ) { next(); op += '='; }
      return not ? { '=': '<>', '<>': '=', '<': '>=', '>': '<=', '<=': '>', '>=': '<' }[op] : op;
    }
    const CMP = { '=': (c) => c === 0, '<>': (c) => c !== 0, '<': (c) => c < 0, '>': (c) => c > 0, '<=': (c) => c <= 0, '>=': (c) => c >= 0 };
    function mkCmp(a, op, b) {
      const f = CMP[op];
      if (a.k !== 'ref' && b.k !== 'ref' && a.k !== 'fn' && b.k !== 'fn' && isNumeric(a) !== isNumeric(b)) fail('数値と文字は比較できません。');
      return (rt) => f(rt.compare(a, b));
    }
    function parseCond() { const st = {}; return condOr(st); }
    function condOr(st) {
      let a = condAnd(st);
      while (isW('OR')) { next(); const x = a, y = condAnd(st); a = (rt) => x(rt) || y(rt); }
      return a;
    }
    function condAnd(st) {
      let a = condNot(st);
      while (isW('AND')) { next(); const x = a, y = condNot(st); a = (rt) => x(rt) && y(rt); }
      return a;
    }
    function condNot(st) {
      if (isW('NOT')) {
        const s = p;
        if (st.subj) { const op = relop(); if (op) { const o = parseExpr(); st.op = op; return mkCmp(st.subj, op, o); } p = s; }
        next(); const x = condNot(st); return (rt) => !x(rt);
      }
      return condPrimary(st);
    }
    function condPrimary(st) {
      const t = peek();
      if (t.t === 'word' && conds.has(t.v)) {
        const r = parseRef({ cond: true });
        if (r.cond) return checkWhole(r) && condName(r);
      }
      if (t.t === '(') { // 条件のかっこか、算術式のかっこか
        const s = p; let first;
        try { next(); const c = condOr({}); if (!eatT(')')) fail('かっこ「)」が閉じられていません。'); return c; } catch (e) { if (!(e instanceof CobolError)) throw e; first = e; p = s; }
        try { return relation(st); } catch (e) { throw first; }
      }
      if (st.subj) { // 省略形: A = 1 OR 2 / A > 1 AND < 9
        const op = relop();
        if (op) { const o = parseExpr(); st.op = op; return mkCmp(st.subj, op, o); }
      }
      return relation(st);
    }
    const CLASSW = ['NUMERIC', 'ALPHABETIC', 'POSITIVE', 'NEGATIVE', 'ZERO', 'ZEROS', 'ZEROES'];
    function relation(st) {
      const t = peek();
      if (!startsOperand() && t.t !== '(' && t.t !== '-') fail(`条件が必要ですが、${show(t)} があります。`);
      const a = parseExpr();
      const s = p;
      eat('IS'); const not = !!eat('NOT');
      const c = peek().t === 'word' && CLASSW.includes(peek().v) ? next().v : null;
      if (c) {
        let f;
        if (c === 'NUMERIC') f = (rt) => rt.isNumericClass(a);
        else if (c === 'ALPHABETIC') f = (rt) => /^[A-Za-z ]*$/.test(rt.str(a));
        else { numeric(a, t); f = c === 'POSITIVE' ? (rt) => rt.num(a).n > 0n : c === 'NEGATIVE' ? (rt) => rt.num(a).n < 0n : (rt) => rt.num(a).n === 0n; }
        return not ? (rt) => !f(rt) : f;
      }
      p = s;
      const op = relop();
      if (!op) {
        if (st.subj) return mkCmp(st.subj, st.op, a);
        fail(`条件の書き方が正しくありません。= や > などの比較が必要ですが、${show(peek())} があります。`);
      }
      const b = parseExpr();
      st.subj = a; st.op = op;
      return mkCmp(a, op, b);
    }
    function condName(r) {
      const vals = r.cond.vals;
      return (rt) => vals.some(([a, b]) => (b ? rt.compare(r, a) >= 0 && rt.compare(r, b) <= 0 : rt.compare(r, a) === 0));
    }

    // ── PROCEDURE DIVISION
    let curProc = null;
    function addProc(name, isSection, line) {
      curProc = { name, isSection, stmts: [], line, idx: procs.length, section: isSection ? procs.length : (curProc ? curProc.section : -1) };
      procs.push(curProc);
      if (name) (procNames.get(name) || procNames.set(name, []).get(name)).push(curProc);
    }
    function parseProcedure() {
      addProc(null, false, peek().line);
      while (peek().t !== 'eof') {
        if (eatT('.')) continue;
        const t = peek();
        if (t.t === 'word' && t.v === 'END' && isW('PROGRAM', 1)) return;
        if (t.t === 'word' || t.t === 'num') {
          if (isW('SECTION', 1) && peek(2).t === '.') { p += 3; addProc(t.v, true, t.line); continue; }
          if (peek(1).t === '.' && !VERBS.has(t.v) && !/^(END-|ELSE$|WHEN$)/.test(t.v)) { p += 2; addProc(t.v, false, t.line); continue; }
        }
        const list = parseStmts();
        curProc.stmts.push(...list);
        if (peek().t !== '.') {
          const u = peek();
          if (u.t === 'eof') throw new CobolError('最後の文の終わりにピリオド(.)がありません。', prevLine());
          if (/^END-/.test(u.v) || u.v === 'ELSE' || u.v === 'WHEN') fail(`${show(u)} に対応する始まりがありません。途中に余分なピリオド(.)がないか確認してください。`);
          if (peek(1).t === '.') fail(`${show(u)} の前の文にピリオド(.)がないか、命令のつづりが違います。${suggest(u.v, VERBS)}`);
          fail(unknownVerb(u));
        }
        next();
      }
    }
    const unknownVerb = (u) => (u.t === 'word' ? `${show(u)} は命令として認識できません。${suggest(u.v, VERBS)}` : `命令が必要ですが、${show(u)} があります。`);
    /** 命令の並びを、命令でない語が来るまで読む */
    function parseStmts() {
      const list = [];
      while (peek().t === 'word' && VERBS.has(peek().v)) list.push(parseStmt());
      return list;
    }
    function body(what) {
      const s = parseStmts();
      if (!s.length) fail(`${what} の中に命令がありません。${peek().t === 'word' && !/^(END-|ELSE|WHEN)/.test(peek().v) ? unknownVerb(peek()) : '何もしないときは CONTINUE と書きます。'}`);
      return s;
    }
    function endScope(end, verb, tok) {
      if (eat(end)) return;
      const t = peek();
      if (t.t === '.') { if (verb === 'IF' || verb === 'EVALUATE' || verb === 'SEARCH') return; throw new CobolError(`${tok.line} 行目の ${verb} に対応する ${end} がありません。ピリオド(.)の位置も確認してください。`, tok.line); }
      if (t.t === 'eof') throw new CobolError(`${tok.line} 行目の ${verb} に対応する ${end} がありません。`, tok.line);
      if (t.t === 'word' && /^(END-|ELSE$|WHEN$)/.test(t.v)) fail(`${show(t)} がありますが、${tok.line} 行目の ${verb} がまだ ${end} で閉じられていません。`);
      fail(unknownVerb(t));
    }

    /** ON SIZE ERROR や AT END などの分岐を読む */
    function phrase(words) { // words: ['ON?','SIZE','ERROR']
      const s = p;
      for (const w of words) { if (w.endsWith('?')) eat(w.slice(0, -1)); else if (!eat(w)) { p = s; return null; } }
      return body(words.filter((w) => !w.endsWith('?')).join(' '));
    }
    function phrases(words, end) {
      let yes = null, no = null;
      for (;;) {
        if (isW('NOT')) { const s = p; next(); const x = phrase(words); if (!x) { p = s; break; } no = x; } else { const x = phrase(words); if (!x) break; yes = x; }
      }
      eat(end);
      return { yes, no };
    }
    const SIZE = ['ON?', 'SIZE', 'ERROR'];
    const branchStmt = (line, act, ph) => {
      if (!ph.yes && !ph.no) return { line, x: (rt) => { act(rt, false); } };
      return { line, g: function* (rt) { const b = act(rt, !!ph.yes) ? ph.yes : ph.no; return b ? yield* rt.exec(b) : null; } };
    };

    function target() { return checkWhole(parseRef()); }
    function numTarget() {
      const r = target();
      if (r.cat !== 'num' && r.cat !== 'edit') throw new CobolError(`計算結果を入れる「${r.name}」は、数値項目(PIC 9)か数字編集項目でなければいけません。`, r.line);
      r.rounded = !!eat('ROUNDED');
      return r;
    }
    function targets() { const l = [numTarget()]; while (startsOperand()) l.push(numTarget()); return l; }
    function operands(what) {
      const l = [];
      while (startsOperand()) l.push(parseOperand());
      if (!l.length) fail(`${what} の対象がありません。`);
      return l;
    }

    /** 計算系命令の共通処理: 計算して格納し、桁あふれ・ゼロ除算なら true を返す */
    const arith = (line, fn) => (rt, handled) => {
      let bad = false, vals;
      try { vals = fn(rt); } catch (e) {
        if (!(e instanceof DivZero)) throw e;
        if (!handled) rt.warn('0 で割り算をしました。結果は格納されません。ON SIZE ERROR で対処できます。', line);
        return true;
      }
      for (const [r, v] of vals) if (rt.store(r, v, r.rounded, handled)) {
        if (!handled) rt.warn(`計算結果 ${dtext(v).slice(0, 24)} が「${r.name}」(PIC ${r.item.pic.text})に収まらず、上の桁が失われました。`, line);
        bad = true;
      }
      return bad;
    };

    function parseProcRef() {
      const a = next();
      if (a.t !== 'word' && a.t !== 'num') fail(`段落名が必要ですが、${show(a)} があります。`, a);
      const r = { tok: a, sec: null, start: 0, end: 0 };
      if (eat('OF', 'IN')) r.sec = next();
      fixups.push(r);
      return r;
    }
    function resolveProcs() {
      for (const r of fixups) {
        let l = procNames.get(r.tok.v) || [];
        if (r.sec) l = l.filter((q) => q.section >= 0 && procs[q.section].name === r.sec.v);
        if (!l.length) throw new CobolError(`段落「${r.tok.raw || r.tok.v}」が見つかりません。${suggest(r.tok.v, procNames.keys())}`, r.tok.line);
        if (l.length > 1) throw new CobolError(`段落「${r.tok.raw || r.tok.v}」が複数あります。`, r.tok.line);
        const q = l[0];
        r.start = r.end = q.idx;
        if (q.isSection) while (r.end + 1 < procs.length && !procs[r.end + 1].isSection) r.end++;
      }
    }

    function parseLoop() {
      // 戻り値: ジェネレータ関数 (rt, body) => signal
      let after = false;
      const test = () => { const s = p; eat('WITH'); if (eat('TEST')) { const w = eat('BEFORE', 'AFTER'); if (!w) fail('WITH TEST の次は BEFORE か AFTER です。'); after = w === 'AFTER'; return true; } p = s; return false; };
      test();
      if (eat('UNTIL')) {
        const c = parseCond();
        return function* (rt, run) {
          if (after) { for (;;) { const s = yield* run(rt); if (s) return s; if (c(rt)) return null; } }
          while (!c(rt)) { const s = yield* run(rt); if (s) return s; if (rt.tick()) yield { t: 'tick' }; }
          return null;
        };
      }
      if (eat('VARYING')) {
        const lv = [];
        do {
          const v = numTarget();
          need('FROM'); const from = numeric(parseOperand());
          let by = { k: 'num', v: D(1) };
          if (eat('BY')) by = numeric(parseOperand());
          if (!eat('UNTIL')) fail('PERFORM VARYING には UNTIL 条件 が必要です。');
          lv.push({ v, from, by, c: parseCond() });
        } while (eat('AFTER'));
        const loop = function* (rt, run, d) {
          const { v, from, by, c } = lv[d];
          rt.store(v, rt.num(from));
          for (;;) {
            if (!after && c(rt)) return null;
            const s = d + 1 < lv.length ? yield* loop(rt, run, d + 1) : yield* run(rt);
            if (s) return s;
            if (after && c(rt)) return null;
            if (rt.store(v, dadd(rt.num(v), rt.num(by)))) rt.warn(`「${v.name}」(PIC ${v.item.pic.text})が桁あふれしました。繰り返しが終わらない原因になります。`, v.line);
            if (rt.tick()) yield { t: 'tick' };
          }
        };
        return (rt, run) => loop(rt, run, 0);
      }
      const s = p;
      if (startsOperand() && !VERBS.has(peek().v)) {
        const o = parseOperand();
        if (eat('TIMES')) {
          numeric(o);
          return function* (rt, run) { const n = dint(rt.num(o)); for (let i = 0; i < n; i++) { const r = yield* run(rt); if (r) return r; if (rt.tick()) yield { t: 'tick' }; } return null; };
        }
        p = s;
      }
      return null;
    }

    const S = {
      DISPLAY(t) {
        const ops = [];
        while (startsOperand()) ops.push(parseOperand());
        if (!ops.length) fail(`DISPLAY の次に、表示する "文字列" かデータ名を書きます。`, t);
        if (eat('UPON')) next();
        let nl = true;
        if (isW('WITH') || isW('NO')) { eat('WITH'); need('NO'); need('ADVANCING'); nl = false; }
        return { x: (rt) => { rt.out(ops.map((o) => rt.show(o)).join('') + (nl ? '\n' : '')); } };
      },
      ACCEPT() {
        const r = target();
        if (eat('FROM')) {
          const w = next();
          let f;
          if (w.v === 'DATE') f = eat('YYYYMMDD') ? (d) => ymd(d) : (d) => ymd(d).slice(2);
          else if (w.v === 'TIME') f = (d) => hms(d);
          else if (w.v === 'DAY-OF-WEEK') f = (d) => String(d.getDay() || 7);
          else fail(`ACCEPT FROM ${w.v} には対応していません。`, w);
          return { x: (rt) => { rt.move({ k: 'str', v: f(rt.now()) }, r); } };
        }
        return { g: function* (rt) {
          const v = yield { t: 'input', name: r.name, pic: r.item.pic?.text };
          rt.move({ k: 'str', v: v === '' ? ' ' : v, accepted: true }, r);
          return null;
        } };
      },
      MOVE(t) {
        const a = parseOperand();
        if (!eat('TO')) fail(`MOVE 元 TO 先 の形で書きます。TO が必要ですが、${show(peek())} があります。`);
        const l = [target()];
        while (startsOperand()) l.push(target());
        for (const r of l) checkMove(a, r, t);
        return { x: (rt) => { for (const r of l) rt.move(a, r); } };
      },
      ADD(t) {
        const src = operands('ADD').map((o) => numeric(o, t));
        const sum = (rt) => src.map((o) => rt.num(o)).reduce(dadd);
        if (eat('TO')) {
          const s = p;
          if (startsOperand()) {
            const o = numeric(parseOperand());
            if (eat('GIVING')) return giving((rt) => dadd(sum(rt), rt.num(o)), 'END-ADD', t);
          }
          p = s;
          const ts = targets();
          return branchStmt(t.line, arith(t.line, (rt) => { const v = sum(rt); return ts.map((r) => [r, dadd(curNum(rt, r), v)]); }), phrases(SIZE, 'END-ADD'));
        }
        if (!eat('GIVING')) fail('ADD 値 TO 項目 の形で書きます。TO がありません。');
        return giving(sum, 'END-ADD', t);
      },
      SUBTRACT(t) {
        const src = operands('SUBTRACT').map((o) => numeric(o, t));
        const sum = (rt) => src.map((o) => rt.num(o)).reduce(dadd);
        if (!eat('FROM')) fail('SUBTRACT 値 FROM 項目 の形で書きます。FROM がありません。');
        const s = p, o = numeric(parseOperand());
        if (eat('GIVING')) return giving((rt) => dsub(rt.num(o), sum(rt)), 'END-SUBTRACT', t);
        p = s;
        const ts = targets();
        return branchStmt(t.line, arith(t.line, (rt) => { const v = sum(rt); return ts.map((r) => [r, dsub(curNum(rt, r), v)]); }), phrases(SIZE, 'END-SUBTRACT'));
      },
      MULTIPLY(t) {
        const a = numeric(parseOperand(), t);
        if (!eat('BY')) fail('MULTIPLY 値 BY 項目 の形で書きます。BY がありません。');
        const s = p, o = numeric(parseOperand());
        if (eat('GIVING')) return giving((rt) => dmul(rt.num(a), rt.num(o)), 'END-MULTIPLY', t);
        p = s;
        const ts = targets();
        return branchStmt(t.line, arith(t.line, (rt) => { const v = rt.num(a); return ts.map((r) => [r, dmul(curNum(rt, r), v)]); }), phrases(SIZE, 'END-MULTIPLY'));
      },
      DIVIDE(t) {
        const a = numeric(parseOperand(), t);
        const w = eat('INTO', 'BY');
        if (!w) fail('DIVIDE の次には INTO か BY が必要です。例: DIVIDE A BY B GIVING C');
        const s = p, b = numeric(parseOperand());
        if (!eat('GIVING')) {
          if (w === 'BY') fail('DIVIDE A BY B には GIVING が必要です。');
          p = s;
          const ts = targets();
          return branchStmt(t.line, arith(t.line, (rt) => { const v = rt.num(a); return ts.map((r) => [r, ddiv(curNum(rt, r), v)]); }), phrases(SIZE, 'END-DIVIDE'));
        }
        const x = w === 'BY' ? a : b, y = w === 'BY' ? b : a;
        const ts = targets();
        const rem = eat('REMAINDER') ? numTarget() : null;
        const act = arith(t.line, (rt) => {
          const n = rt.num(x), d = rt.num(y), q = ddiv(n, d);
          const list = ts.map((r) => [r, q]);
          if (rem) { const s0 = ts[0].item.pic.dec; list.push([rem, dsub(n, dmul({ n: rescale(q, s0), s: s0 }, d))]); }
          return list;
        });
        return branchStmt(t.line, act, phrases(SIZE, 'END-DIVIDE'));
      },
      COMPUTE(t) {
        const ts = targets();
        if (!eatT('=') && !eat('EQUAL')) fail(`COMPUTE 項目 = 式 の形で書きます。= が必要ですが、${show(peek())} があります。`);
        const e = numeric(parseExpr(), t);
        return branchStmt(t.line, arith(t.line, (rt) => { const v = rt.num(e); return ts.map((r) => [r, v]); }), phrases(SIZE, 'END-COMPUTE'));
      },
      IF(t) {
        const c = parseCond();
        eat('THEN');
        const a = nextSentenceOr('IF');
        const b = eat('ELSE') ? nextSentenceOr('ELSE') : null;
        endScope('END-IF', 'IF', t);
        return { g: function* (rt) { const s = c(rt) ? a : b; return s ? yield* rt.exec(s) : null; } };
      },
      EVALUATE(t) {
        const subj = [];
        do {
          if (eat('TRUE')) subj.push({ bool: true }); else if (eat('FALSE')) subj.push({ bool: false }); else subj.push({ o: parseExpr() });
        } while (eat('ALSO'));
        const cases = []; let other = null;
        if (!isW('WHEN')) fail(`EVALUATE の次には WHEN が必要ですが、${show(peek())} があります。`);
        while (isW('WHEN')) {
          const alts = [];
          let isOther = false;
          while (eat('WHEN')) {
            if (eat('OTHER')) { isOther = true; continue; }
            const tests = [];
            do {
              const s = subj[tests.length];
              if (!s) fail('WHEN の ALSO の数が、EVALUATE の対象の数と合いません。');
              if (eat('ANY')) { tests.push(() => true); continue; }
              if ('bool' in s) {
                if (isW('TRUE') || isW('FALSE')) { const v = next().v === 'TRUE'; tests.push(() => v === s.bool); continue; }
                const c = parseCond(); tests.push((rt) => c(rt) === s.bool); continue;
              }
              const not = !!eat('NOT');
              if (['=', '<', '>', '<=', '>='].includes(peek().t)) fail('EVALUATE 項目 の WHEN には値だけを書きます。比較を書くときは EVALUATE TRUE にします。');
              const a = parseExpr(), b = eat('THRU', 'THROUGH') ? parseExpr() : null;
              if (['=', '<', '>', '<=', '>='].includes(peek().t)) fail('WHEN に条件式を書くときは EVALUATE TRUE にします。');
              const o = s.o;
              tests.push((rt) => (b ? rt.compare(o, a) >= 0 && rt.compare(o, b) <= 0 : rt.compare(o, a) === 0) !== not);
            } while (eat('ALSO'));
            if (tests.length !== subj.length) fail('WHEN の ALSO の数が、EVALUATE の対象の数と合いません。');
            alts.push(tests);
          }
          const b = body('WHEN');
          if (alts.length) cases.push({ alts, b });
          if (isOther) { other = b; break; }
        }
        endScope('END-EVALUATE', 'EVALUATE', t);
        return { g: function* (rt) {
          for (const c of cases) if (c.alts.some((ts) => ts.every((f) => f(rt)))) return yield* rt.exec(c.b);
          return other ? yield* rt.exec(other) : null;
        } };
      },
      PERFORM(t) {
        const n = peek();
        const inlineStart = () => ['UNTIL', 'VARYING', 'WITH', 'TEST'].some((w) => isW(w)) || VERBS.has(peek().v);
        const isTimes = () => { let k = 1; if (peek(k).t === '(') { let d = 0; do { if (peek(k).t === '(') d++; if (peek(k).t === ')') d--; k++; } while (d && peek(k).t !== 'eof'); } return isW('TIMES', k); };
        if (inlineStart() || isTimes()) {
          const loop = parseLoop();
          const b = body('PERFORM');
          endScope('END-PERFORM', 'PERFORM', t);
          const run = function* (rt) { const s = yield* rt.exec(b); return s && s.t === 'cycle' ? null : s; };
          return { g: function* (rt) {
            const s = loop ? yield* loop(rt, run) : yield* run(rt);
            return s && s.t === 'exitperform' ? null : s;
          } };
        }
        if (n.t === '.' || n.t === 'eof') fail('PERFORM の次に段落名を書きます。', t);
        const a = parseProcRef();
        const b = eat('THRU', 'THROUGH') ? parseProcRef() : a;
        const loop = parseLoop();
        if (isW('END-PERFORM')) fail('段落を呼ぶ PERFORM に END-PERFORM は付けません。');
        const run = (rt) => rt.performRange(a.start, b.end, t.line);
        return { g: (rt) => (loop ? loop(rt, run) : run(rt)) };
      },
      GO() {
        eat('TO');
        const r = parseProcRef();
        if (isW('DEPENDING') || (peek().t === 'word' && procNames.has(peek().v) && peek(1).t !== '.')) fail('GO TO ... DEPENDING ON には対応していません。');
        return { x: () => ({ t: 'goto', i: r.start }) };
      },
      EXIT() {
        if (eat('PERFORM')) { const c = !!eat('CYCLE'); return { x: () => ({ t: c ? 'cycle' : 'exitperform' }) }; }
        if (eat('PARAGRAPH')) return { x: () => ({ t: 'exitpara' }) };
        if (eat('SECTION')) return { x: () => ({ t: 'exitsec' }) };
        if (eat('PROGRAM')) return { x: () => ({ t: 'stop' }) };
        return { x: () => null };
      },
      STOP() { if (!eat('RUN')) fail('STOP RUN. と書きます。'); return { x: () => ({ t: 'stop' }) }; },
      GOBACK() { return { x: () => ({ t: 'stop' }) }; },
      CONTINUE() { return { x: () => null }; },
      NEXT(t) { fail('NEXT SENTENCE には対応していません。CONTINUE を使ってください。', t); },
      INITIALIZE() {
        const l = [target()];
        while (startsOperand()) l.push(target());
        return { x: (rt) => { for (const r of l) rt.initialize(r); } };
      },
      SET(t) {
        const c = peek();
        if (c.t === 'word' && conds.has(c.v)) {
          const l = [];
          while (!isW('TO')) { const r = parseRef({ cond: true }); if (!r.cond) fail(`「${r.name}」は条件名(88レベル)ではありません。`, c); l.push(checkWhole(r)); }
          next(); if (!eat('TRUE')) fail('SET 条件名 TO TRUE の形で書きます。');
          return { x: (rt) => { for (const r of l) rt.move(r.cond.vals[0][0], r); } };
        }
        const l = targets();
        if (eat('TO')) { const v = numeric(parseExpr(), t); return { x: (rt) => { for (const r of l) rt.store(r, rt.num(v)); } }; }
        const w = eat('UP', 'DOWN');
        if (!w) fail('SET は「TO 値」「UP BY 値」「DOWN BY 値」の形で書きます。');
        need('BY'); const v = numeric(parseExpr(), t);
        return { x: (rt) => { for (const r of l) rt.store(r, (w === 'UP' ? dadd : dsub)(rt.num(r), rt.num(v))); } };
      },
      STRING(t) {
        const src = [];
        while (!isW('INTO')) {
          const group = [];
          while (startsOperand()) group.push(parseOperand());
          if (!group.length) fail(`STRING の書き方が正しくありません。${show(peek())} があります。`);
          let d = null;
          if (eat('DELIMITED')) { eat('BY'); d = eat('SIZE') ? null : parseOperand(); } else if (!isW('INTO')) fail('STRING の項目には DELIMITED BY SIZE か DELIMITED BY "区切り" を付けます。');
          else fail('STRING の項目に DELIMITED BY がありません。', t);
          for (const o of group) src.push({ o, d });
        }
        next();
        const dst = target();
        let ptr = null;
        if (eat('WITH') || isW('POINTER')) { need('POINTER'); ptr = numTarget(); }
        const act = (rt) => {
          const loc = dst.loc(rt);
          let at = ptr ? dint(rt.num(ptr)) : 1, over = at < 1 || at > loc.len;
          for (const { o, d } of src) {
            if (over) break;
            let s = rt.str(o);
            if (d) { const k = s.indexOf(rt.str(d)); if (k >= 0) s = s.slice(0, k); }
            const room = loc.len - at + 1;
            if (s.length > room) { over = true; s = s.slice(0, room); }
            rt.poke(loc.off + at - 1, s); at += s.length;
          }
          if (ptr) rt.store(ptr, D(at));
          return over;
        };
        return branchStmt(t.line, act, phrases(['ON?', 'OVERFLOW'], 'END-STRING'));
      },
      UNSTRING(t) {
        const src = parseOperand(), dl = [];
        if (eat('DELIMITED')) { eat('BY'); do { const all = !!eat('ALL'); dl.push({ all, o: parseOperand() }); } while (eat('OR')); }
        need('INTO');
        const dst = [];
        while (startsOperand()) {
          const d = { r: target() };
          if (eat('DELIMITER')) { eat('IN'); d.dl = target(); }
          if (eat('COUNT')) { eat('IN'); d.cnt = numTarget(); }
          dst.push(d);
        }
        if (!dst.length) fail('UNSTRING の INTO の次に、受け取る項目を書きます。');
        let ptr = null, tally = null;
        if (isW('WITH') || isW('POINTER')) { eat('WITH'); need('POINTER'); ptr = numTarget(); }
        if (eat('TALLYING')) { eat('IN'); tally = numTarget(); }
        const act = (rt) => {
          const s = rt.str(src); let at = ptr ? dint(rt.num(ptr)) - 1 : 0, n = 0;
          if (at < 0 || at >= s.length) return true;
          for (const d of dst) {
            if (at >= s.length) break;
            let end = s.length, nx = s.length, used = '';
            if (dl.length) {
              const ds = dl.map((x) => ({ all: x.all, v: rt.str(x.o) }));
              scan: for (let i = at; i < s.length; i++) for (const x of ds) if (s.startsWith(x.v, i)) {
                end = i; nx = i + x.v.length; used = x.v;
                if (x.all) while (s.startsWith(x.v, nx)) nx += x.v.length;
                break scan;
              }
            } else end = nx = Math.min(s.length, at + d.r.loc(rt).len);
            const piece = s.slice(at, end);
            rt.move({ k: 'str', v: piece || ' ', accepted: true }, d.r);
            if (d.dl) rt.move({ k: 'str', v: used || ' ' }, d.dl);
            if (d.cnt) rt.store(d.cnt, D(piece.length));
            at = nx; n++;
          }
          if (ptr) rt.store(ptr, D(at + 1));
          if (tally) rt.store(tally, dadd(rt.num(tally), D(n)));
          return at < s.length;
        };
        return branchStmt(t.line, act, phrases(['ON?', 'OVERFLOW'], 'END-UNSTRING'));
      },
      INSPECT(t) {
        const r = target();
        const acts = [];
        const region = () => {
          let bf = null, af = null;
          for (;;) { if (eat('BEFORE')) { eat('INITIAL'); bf = parseOperand(); } else if (eat('AFTER')) { eat('INITIAL'); af = parseOperand(); } else break; }
          return (rt, s) => {
            let a = 0, b = s.length;
            if (af) { const v = rt.str(af), k = s.indexOf(v); a = k < 0 ? s.length : k + v.length; }
            if (bf) { const k = s.indexOf(rt.str(bf), a); if (k >= 0) b = k; }
            return [a, b];
          };
        };
        if (eat('TALLYING')) {
          do {
            const cnt = numTarget(); need('FOR');
            do {
              const w = eat('ALL', 'LEADING', 'CHARACTERS');
              if (!w) fail('INSPECT TALLYING の FOR の次は ALL、LEADING、CHARACTERS のどれかです。');
              const o = w === 'CHARACTERS' ? null : parseOperand(), rg = region();
              acts.push((rt, s) => {
                const [a, b] = rg(rt, s); let n = 0;
                if (!o) n = b - a; else { const v = rt.str(o); for (let i = a; i + v.length <= b;) { if (s.startsWith(v, i)) { n++; i += v.length; } else if (w === 'LEADING') break; else i++; } }
                rt.store(cnt, dadd(rt.num(cnt), D(n))); return s;
              });
            } while (isW('ALL') || isW('LEADING') || isW('CHARACTERS'));
          } while (startsOperand() && !isW('REPLACING'));
        }
        if (eat('REPLACING')) {
          do {
            const w = eat('ALL', 'LEADING', 'FIRST', 'CHARACTERS');
            if (!w) fail('INSPECT REPLACING の次は ALL、LEADING、FIRST、CHARACTERS のどれかです。');
            const o = w === 'CHARACTERS' ? null : parseOperand(); need('BY');
            const by = parseOperand(), rg = region();
            if (o && o.k === 'str' && by.k === 'str' && o.v.length !== by.v.length) fail('INSPECT REPLACING では、置き換え前と後の文字数を同じにします。', t);
            acts.push((rt, s) => {
              const [a, b] = rg(rt, s), c = [...s.split('')];
              const v = o ? rt.str(o) : null; let y = rt.str(by);
              if (!o) { for (let i = a; i < b; i++) c[i] = y[0]; return c.join(''); }
              if (by.k === 'fig') y = y[0].repeat(v.length);
              if (y.length !== v.length) throw new CobolError('INSPECT REPLACING では、置き換え前と後の文字数を同じにします。', t.line);
              for (let i = a; i + v.length <= b;) {
                if (s.startsWith(v, i)) { for (let k = 0; k < v.length; k++) c[i + k] = y[k]; i += v.length; if (w === 'FIRST') break; } else if (w === 'LEADING') break; else i++;
              }
              return c.join('');
            });
          } while (['ALL', 'LEADING', 'FIRST', 'CHARACTERS'].some((w) => isW(w)));
        }
        if (eat('CONVERTING')) {
          const a = parseOperand(); need('TO'); const b = parseOperand(), rg = region();
          acts.push((rt, s) => { const x = rt.str(a), y = b.k === 'fig' ? rt.str(b)[0].repeat(x.length) : rt.str(b); const [i0, i1] = rg(rt, s); return s.split('').map((c, i) => { const k = i >= i0 && i < i1 ? x.indexOf(c) : -1; return k >= 0 ? y[k] ?? c : c; }).join(''); });
        }
        if (!acts.length) fail('INSPECT の次には TALLYING、REPLACING、CONVERTING のどれかが必要です。', t);
        return { x: (rt) => { const loc = r.loc(rt); let s = rt.peek(loc); const s0 = s; for (const f of acts) s = f(rt, s); if (s !== s0) rt.poke(loc.off, s); } };
      },
      SEARCH(t) {
        const all = !!eat('ALL');
        const r = parseRef();
        const tbl = r.item;
        if (!tbl.occurs) fail(`SEARCH の対象「${r.name}」は OCCURS のある項目でなければいけません。`, t);
        if (!tbl.indexItem) fail(`SEARCH を使う表「${r.name}」には INDEXED BY 指標名 が必要です。`, t);
        const ixLoc = { off: tbl.indexItem.offset, len: tbl.indexItem.size };
        const ix = { k: 'ref', item: tbl.indexItem, cat: 'num', name: tbl.indexItem.name, line: t.line, loc: () => ixLoc };
        const vary = eat('VARYING') ? numTarget() : null;
        const s = p; eat('AT');
        const atEnd = eat('END') ? body('AT END') : ((p = s), null);
        const whens = [];
        while (eat('WHEN')) whens.push({ c: parseCond(), b: body('WHEN') });
        if (!whens.length) fail('SEARCH には WHEN 条件 が必要です。', t);
        endScope('END-SEARCH', 'SEARCH', t);
        return { g: function* (rt) {
          if (all) rt.store(ix, D(1));
          for (;;) {
            const i = dint(rt.num(ix));
            if (i < 1 || i > tbl.occurs) return atEnd ? yield* rt.exec(atEnd) : null;
            for (const w of whens) if (w.c(rt)) return yield* rt.exec(w.b);
            rt.store(ix, D(i + 1));
            if (vary && vary.item !== ix.item) rt.store(vary, dadd(rt.num(vary), D(1)));
          }
        } };
      },
      OPEN(t) {
        const list = [];
        let mode;
        while ((mode = eat('INPUT', 'OUTPUT', 'EXTEND', 'I-O'))) {
          if (mode === 'I-O') fail('OPEN I-O には対応していません。', t);
          do list.push([mode, fileRef()]); while (peek().t === 'word' && files.has(peek().v));
        }
        if (!list.length) fail('OPEN の次は INPUT(読む)、OUTPUT(書く)、EXTEND(追記)のどれかです。', t);
        return { x: (rt) => { for (const [m, f] of list) rt.open(f, m, t.line); } };
      },
      CLOSE(t) {
        const l = [fileRef()];
        while (peek().t === 'word' && files.has(peek().v)) l.push(fileRef());
        return { x: (rt) => { for (const f of l) rt.close(f, t.line); } };
      },
      READ(t) {
        const f = fileRef();
        eat('NEXT'); eat('RECORD');
        const into = eat('INTO') ? target() : null;
        const ph = phrases(['AT?', 'END'], 'END-READ');
        const recLoc = { off: 0, len: 0 };
        return branchStmt(t.line, (rt) => {
          const end = rt.read(f, t.line, !!ph.yes);
          if (!end && into) { recLoc.off = f.record.offset; recLoc.len = f.record.size; rt.move({ k: 'ref', item: f.record, cat: f.record.cat, loc: () => recLoc, line: t.line }, into); }
          return end;
        }, ph);
      },
      WRITE(t) {
        if (peek().t === 'word' && files.has(peek().v)) fail(`WRITE の次には、ファイル名ではなくレコード名(FD の下の 01 の名前)を書きます。READ はファイル名、WRITE はレコード名です。`, t);
        const r = target();
        if (!r.item.file) fail(`「${r.name}」は FD の下に定義したレコードではありません。`, t);
        const from = eat('FROM') ? parseOperand() : null;
        if (isW('AFTER') || isW('BEFORE')) fail('WRITE ... ADVANCING(改行・改ページの指定)には対応していません。');
        eat('END-WRITE');
        return { x: (rt) => { if (from) rt.move(from, r); rt.write(r.item.file, r.loc(rt), t.line); } };
      },
    };
    function giving(f, end, t) {
      const ts = targets();
      return branchStmt(t.line, arith(t.line, (rt) => { const v = f(rt); return ts.map((r) => [r, v]); }), phrases(SIZE, end));
    }
    function curNum(rt, r) { // ADD ... TO などの足し込み先は計算できる項目に限る
      if (r.cat === 'edit') throw new CobolError(`「${r.name}」は編集項目(表示用)なので、足し込みなどの計算はできません。`, r.line);
      return rt.num(r);
    }
    function nextSentenceOr(w) { if (isW('NEXT') && isW('SENTENCE', 1)) fail('NEXT SENTENCE には対応していません。CONTINUE を使ってください。'); return body(w); }
    function fileRef() {
      const n = next(), f = files.get(n.v);
      if (!f) fail(`${show(n)} はファイル名として定義されていません。${suggest(n.v, files.keys())}`, n);
      return f;
    }
    function checkMove(a, r, t) {
      if (r.cat === 'num' || r.cat === 'edit') {
        if (a.k === 'fig' && !a.zero) throw new CobolError(`数値項目「${r.name}」に空白などの文字は入れられません。0 にするなら MOVE ZERO とします。`, t.line);
        if (a.k === 'str' && !/^\s*[+-]?\d*\.?\d*\s*$/.test(a.v)) throw new CobolError(`数値項目「${r.name}」に文字列 "${a.v}" は入れられません。`, t.line);
      }
    }

    function parseStmt() {
      const t = next();
      const f = S[t.v];
      if (!f) fail(`${t.v} 文には、このサイトの実行環境は対応していません。`, t);
      const st = f(t);
      st.line = t.line;
      return st;
    }

    parseProgram();
    resolveProcs();
    return { procs, records, files, memSize, warnings, lines: src.split('\n').length };
  }

  const pad2 = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
  const hms = (d) => pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds()) + pad2(Math.floor(d.getMilliseconds() / 10));

  // ───────────────────────── 実行
  function createRuntime(prog, opts) {
    const mem = new Array(prog.memSize).fill(' ');
    const vfs = opts.files || {};           // ファイル名 → 内容
    const handles = new Map();
    const warned = new Set();
    let depth = 0;

    const rt = {
      prog, mem, vfs, steps: 0, stepping: false, maxSteps: opts.maxSteps || 0, line: 0,
      out: opts.out,
      now: opts.now || (() => new Date()),
      warn(message, line) { const k = line + message; if (!warned.has(k) && warned.size < 20) { warned.add(k); opts.warn && opts.warn({ message, line }); } },
      tick() { return ++rt.steps % 5000 === 0; },
      peek: (loc) => { let s = ''; for (let i = loc.off, e = loc.off + loc.len; i < e; i++) s += mem[i]; return s; },
      poke: (off, s) => { for (let i = 0; i < s.length; i++) mem[off + i] = s[i]; },

      // 値の取り出し
      num(o) {
        switch (o.k) {
          case 'num': return o.v;
          case 'expr': case 'fn': { const v = o.f(rt); return typeof v === 'string' ? ZERO : v; }
          case 'fig': return ZERO;
          case 'ref': return rt.readNum(o.item.pic, rt.peek(o.loc(rt)));
        }
        return ZERO;
      },
      readNum(pic, s) {
        let neg = false, d = '';
        for (let i = 0; i < s.length; i++) {
          let c = s.charCodeAt(i);
          if (c >= 0x70 && c <= 0x79) { neg = true; c -= 0x40; }
          d += c >= 48 && c <= 57 ? String.fromCharCode(c) : '0';
        }
        const n = BigInt(d);
        return { n: neg && pic.signed ? -n : n, s: pic.dec };
      },
      str(o) {
        switch (o.k) {
          case 'str': return o.v;
          case 'num': return o.text;
          case 'fig': return o.ch;
          case 'expr': return dtext(o.f(rt));
          case 'fn': { const v = o.f(rt); return typeof v === 'string' ? v : dtext(v); }
        }
        const s = rt.peek(o.loc(rt));
        return o.cat === 'num' ? s.replace(/[p-y]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x40)) : s;
      },
      show(o) {
        if (o.k === 'ref' && o.cat === 'num') return rt.showNum(o.item.pic, rt.peek(o.loc(rt)));
        return rt.str(o);
      },
      showNum(pic, s) {
        const neg = /[p-y]$/.test(s);
        s = s.replace(/[p-y]$/, (c) => String.fromCharCode(c.charCodeAt(0) - 0x40));
        if (pic.dec) s = s.slice(0, pic.int) + '.' + s.slice(pic.int);
        return (pic.signed ? (neg ? '-' : '+') : '') + s;
      },
      isNumericClass(o) {
        if (o.k === 'ref' && o.cat === 'num') return (o.item.pic.signed ? /^\d*[\dp-y]$/ : /^\d+$/).test(rt.peek(o.loc(rt)));
        return /^\d+$/.test(rt.str(o));
      },
      compare(a, b) {
        const isN = (o) => o.k === 'num' || o.k === 'expr' || (o.k === 'fn' && o.num) || (o.k === 'ref' && o.cat === 'num');
        const an = isN(a), bn = isN(b);
        if ((an && (bn || b.zero)) || (bn && a.zero)) return dcmp(rt.num(a), rt.num(b));
        let x = rt.str(a), y = rt.str(b);
        if (a.k === 'fig') x = x.repeat(Math.ceil(y.length / x.length) || 1).slice(0, Math.max(y.length, 1));
        if (b.k === 'fig') y = y.repeat(Math.ceil(x.length / y.length) || 1).slice(0, Math.max(x.length, 1));
        const n = Math.max(x.length, y.length);
        x = x.padEnd(n); y = y.padEnd(n);
        return x < y ? -1 : x > y ? 1 : 0;
      },

      // 値の格納
      /** 数値を格納する。桁あふれなら true。keep が true ならあふれたとき元の値を残す */
      store(r, v, rounded, keep) {
        const pic = r.item.pic, loc = r.loc(rt);
        let n = rescale(v, pic.dec, rounded);
        const lim = p10(pic.int + pic.dec);
        const over = babs(n) >= lim;
        if (over) { if (keep) return true; n %= lim; }
        rt.putNum(r.item, loc.off, { n, s: pic.dec });
        return over;
      },
      putNum(item, off, v) {
        const pic = item.pic;
        if (pic.cat === 'edit') {
          rt.poke(off, item.bwz && v.n === 0n ? ' '.repeat(pic.size) : formatEdited(pic, v));
          return;
        }
        let s = babs(v.n).toString().padStart(pic.size, '0');
        if (v.n < 0n && pic.signed) s = s.slice(0, -1) + String.fromCharCode(s.charCodeAt(s.length - 1) + 0x40);
        rt.poke(off, s);
      },
      putStr(loc, s, just) {
        if (s.length > loc.len) s = just ? s.slice(-loc.len) : s.slice(0, loc.len);
        rt.poke(loc.off, just ? s.padStart(loc.len) : s.padEnd(loc.len));
      },
      move(a, r) {
        const loc = r.loc(rt);
        if (a.k === 'fig' && !((r.cat === 'num' || r.cat === 'edit') && a.zero)) {
          rt.poke(loc.off, a.ch.repeat(Math.ceil(loc.len / a.ch.length)).slice(0, loc.len));
          return;
        }
        if ((r.cat === 'num' || r.cat === 'edit') && !(a.k === 'ref' && a.cat === 'group')) {
          rt.store(r, rt.toNumber(a, r));
          return;
        }
        let s = a.k === 'ref' && a.cat === 'group' ? rt.peek(a.loc(rt)) : rt.str(a);
        if (a.k === 'num') s = s.replace(/[-.]/g, '');
        if (r.cat === 'aedit') { let i = 0; s = r.item.pic.syms.map((c) => (c === 'B' ? ' ' : c === '0' || c === '/' ? c : s[i++] ?? ' ')).join(''); }
        rt.putStr(loc, s, r.item.just && !r.refmod);
      },
      toNumber(a, r) {
        if (a.k === 'num' || a.k === 'expr' || a.k === 'fig' || (a.k === 'fn' && a.num) || (a.k === 'ref' && a.cat === 'num')) return rt.num(a);
        const raw = rt.str(a), s = raw.trim();
        if (a.k === 'ref' && a.cat === 'edit') {
          const m = s.replace(/[^\d.]/g, '');
          const v = dparse(m || '0');
          return /-|CR|DB/.test(s) ? { n: -v.n, s: v.s } : v;
        }
        if (/^[+-]?\d*\.?\d*$/.test(s)) return s ? dparse(s) : ZERO;
        rt.warn(`数字ではない「${s.slice(0, 20)}」が数値項目「${r.name}」に入れられたので、0 として扱いました。`, r.line);
        return ZERO;
      },
      /** VALUE(なければ既定値)で初期化する */
      init(it, base) {
        for (let i = 0; i < (it.occurs || 1); i++) {
          const off = base + i * it.size;
          if (it.children.length) {
            for (const c of it.children) if (!c.redef) rt.init(c, off + c.offset - it.offset);
            if (it.value) rt.setValue(it, off);
          } else if (it.value) rt.setValue(it, off);
          else rt.setDefault(it, off);
        }
      },
      setDefault(it, off) {
        if (it.cat === 'num' || it.cat === 'edit') rt.putNum(it, off, { n: 0n, s: it.pic.dec }); else rt.poke(off, ' '.repeat(it.size));
      },
      setValue(it, off) {
        const loc = { off, len: it.size };
        const r = { k: 'ref', item: it, cat: it.cat, loc: () => loc, name: it.name, line: it.valueLine };
        if ((it.cat === 'edit' || it.cat === 'aedit') && it.value.k === 'str') rt.putStr(loc, it.value.v); else rt.move(it.value, r);
      },
      initialize(r) {
        const loc = r.loc(rt);
        if (r.refmod) { rt.putStr(loc, ' '); return; }
        const walk = (it, off, top) => {
          for (let i = 0; i < (top ? 1 : it.occurs || 1); i++) {
            const o = off + i * it.size;
            if (it.children.length) { for (const c of it.children) if (!c.redef && !(c.filler && !c.children.length)) walk(c, o + c.offset - it.offset); } else rt.setDefault(it, o);
          }
        };
        walk(r.item, loc.off, true);
      },

      // ファイル(ブラウザ内の仮想ファイル)
      status(f, code, line, msg) {
        if (f.status) { rt.putStr({ off: f.status.offset, len: f.status.size }, code); return; }
        if (code !== '00' && code !== '10') throw new CobolError(msg, line);
      },
      open(f, mode, line) {
        if (handles.has(f)) return rt.status(f, '41', line, `ファイル「${f.name}」はすでに開いています。`);
        if (mode === 'INPUT') {
          if (!(f.assign in vfs)) return rt.status(f, '35', line, `ファイル「${f.assign}」が見つかりません。`);
          const t = vfs[f.assign].replace(/\r\n?/g, '\n').replace(/\n$/, '');
          handles.set(f, { mode, lines: t === '' ? [] : t.split('\n'), i: 0 });
        } else {
          if (mode === 'OUTPUT' || !(f.assign in vfs)) vfs[f.assign] = '';
          else if (vfs[f.assign] && !vfs[f.assign].endsWith('\n')) vfs[f.assign] += '\n';
          handles.set(f, { mode });
        }
        opts.onFile && opts.onFile(f.assign);
        return rt.status(f, '00');
      },
      close(f, line) {
        if (!handles.delete(f)) return rt.status(f, '42', line, `開いていないファイル「${f.name}」を CLOSE しようとしました。`);
        return rt.status(f, '00');
      },
      read(f, line, handled) {
        const h = handles.get(f);
        if (!h || h.mode !== 'INPUT') { rt.status(f, '47', line, `ファイル「${f.name}」は INPUT で開かれていないので、READ できません。`); return true; }
        if (h.i >= h.lines.length) {
          if (h.eof && !f.status) throw new CobolError(`ファイル「${f.name}」の終わりを過ぎて READ しています。AT END でループを終える処理を確認してください。`, line);
          h.eof = true;
          rt.status(f, '10');
          if (!handled && !f.status) throw new CobolError(`ファイル「${f.name}」の終わりに達しましたが、AT END の処理がありません。`, line);
          return true;
        }
        rt.putStr({ off: f.record.offset, len: f.record.size }, h.lines[h.i++]);
        rt.status(f, '00');
        return false;
      },
      write(f, loc, line) {
        const h = handles.get(f);
        if (!h || h.mode === 'INPUT') return rt.status(f, '48', line, `ファイル「${f.name}」は OUTPUT で開かれていないので、WRITE できません。`);
        vfs[f.assign] += rt.peek(loc).replace(/ +$/, '') + '\n';
        opts.onFile && opts.onFile(f.assign);
        return rt.status(f, '00');
      },

      // 制御
      *exec(list) {
        for (const s of list) {
          rt.line = s.line;
          if (++rt.steps % 5000 === 0) yield { t: 'tick' };
          if (rt.maxSteps && rt.steps > rt.maxSteps) throw new CobolError('処理が終わりません。無限ループになっていないか、終了条件を確認してください。', s.line);
          if (rt.stepping) yield { t: 'step', line: s.line };
          const r = s.g ? yield* s.g(rt) : s.x(rt);
          if (r) return r;
        }
        return null;
      },
      *performRange(a, b, line) {
        if (++depth > 300) throw new CobolError('PERFORM の呼び出しが深くなりすぎました。段落が自分自身を PERFORM していませんか?', line);
        let i = a;
        for (;;) {
          const r = yield* rt.exec(prog.procs[i].stmts);
          if (rt.tick()) yield { t: 'tick' };
          if (rt.maxSteps && rt.steps > rt.maxSteps) throw new CobolError('処理が終わりません。無限ループになっていないか、終了条件を確認してください。', line);
          if (r) {
            if (r.t === 'goto') { i = r.i; continue; }
            if (r.t === 'exitsec') { const sec = prog.procs[i].section; while (i < b && prog.procs[i + 1].section === sec && !prog.procs[i + 1].isSection) i++; } else if (r.t !== 'exitpara') { depth--; return r; }
          }
          if (i === b || i + 1 >= prog.procs.length) break;
          i++;
        }
        depth--;
        return null;
      },
      *run() {
        for (const r of prog.records) if (!r.redef && !r.shareWith) rt.init(r, r.offset);
        try {
          yield* rt.performRange(0, prog.procs.length - 1, 1);
        } catch (e) {
          if (e instanceof CobolError) { if (!e.line) e.line = rt.line; throw e; }
          if (e instanceof DivZero) throw new CobolError('0 で割り算をしました。', rt.line);
          if (e instanceof RangeError) throw new CobolError('計算や呼び出しが大きくなりすぎました。', rt.line);
          throw e;
        }
      },

      /** 変数ウォッチ用: 01/77 レベルから順に [{depth,name,pic,value}] を返す */
      snapshot(limit = 300) {
        const rows = [];
        const add = (it, off, d, sub) => {
          for (let i = 0; i < (it.occurs || 1); i++) {
            if (rows.length >= limit) return;
            const o = off + i * it.size;
            const s2 = it.occurs ? [...sub, i + 1] : sub;
            const raw = rt.peek({ off: o, len: it.size });
            const label = it.name + (s2.length ? `(${s2.join(',')})` : '');
            if (!it.filler || it.children.length) rows.push({ depth: d, name: label, pic: it.pic ? it.pic.text : '', value: it.cat === 'num' ? rt.showNum(it.pic, raw) : raw, num: it.cat === 'num' });
            for (const c of it.children) add(c, o + c.offset - it.offset, d + 1, s2);
          }
        };
        for (const r of prog.records) add(r, r.offset, 0, []);
        return rows;
      },
    };
    return rt;
  }

  /** 入力をあらかじめ渡して最後まで実行する(採点・テスト用) */
  function runAll(src, { input = [], files = {}, maxSteps = 2e6, now } = {}) {
    let out = '';
    const warnings = [];
    const vfs = { ...files };
    const q = [...input];
    try {
      const prog = compile(src);
      warnings.push(...prog.warnings);
      const rt = createRuntime(prog, { out: (s) => { out += s; if (out.length > 2e5) throw new CobolError('出力が多すぎます。無限ループになっていないか確認してください。'); }, warn: (w) => warnings.push(w), files: vfs, maxSteps, now });
      const it = rt.run();
      let r = it.next();
      while (!r.done) {
        if (r.value.t === 'input') {
          if (!q.length) throw new CobolError('入力(ACCEPT)の回数が、想定より多くなっています。', rt.line);
          r = it.next(q.shift());
        } else r = it.next();
      }
      return { ok: true, out, warnings, files: vfs };
    } catch (e) {
      if (!(e instanceof CobolError)) throw e;
      return { ok: false, out, warnings, files: vfs, error: { message: e.message, line: e.line } };
    }
  }

  const KEYWORDS = new Set([...RESERVED, ...('IDENTIFICATION ENVIRONMENT CONFIGURATION INPUT-OUTPUT FILE-CONTROL PROGRAM-ID AUTHOR WORKING-STORAGE ' +
    'SELECT ASSIGN ORGANIZATION SEQUENTIAL FD EXTEND ADVANCING NO ON OF IN UP DOWN BLANK PROGRAM PARAGRAPH CYCLE OVERFLOW CONVERTING ' +
    'CHARACTERS FOR INITIAL UPON YYYYMMDD DAY-OF-WEEK DELIMITER POSITIVE NEGATIVE').split(' ')]);

  root.Cobol = { compile, createRuntime, runAll, CobolError, KEYWORDS, splitLines };
})(typeof window !== 'undefined' ? window : globalThis);
