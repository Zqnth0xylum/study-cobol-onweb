/*
 * 教材データ。レッスンを増やすときは LESSONS に要素を足すだけでよい。
 *
 *   body      … 説明(HTML)
 *   samples   … [{ title, code, files? }] 「見本」タブ
 *   exercises … [{ title, task(HTML), hint(HTML), starter, solution, must?, tests }]
 *     tests   … [{ input?: [], files?: {}, expect: '画面出力', expectFiles?: {} }]
 *     must    … [{ re, msg }] コードに含まれているべき書き方
 *
 * C`...` は各行を固定形式(8桁目始まり)に字下げする。先頭が * の行は7桁目の注記になる。
 */
(function (root) {
  'use strict';

  const C = (s, ...v) => String.raw(s, ...v).replace(/^\n|\n\s*$/g, '').split('\n')
    .map((l) => (!l.trim() ? '' : l[0] === '*' ? '      ' + l : '       ' + l)).join('\n') + '\n';

  const LESSONS = [
    // ───────────────────────────────── 1
    {
      id: 'hello', part: '基礎', title: 'はじめてのCOBOL',
      summary: '4つの部の役割を知り、画面に文字を出す',
      body: `
<p>COBOLは1959年に生まれた事務処理のための言語です。銀行の勘定系や保険、年金など、大量のデータを正確に処理する仕事で今も動いています。英文のように読める書き方が特徴です。</p>
<p>COBOLのプログラムは、4つの<b>部</b>(DIVISION)を決まった順番に並べて作ります。</p>
<table><thead><tr><th>部</th><th>書くこと</th></tr></thead><tbody>
<tr><td><code>IDENTIFICATION DIVISION</code></td><td>プログラムの名前</td></tr>
<tr><td><code>ENVIRONMENT DIVISION</code></td><td>使うファイルなどの環境(なければ省略可)</td></tr>
<tr><td><code>DATA DIVISION</code></td><td>使うデータの定義(なければ省略可)</td></tr>
<tr><td><code>PROCEDURE DIVISION</code></td><td>実際の処理</td></tr></tbody></table>
<p>画面に表示する命令は <code>DISPLAY</code>、プログラムを終える命令は <code>STOP RUN</code> です。文の終わりには<b>ピリオド</b>を付けます。</p>
<p>「見本」を実行してみましょう。表示する文字を好きな言葉に変えて、もう一度実行してみてください。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. HELLO.
PROCEDURE DIVISION.
    DISPLAY "HELLO, COBOL!".
    DISPLAY "こんにちは、COBOL".
    STOP RUN.
` }],
      exercises: [{
        title: '2行表示する',
        task: `<p>次の2行を表示するプログラムを完成させてください。</p><pre>COBOL START
1959</pre>`,
        hint: '<code>DISPLAY "文字列".</code> を2回書きます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0101.
PROCEDURE DIVISION.
*    ここに命令を書く

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0101.
PROCEDURE DIVISION.
    DISPLAY "COBOL START".
    DISPLAY "1959".
    STOP RUN.
`,
        tests: [{ expect: 'COBOL START\n1959' }],
      }],
    },
    // ───────────────────────────────── 2
    {
      id: 'format', part: '基礎', title: '書く位置のルール',
      summary: '桁の決まり、注記、ピリオドの付け方',
      body: `
<p>COBOLはパンチカードの時代に生まれたので、<b>何桁目に何を書くか</b>が決まっています。この書き方を固定形式といいます。エディタの上の目盛りが桁の位置です。</p>
<table><thead><tr><th>桁</th><th>名前</th><th>書くこと</th></tr></thead><tbody>
<tr><td>1〜6</td><td>一連番号領域</td><td>行番号。空白でよい</td></tr>
<tr><td>7</td><td>標識領域</td><td><code>*</code> を書くとその行は注記(コメント)</td></tr>
<tr><td>8〜11</td><td>A領域</td><td>DIVISION、SECTION、段落名、01レベル</td></tr>
<tr><td>12〜72</td><td>B領域</td><td>命令</td></tr>
<tr><td>73〜80</td><td>プログラム識別領域</td><td>無視される</td></tr></tbody></table>
<p>エディタでは <kbd>Tab</kbd> で8桁目・12桁目へ進めます。</p>
<p>大文字と小文字は区別しません。<code>"</code> の中以外で<b>全角スペース</b>を使うとエラーになるので注意してください。</p>
<p class="note">桁の制限をなくした「自由形式」もあり、このサイトでは1行目を1〜6桁目から書き始めると自由形式になります。現場の既存プログラムはほとんどが固定形式なので、教材は固定形式で進めます。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. FORMAT1.
* 7桁目に * を書くと注記になる
PROCEDURE DIVISION.
MAIN-RTN.
    DISPLAY "ここはB領域".
    DISPLAY "長い文は"
            "行を分けて書ける".
    STOP RUN.
` }],
      exercises: [{
        title: 'エラーを直す',
        task: `<p>このプログラムには間違いが<b>3つ</b>あります。実行してエラーを読み、直して次のように表示してください。</p><pre>STEP 1
STEP 2
STEP 3</pre>`,
        hint: 'まず実行してみましょう。エラーは1つずつ表示されます。書き始めの桁、命令のつづり、閉じる引用符を確認します。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0201.
PROCEDURE DIVISION.
MAIN-RTN.
    DISPLAY "STEP 1".
    DISPLEY "STEP 2".
    DISPLAY "STEP 3.
`  + '   STOP RUN.\n',
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0201.
PROCEDURE DIVISION.
MAIN-RTN.
    DISPLAY "STEP 1".
    DISPLAY "STEP 2".
    DISPLAY "STEP 3".
    STOP RUN.
`,
        tests: [{ expect: 'STEP 1\nSTEP 2\nSTEP 3' }],
      }],
    },
    // ───────────────────────────────── 3
    {
      id: 'data', part: '基礎', title: 'データ項目とPIC',
      summary: '型と桁数を決めてデータを用意する',
      body: `
<p>使うデータは <code>DATA DIVISION</code> の <code>WORKING-STORAGE SECTION</code> で先に定義します。COBOLでは「何桁の、どんな文字か」を <b>PIC</b>(PICTURE)で決めます。</p>
<pre>01  WS-NAME   PIC X(10) VALUE "TANAKA".
01  WS-AGE    PIC 9(3)  VALUE 25.</pre>
<table><thead><tr><th>PIC</th><th>意味</th></tr></thead><tbody>
<tr><td><code>X(10)</code></td><td>文字10桁(<code>X</code> を10個並べるのと同じ)</td></tr>
<tr><td><code>9(3)</code></td><td>数字3桁</td></tr>
<tr><td><code>S9(3)</code></td><td>符号つきの数字3桁</td></tr>
<tr><td><code>9(3)V99</code></td><td>整数3桁、小数2桁。<code>V</code> は小数点の位置で、桁数には数えない</td></tr></tbody></table>
<p>値を入れるには <code>MOVE 元 TO 先</code> を使います。項目の桁数は固定なので、入れ方に決まりがあります。</p>
<ul><li>文字は<b>左づめ</b>。余りは空白、長すぎれば<b>右</b>が切れる</li><li>数字は<b>右づめ</b>。余りは0、大きすぎれば<b>上の桁</b>が切れる</li></ul>
<p>見本を実行して、桁の切れ方を確かめてください。「変数」タブで各項目の中身も見られます。</p>
<p class="note">このサイトでは日本語も1文字を1桁と数えます。実際の環境では、文字コードによって1文字が2〜3桁分になります。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. DATA1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-NAME      PIC X(10) VALUE "TANAKA".
01  WS-SHORT     PIC X(3).
01  WS-AGE       PIC 9(3)  VALUE 25.
01  WS-SMALL     PIC 9(2).
01  WS-RATE      PIC 9(3)V99 VALUE 12.5.
01  WS-TEMP      PIC S9(3) VALUE -8.
PROCEDURE DIVISION.
MAIN-RTN.
    DISPLAY "[" WS-NAME "]".
    DISPLAY "[" WS-AGE "]".
    DISPLAY "[" WS-RATE "]".
    DISPLAY "[" WS-TEMP "]".
* 桁が足りないとどうなるか
    MOVE WS-NAME TO WS-SHORT.
    MOVE 1234 TO WS-SMALL.
    DISPLAY "[" WS-SHORT "]".
    DISPLAY "[" WS-SMALL "]".
    STOP RUN.
` }],
      exercises: [{
        title: '商品データを定義する',
        task: `<p>次の2つの項目を定義し、値を入れて表示してください。</p><ul><li><code>WS-ITEM</code>: 文字8桁。値は <code>PEN</code></li><li><code>WS-PRICE</code>: 数字5桁。値は <code>120</code></li></ul><pre>ITEM=PEN     *
PRICE=00120</pre><p>1行目の末尾には <code>*</code> を付け、余った桁に空白が入ることを確かめます。</p>`,
        hint: '<code>01  WS-ITEM  PIC X(8) VALUE "PEN".</code> のように定義します。DISPLAYには文字列と項目を並べて書けます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0301.
DATA DIVISION.
WORKING-STORAGE SECTION.
*    ここに項目を定義する

PROCEDURE DIVISION.
MAIN-RTN.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0301.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-ITEM      PIC X(8) VALUE "PEN".
01  WS-PRICE     PIC 9(5) VALUE 120.
PROCEDURE DIVISION.
MAIN-RTN.
    DISPLAY "ITEM=" WS-ITEM "*".
    DISPLAY "PRICE=" WS-PRICE.
    STOP RUN.
`,
        must: [{ re: /WS-ITEM\s+PIC(TURE)?\s+(IS\s+)?(X\(0*8\)|X{8})/i, msg: 'WS-ITEM を文字8桁で定義してください。' }, { re: /WS-PRICE\s+PIC(TURE)?\s+(IS\s+)?(9\(0*5\)|9{5})/i, msg: 'WS-PRICE を数字5桁で定義してください。' }],
        tests: [{ expect: 'ITEM=PEN     *\nPRICE=00120' }],
      }, {
        title: '2つの値を入れ替える',
        task: `<p><code>WS-A</code> と <code>WS-B</code> の中身を、<code>MOVE</code> を使って入れ替えてください。</p><pre>A=RIGHT B=LEFT </pre>`,
        hint: 'いきなり <code>MOVE WS-A TO WS-B</code> とすると、WS-B の元の値が消えます。退避用の項目をもう1つ用意します。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0302.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-A         PIC X(5) VALUE "LEFT".
01  WS-B         PIC X(5) VALUE "RIGHT".
PROCEDURE DIVISION.
MAIN-RTN.
*    ここで入れ替える

    DISPLAY "A=" WS-A " B=" WS-B.
    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0302.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-A         PIC X(5) VALUE "LEFT".
01  WS-B         PIC X(5) VALUE "RIGHT".
01  WS-WORK      PIC X(5).
PROCEDURE DIVISION.
MAIN-RTN.
    MOVE WS-A TO WS-WORK.
    MOVE WS-B TO WS-A.
    MOVE WS-WORK TO WS-B.
    DISPLAY "A=" WS-A " B=" WS-B.
    STOP RUN.
`,
        must: [{ re: /MOVE\s+WS-/i, msg: 'MOVE で項目の値を移してください。' }],
        tests: [{ expect: 'A=RIGHT B=LEFT ' }],
      }],
    },
    // ───────────────────────────────── 4
    {
      id: 'accept', part: '基礎', title: '入力を受け取る',
      summary: 'ACCEPTで値を読み込む',
      body: `
<p><code>ACCEPT 項目</code> は、入力された1行を項目に入れます。実行すると出力欄の下に入力欄が現れるので、値を入れて <kbd>Enter</kbd> を押します。</p>
<p>数値項目で受け取ると右づめになり、余った桁には0が入ります。文字項目なら左づめです。どちらも MOVE と同じ決まりです。</p>
<p>改行せずに表示したいときは <code>WITH NO ADVANCING</code> を付けます。</p>
<p>今日の日付も ACCEPT で取れます。</p>
<pre>ACCEPT WS-TODAY FROM DATE YYYYMMDD.</pre>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. ACCEPT1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-NAME      PIC X(10).
01  WS-AGE       PIC 9(3).
01  WS-TODAY     PIC 9(8).
PROCEDURE DIVISION.
MAIN-RTN.
    DISPLAY "名前は? " WITH NO ADVANCING.
    ACCEPT WS-NAME.
    DISPLAY "年齢は? " WITH NO ADVANCING.
    ACCEPT WS-AGE.
    ACCEPT WS-TODAY FROM DATE YYYYMMDD.
    DISPLAY "名前: " WS-NAME.
    DISPLAY "年齢: " WS-AGE.
    DISPLAY "今日: " WS-TODAY.
    STOP RUN.
` }],
      exercises: [{
        title: '受付票を作る',
        task: `<p>番号(数字4桁)と名前(文字10桁)を、この順に入力から受け取り、次の形で表示してください。入力が <code>27</code> と <code>SATO</code> のとき:</p><pre>NO.0027 SATO</pre><p>入力をうながす文は表示しないでください。</p>`,
        hint: '<code>WS-NO PIC 9(4)</code> と <code>WS-NAME PIC X(10)</code> を定義して、ACCEPT を2回使います。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0401.
DATA DIVISION.
WORKING-STORAGE SECTION.

PROCEDURE DIVISION.
MAIN-RTN.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0401.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-NO        PIC 9(4).
01  WS-NAME      PIC X(10).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-NO.
    ACCEPT WS-NAME.
    DISPLAY "NO." WS-NO " " WS-NAME.
    STOP RUN.
`,
        tests: [{ input: ['27', 'SATO'], expect: 'NO.0027 SATO' }, { input: ['1580', 'YAMAMOTO'], expect: 'NO.1580 YAMAMOTO' }],
      }],
    },
    // ───────────────────────────────── 5
    {
      id: 'calc', part: '基礎', title: '計算する',
      summary: '四則演算、COMPUTE、四捨五入、桁あふれ',
      body: `
<p>計算には、英文のような命令と、式で書く <code>COMPUTE</code> があります。</p>
<pre>ADD 1 TO WS-COUNT.
SUBTRACT 100 FROM WS-TOTAL.
MULTIPLY 2 BY WS-PRICE.
DIVIDE 17 BY 5 GIVING WS-Q REMAINDER WS-R.
COMPUTE WS-TOTAL = WS-PRICE * WS-QTY + 500.</pre>
<p>COMPUTEの演算子は <code>+ - * /</code> と、べき乗の <code>**</code> です。<b>前後に空白</b>を入れます。<code>WS-A-1</code> と詰めて書くと、1つの名前とみなされるためです。</p>
<p>COBOLは十進数で計算するので、<code>0.1 + 0.2</code> がぴったり 0.3 になります。お金の計算に向いている理由のひとつです。</p>
<h3>端数と桁あふれ</h3>
<p>結果の小数が入りきらないときは<b>切り捨て</b>です。四捨五入するには <code>ROUNDED</code> を付けます。</p>
<p>整数の桁が入りきらないと上の桁が失われます。<code>ON SIZE ERROR</code> を付けると、そのときの処理を書けます。0で割ったときもここに来ます。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. CALC1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-PRICE     PIC 9(5) VALUE 198.
01  WS-QTY       PIC 9(3) VALUE 3.
01  WS-TOTAL     PIC 9(7).
01  WS-Q         PIC 9(3).
01  WS-R         PIC 9(3).
01  WS-CUT       PIC 9V99.
01  WS-ROUND     PIC 9V99.
01  WS-SMALL     PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.
    COMPUTE WS-TOTAL = WS-PRICE * WS-QTY.
    DISPLAY "合計: " WS-TOTAL.
    ADD 500 TO WS-TOTAL.
    DISPLAY "送料込み: " WS-TOTAL.
    DIVIDE 17 BY 5 GIVING WS-Q REMAINDER WS-R.
    DISPLAY "17 / 5 = " WS-Q " 余り " WS-R.
    COMPUTE WS-CUT = 2 / 3.
    COMPUTE WS-ROUND ROUNDED = 2 / 3.
    DISPLAY "切り捨て " WS-CUT " 四捨五入 " WS-ROUND.
    COMPUTE WS-SMALL = 50 * 3
        ON SIZE ERROR
            DISPLAY "2桁に入りません"
    END-COMPUTE.
    STOP RUN.
` }],
      exercises: [{
        title: '税込み価格',
        task: `<p>本体価格(整数5桁)を入力から受け取り、消費税10%を加えた税込み価格を表示してください。1円未満は<b>切り捨て</b>です。<code>1980</code> なら:</p><pre>TAX=000198
TOTAL=002178</pre><p>税額 <code>WS-TAX</code> と合計 <code>WS-TOTAL</code> はどちらも <code>PIC 9(6)</code> です。</p>`,
        hint: '<code>COMPUTE WS-TAX = WS-PRICE * 0.1</code> とします。整数の項目に入れれば、小数は自動的に切り捨てられます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0501.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-PRICE     PIC 9(5).
01  WS-TAX       PIC 9(6).
01  WS-TOTAL     PIC 9(6).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-PRICE.

    DISPLAY "TAX=" WS-TAX.
    DISPLAY "TOTAL=" WS-TOTAL.
    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0501.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-PRICE     PIC 9(5).
01  WS-TAX       PIC 9(6).
01  WS-TOTAL     PIC 9(6).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-PRICE.
    COMPUTE WS-TAX = WS-PRICE * 0.1.
    COMPUTE WS-TOTAL = WS-PRICE + WS-TAX.
    DISPLAY "TAX=" WS-TAX.
    DISPLAY "TOTAL=" WS-TOTAL.
    STOP RUN.
`,
        tests: [{ input: ['1980'], expect: 'TAX=000198\nTOTAL=002178' }, { input: ['155'], expect: 'TAX=000015\nTOTAL=000170' }, { input: ['99999'], expect: 'TAX=009999\nTOTAL=109998' }],
      }, {
        title: '秒を時分秒に直す',
        task: `<p>秒数(5桁)を受け取り、時・分・秒に分けて表示してください。<code>3725</code> なら:</p><pre>01:02:05</pre>`,
        hint: '3600で割った商が「時」、余りをさらに60で割ると「分」と「秒」になります。<code>DIVIDE ... GIVING ... REMAINDER ...</code> が使えます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0502.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-SEC       PIC 9(5).
01  WS-REST      PIC 9(5).
01  WS-H         PIC 9(2).
01  WS-M         PIC 9(2).
01  WS-S         PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-SEC.

    DISPLAY WS-H ":" WS-M ":" WS-S.
    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0502.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-SEC       PIC 9(5).
01  WS-REST      PIC 9(5).
01  WS-H         PIC 9(2).
01  WS-M         PIC 9(2).
01  WS-S         PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-SEC.
    DIVIDE WS-SEC BY 3600 GIVING WS-H REMAINDER WS-REST.
    DIVIDE WS-REST BY 60 GIVING WS-M REMAINDER WS-S.
    DISPLAY WS-H ":" WS-M ":" WS-S.
    STOP RUN.
`,
        tests: [{ input: ['3725'], expect: '01:02:05' }, { input: ['86399'], expect: '23:59:59' }, { input: ['59'], expect: '00:00:59' }],
      }],
    },
    // ───────────────────────────────── 6
    {
      id: 'edit', part: '基礎', title: '見やすく編集する',
      summary: 'コンマ、ゼロ消し、符号を付けて表示する',
      body: `
<p>数値項目をそのまま表示すると <code>0012500</code> のようになります。帳票に出すときは、<b>編集項目</b>に MOVE して形を整えます。</p>
<table><thead><tr><th>PIC</th><th>12500 を入れると</th><th>役割</th></tr></thead><tbody>
<tr><td><code>ZZZ,ZZ9</code></td><td><code>&nbsp;12,500</code></td><td><code>Z</code> は上位の0を空白にする</td></tr>
<tr><td><code>***,**9</code></td><td><code>*12,500</code></td><td>空白の代わりに <code>*</code> で埋める</td></tr>
<tr><td><code>---,--9</code></td><td><code>&nbsp;12,500</code></td><td>負のとき、数字の直前に <code>-</code> が付く</td></tr>
<tr><td><code>ZZ,ZZ9.99</code></td><td><code>12,500.00</code></td><td>小数点を実際に表示する</td></tr></tbody></table>
<p>日付の区切りにも使えます。<code>PIC 9999/99/99</code> に <code>20260401</code> を入れると <code>2026/04/01</code> です。</p>
<p>編集項目は<b>表示専用</b>です。計算は数値項目で済ませてから、最後に MOVE します。</p>
<p>末尾を <code>9</code> にしておくと、0のときも <code>0</code> と表示されます。すべて <code>Z</code> だと空白になります。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EDIT1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-AMOUNT    PIC S9(7) VALUE 1234567.
01  WS-DATE      PIC 9(8)  VALUE 20260401.
01  ED-AMOUNT    PIC Z,ZZZ,ZZ9.
01  ED-STAR      PIC *,***,**9.
01  ED-SIGN      PIC --,---,--9.
01  ED-DATE      PIC 9999/99/99.
PROCEDURE DIVISION.
MAIN-RTN.
    MOVE WS-AMOUNT TO ED-AMOUNT.
    DISPLAY "[" ED-AMOUNT "]".
    MOVE 980 TO ED-AMOUNT ED-STAR.
    DISPLAY "[" ED-AMOUNT "]".
    DISPLAY "[" ED-STAR "]".
    MOVE -52300 TO ED-SIGN.
    DISPLAY "[" ED-SIGN "]".
    MOVE WS-DATE TO ED-DATE.
    DISPLAY "[" ED-DATE "]".
    STOP RUN.
` }],
      exercises: [{
        title: '請求額を整える',
        task: `<p>金額(7桁)を受け取り、3桁ごとのコンマ付き・ゼロ消しで、角かっこに入れて表示してください。編集項目は9桁の幅にします。</p><pre>[   12,500]</pre><p>0が入力されたら、右端に <code>0</code> が表示されるようにします。</p>`,
        hint: '<code>PIC Z,ZZZ,ZZ9</code> の編集項目を用意して、MOVE してから表示します。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0601.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-AMOUNT    PIC 9(7).

PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-AMOUNT.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0601.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-AMOUNT    PIC 9(7).
01  ED-AMOUNT    PIC Z,ZZZ,ZZ9.
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-AMOUNT.
    MOVE WS-AMOUNT TO ED-AMOUNT.
    DISPLAY "[" ED-AMOUNT "]".
    STOP RUN.
`,
        tests: [{ input: ['12500'], expect: '[   12,500]' }, { input: ['0'], expect: '[        0]' }, { input: ['9876543'], expect: '[9,876,543]' }],
      }],
    },
    // ───────────────────────────────── 7
    {
      id: 'if', part: '流れを作る', title: '条件で分ける(IF)',
      summary: 'IFと、条件に名前を付ける88レベル',
      body: `
<p>条件によって処理を変えるには <code>IF</code> を使います。最後は <code>END-IF</code> で閉じます。</p>
<pre>IF WS-AGE >= 20
    DISPLAY "ADULT"
ELSE
    DISPLAY "MINOR"
END-IF.</pre>
<p>比較には <code>= &gt; &lt; &gt;= &lt;=</code> と <code>NOT =</code> が使えます。条件は <code>AND</code> と <code>OR</code> でつなぎます。</p>
<p class="note"><b>ピリオドに注意。</b>IFの途中でピリオドを打つと、IF全体がそこで終わります。ピリオドは END-IF の後だけに付けましょう。</p>
<h3>条件名(88レベル)</h3>
<p><code>IF WS-STATUS = "1"</code> では、<code>"1"</code> の意味がわかりません。COBOLでは値に名前を付けられます。</p>
<pre>01  WS-STATUS    PIC X.
    88  IS-MEMBER    VALUE "1".
    88  IS-GUEST     VALUE "2" "3".</pre>
<p>すると <code>IF IS-MEMBER</code> と書けます。範囲は <code>VALUE 1 THRU 5</code> です。</p>
<p>入力が数字かどうかは <code>IF WS-IN IS NUMERIC</code> で調べます。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. IF1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-SCORE     PIC 9(3).
    88  IS-PERFECT   VALUE 100.
    88  IS-PASS      VALUE 60 THRU 100.
PROCEDURE DIVISION.
MAIN-RTN.
    DISPLAY "点数(0-100)? " WITH NO ADVANCING.
    ACCEPT WS-SCORE.
    IF WS-SCORE > 100
        DISPLAY "範囲外です"
    ELSE
        IF IS-PASS
            DISPLAY "合格"
        ELSE
            DISPLAY "不合格"
        END-IF
        IF IS-PERFECT
            DISPLAY "満点です!"
        END-IF
    END-IF.
    STOP RUN.
` }],
      exercises: [{
        title: '送料の計算',
        task: `<p>購入金額(5桁)を受け取り、送料を表示してください。</p><ul><li>5000円以上なら <code>0</code> 円</li><li>5000円未満なら <code>550</code> 円</li></ul><pre>SHIPPING=550</pre>`,
        hint: '<code>WS-SHIP PIC 9(3)</code> を用意し、IF の中で MOVE します。0円は <code>000</code> と表示されます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0701.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-AMOUNT    PIC 9(5).
01  WS-SHIP      PIC 9(3).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-AMOUNT.

    DISPLAY "SHIPPING=" WS-SHIP.
    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0701.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-AMOUNT    PIC 9(5).
01  WS-SHIP      PIC 9(3).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-AMOUNT.
    IF WS-AMOUNT >= 5000
        MOVE 0 TO WS-SHIP
    ELSE
        MOVE 550 TO WS-SHIP
    END-IF.
    DISPLAY "SHIPPING=" WS-SHIP.
    STOP RUN.
`,
        tests: [{ input: ['4999'], expect: 'SHIPPING=550' }, { input: ['5000'], expect: 'SHIPPING=000' }, { input: ['12000'], expect: 'SHIPPING=000' }],
      }, {
        title: '条件名で入場料を決める',
        task: `<p>年齢(3桁)を受け取り、区分を表示してください。<b>88レベルの条件名</b>を使います。</p><ul><li>0〜12歳: <code>CHILD</code></li><li>65歳以上: <code>SENIOR</code></li><li>それ以外: <code>ADULT</code></li></ul>`,
        hint: '<code>88  IS-CHILD  VALUE 0 THRU 12.</code> を WS-AGE の直後に書きます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0702.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-AGE       PIC 9(3).
*    ここに88レベルを書く

PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-AGE.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0702.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-AGE       PIC 9(3).
    88  IS-CHILD     VALUE 0 THRU 12.
    88  IS-SENIOR    VALUE 65 THRU 999.
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-AGE.
    IF IS-CHILD
        DISPLAY "CHILD"
    ELSE
        IF IS-SENIOR
            DISPLAY "SENIOR"
        ELSE
            DISPLAY "ADULT"
        END-IF
    END-IF.
    STOP RUN.
`,
        must: [{ re: /^\s*88\s+\S+\s+VALUE/im, msg: '88レベルの条件名を使ってください。' }],
        tests: [{ input: ['12'], expect: 'CHILD' }, { input: ['13'], expect: 'ADULT' }, { input: ['64'], expect: 'ADULT' }, { input: ['65'], expect: 'SENIOR' }],
      }],
    },
    // ───────────────────────────────── 8
    {
      id: 'evaluate', part: '流れを作る', title: '多くの場合に分ける(EVALUATE)',
      summary: 'いくつもの分岐を表のように書く',
      body: `
<p>分かれ道が多いときは、IFを重ねるより <code>EVALUATE</code> が読みやすくなります。上から順に調べ、最初に当てはまった <code>WHEN</code> だけを実行します。</p>
<pre>EVALUATE WS-CODE
    WHEN "A"
        DISPLAY "東京"
    WHEN "B"
    WHEN "C"
        DISPLAY "大阪か京都"
    WHEN OTHER
        DISPLAY "不明"
END-EVALUATE.</pre>
<p>範囲は <code>WHEN 1 THRU 5</code> です。大小の比較を書くときは <code>EVALUATE TRUE</code> とし、WHENに条件を書きます。</p>
<p><code>ALSO</code> を使うと、2つの項目の組み合わせで分けられます。複雑な業務ルールを、決定表のまま写せる機能です。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EVAL1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-RANK      PIC X VALUE "G".
01  WS-AMOUNT    PIC 9(6) VALUE 12000.
01  WS-RATE      PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.
* 会員ランクと購入額の組み合わせで割引率を決める
    EVALUATE WS-RANK ALSO TRUE
        WHEN "G" ALSO WS-AMOUNT >= 10000
            MOVE 15 TO WS-RATE
        WHEN "G" ALSO ANY
            MOVE 10 TO WS-RATE
        WHEN "S" ALSO WS-AMOUNT >= 10000
            MOVE 5 TO WS-RATE
        WHEN OTHER
            MOVE 0 TO WS-RATE
    END-EVALUATE.
    DISPLAY "割引率 " WS-RATE "%".
    STOP RUN.
` }],
      exercises: [{
        title: '成績をつける',
        task: `<p>点数(3桁)を受け取り、成績を1文字で表示してください。<code>EVALUATE</code> を使います。</p><table><tbody><tr><td>90以上</td><td><code>A</code></td></tr><tr><td>75以上</td><td><code>B</code></td></tr><tr><td>60以上</td><td><code>C</code></td></tr><tr><td>それ未満</td><td><code>D</code></td></tr></tbody></table>`,
        hint: '<code>EVALUATE TRUE</code> と <code>WHEN WS-SCORE >= 90</code> の組み合わせです。大きい方から順に書きます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0801.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-SCORE     PIC 9(3).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-SCORE.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0801.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-SCORE     PIC 9(3).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-SCORE.
    EVALUATE TRUE
        WHEN WS-SCORE >= 90
            DISPLAY "A"
        WHEN WS-SCORE >= 75
            DISPLAY "B"
        WHEN WS-SCORE >= 60
            DISPLAY "C"
        WHEN OTHER
            DISPLAY "D"
    END-EVALUATE.
    STOP RUN.
`,
        must: [{ re: /\bEVALUATE\b/i, msg: 'EVALUATE を使ってください。' }],
        tests: [{ input: ['100'], expect: 'A' }, { input: ['89'], expect: 'B' }, { input: ['60'], expect: 'C' }, { input: ['59'], expect: 'D' }],
      }],
    },
    // ───────────────────────────────── 9
    {
      id: 'loop', part: '流れを作る', title: '繰り返す(PERFORM)',
      summary: '回数、条件、カウンターを使う繰り返し',
      body: `
<p>繰り返しは <code>PERFORM</code> から <code>END-PERFORM</code> の間に書きます。</p>
<pre>PERFORM 3 TIMES
    ...
END-PERFORM.

PERFORM UNTIL WS-N > 100
    ...
END-PERFORM.

PERFORM VARYING WS-I FROM 1 BY 1 UNTIL WS-I > 5
    ...
END-PERFORM.</pre>
<p>ほかの言語の <code>while</code> は「続ける条件」ですが、<code>UNTIL</code> は<b>「やめる条件」</b>です。1から5まで繰り返すなら <code>UNTIL WS-I > 5</code> とします。</p>
<p>途中で抜けるには <code>EXIT PERFORM</code>、次の回へ進むには <code>EXIT PERFORM CYCLE</code> を使います。</p>
<p class="note"><b>カウンターの桁数に注意。</b><code>PIC 9</code> の項目は9の次が0に戻るので、<code>UNTIL WS-I > 9</code> は永久に成り立ちません。1桁多く用意しましょう。終わらなくなったら「停止」を押してください。</p>
<p>「1行ずつ」ボタンを使うと、繰り返しの進み方と変数の変化を目で追えます。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. LOOP1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-I         PIC 9(2).
01  WS-SUM       PIC 9(4) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    PERFORM VARYING WS-I FROM 1 BY 1 UNTIL WS-I > 5
        ADD WS-I TO WS-SUM
        DISPLAY "I=" WS-I " SUM=" WS-SUM
    END-PERFORM.
    PERFORM 3 TIMES
        DISPLAY "*" WITH NO ADVANCING
    END-PERFORM.
    DISPLAY " END".
    STOP RUN.
` }, { title: '九九', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. KUKU.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-I         PIC 9(2).
01  WS-J         PIC 9(2).
01  WS-X         PIC 9(2).
01  ED-X         PIC ZZ9.
PROCEDURE DIVISION.
MAIN-RTN.
    PERFORM VARYING WS-I FROM 1 BY 1 UNTIL WS-I > 9
        PERFORM VARYING WS-J FROM 1 BY 1 UNTIL WS-J > 9
            COMPUTE WS-X = WS-I * WS-J
            MOVE WS-X TO ED-X
            DISPLAY ED-X WITH NO ADVANCING
        END-PERFORM
        DISPLAY " "
    END-PERFORM.
    STOP RUN.
` }],
      exercises: [{
        title: '偶数の合計',
        task: `<p>数 N(3桁)を受け取り、1からNまでの<b>偶数</b>の合計を表示してください。10なら 2+4+6+8+10 です。</p><pre>SUM=000030</pre>`,
        hint: '<code>PERFORM VARYING WS-I FROM 2 BY 2 UNTIL WS-I > WS-N</code> とすれば、偶数だけを回れます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0901.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-N         PIC 9(3).
01  WS-I         PIC 9(4).
01  WS-SUM       PIC 9(6) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-N.

    DISPLAY "SUM=" WS-SUM.
    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0901.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-N         PIC 9(3).
01  WS-I         PIC 9(4).
01  WS-SUM       PIC 9(6) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-N.
    PERFORM VARYING WS-I FROM 2 BY 2 UNTIL WS-I > WS-N
        ADD WS-I TO WS-SUM
    END-PERFORM.
    DISPLAY "SUM=" WS-SUM.
    STOP RUN.
`,
        tests: [{ input: ['10'], expect: 'SUM=000030' }, { input: ['1'], expect: 'SUM=000000' }, { input: ['999'], expect: 'SUM=249500' }],
      }, {
        title: 'FizzBuzz',
        task: `<p>1から15までを1行ずつ表示します。ただし3の倍数は <code>FIZZ</code>、5の倍数は <code>BUZZ</code>、両方の倍数は <code>FIZZBUZZ</code> とします。数は2桁(<code>01</code>)で表示します。</p>`,
        hint: '余りは <code>FUNCTION MOD(WS-I, 3)</code> で求められます。両方の倍数を最初に調べます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0902.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-I         PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX0902.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-I         PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.
    PERFORM VARYING WS-I FROM 1 BY 1 UNTIL WS-I > 15
        EVALUATE TRUE
            WHEN FUNCTION MOD(WS-I, 15) = 0
                DISPLAY "FIZZBUZZ"
            WHEN FUNCTION MOD(WS-I, 3) = 0
                DISPLAY "FIZZ"
            WHEN FUNCTION MOD(WS-I, 5) = 0
                DISPLAY "BUZZ"
            WHEN OTHER
                DISPLAY WS-I
        END-EVALUATE
    END-PERFORM.
    STOP RUN.
`,
        must: [{ re: /\bPERFORM\b/i, msg: 'PERFORM で繰り返してください。' }],
        tests: [{ expect: '01\n02\nFIZZ\n04\nBUZZ\nFIZZ\n07\n08\nFIZZ\nBUZZ\n11\nFIZZ\n13\n14\nFIZZBUZZ' }],
      }],
    },
    // ───────────────────────────────── 10
    {
      id: 'paragraph', part: '流れを作る', title: '処理を段落に分ける',
      summary: '長いプログラムを、名前の付いた部品にする',
      body: `
<p>PROCEDURE DIVISION は<b>段落</b>に分けられます。段落名はA領域(8桁目)に書き、<code>PERFORM 段落名</code> で呼び出します。終わると呼び出した場所の次へ戻ります。</p>
<p>業務プログラムでは、次の3段構えがよく使われます。</p>
<pre>MAIN-RTN.
    PERFORM INIT-RTN.
    PERFORM PROC-RTN UNTIL WS-END = "Y".
    PERFORM TERM-RTN.
    STOP RUN.</pre>
<p>主処理を読むだけで全体の流れがわかります。段落の呼び出しにも <code>TIMES</code>、<code>UNTIL</code>、<code>VARYING</code> が付けられます。このときは END-PERFORM は不要です。</p>
<p class="note"><b>STOP RUN を忘れると</b>、処理は下の段落へそのまま流れ落ち、もう一度実行されてしまいます。見本の STOP RUN を消して確かめてみてください。</p>
<p>古いプログラムには <code>GO TO 段落名</code> もよく出てきます。行ったきり戻らない移動なので、新しく書くときは PERFORM を使います。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. PARA1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-COUNT     PIC 9(2).
01  WS-END       PIC X.
PROCEDURE DIVISION.
MAIN-RTN.
    PERFORM INIT-RTN.
    PERFORM PROC-RTN UNTIL WS-END = "Y".
    PERFORM TERM-RTN.
    STOP RUN.

INIT-RTN.
    DISPLAY "--- 開始 ---".
    MOVE 0 TO WS-COUNT.
    MOVE "N" TO WS-END.

PROC-RTN.
    ADD 1 TO WS-COUNT.
    DISPLAY WS-COUNT " 件目を処理".
    IF WS-COUNT >= 3
        MOVE "Y" TO WS-END
    END-IF.

TERM-RTN.
    DISPLAY "--- 終了: " WS-COUNT " 件 ---".
` }],
      exercises: [{
        title: '線を引く段落',
        task: `<p><code>LINE-RTN</code> という段落を作り、PERFORM で2回呼び出して、見出しを線ではさんでください。線はハイフン10個です。</p><pre>----------
  REPORT
----------</pre>`,
        hint: 'LINE-RTN は STOP RUN より下、8桁目から書きます。線の DISPLAY は、この段落の中に1つだけです。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1001.
PROCEDURE DIVISION.
MAIN-RTN.

    DISPLAY "  REPORT".

    STOP RUN.

`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1001.
PROCEDURE DIVISION.
MAIN-RTN.
    PERFORM LINE-RTN.
    DISPLAY "  REPORT".
    PERFORM LINE-RTN.
    STOP RUN.

LINE-RTN.
    DISPLAY "----------".
`,
        must: [{ re: /^\s*LINE-RTN\s*\./im, msg: 'LINE-RTN という段落を作ってください。' }, { re: /PERFORM\s+LINE-RTN/i, msg: 'PERFORM LINE-RTN で呼び出してください。' }],
        tests: [{ expect: '----------\n  REPORT\n----------' }],
      }, {
        title: '0が来るまで合計する',
        task: `<p>数(4桁)を繰り返し受け取り、<code>0</code> が入力されたら、件数と合計を表示して終わります。読み込みは段落 <code>READ-RTN</code> にまとめてください。入力が 100、250、0 のとき:</p><pre>COUNT=02
TOTAL=000350</pre>`,
        hint: '最初に1回 READ-RTN を呼び、<code>PERFORM PROC-RTN UNTIL WS-NUM = 0</code> とします。PROC-RTN の最後で次の値を読みます。この「先読み」の形はファイル処理でも使います。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1002.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-NUM       PIC 9(4).
01  WS-COUNT     PIC 9(2) VALUE 0.
01  WS-TOTAL     PIC 9(6) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.

    DISPLAY "COUNT=" WS-COUNT.
    DISPLAY "TOTAL=" WS-TOTAL.
    STOP RUN.

READ-RTN.
    ACCEPT WS-NUM.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1002.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-NUM       PIC 9(4).
01  WS-COUNT     PIC 9(2) VALUE 0.
01  WS-TOTAL     PIC 9(6) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    PERFORM READ-RTN.
    PERFORM PROC-RTN UNTIL WS-NUM = 0.
    DISPLAY "COUNT=" WS-COUNT.
    DISPLAY "TOTAL=" WS-TOTAL.
    STOP RUN.

READ-RTN.
    ACCEPT WS-NUM.

PROC-RTN.
    ADD 1 TO WS-COUNT.
    ADD WS-NUM TO WS-TOTAL.
    PERFORM READ-RTN.
`,
        must: [{ re: /PERFORM\s+READ-RTN/i, msg: 'PERFORM READ-RTN で読み込んでください。' }],
        tests: [{ input: ['100', '250', '0'], expect: 'COUNT=02\nTOTAL=000350' }, { input: ['0'], expect: 'COUNT=00\nTOTAL=000000' }, { input: ['9999', '1', '5000', '0'], expect: 'COUNT=03\nTOTAL=015000' }],
      }],
    },
    // ───────────────────────────────── 11
    {
      id: 'group', part: 'データを扱う', title: '集団項目',
      summary: 'レベル番号でデータをまとめる、見方を変える',
      body: `
<p>関連する項目は、レベル番号で親子にしてまとめられます。数字が大きいほど内側です。PICを持つのは一番下の項目だけです。</p>
<pre>01  WS-STAFF.
    05  WS-ID         PIC 9(4).
    05  WS-JOIN.
        10  WS-YEAR   PIC 9(4).
        10  WS-MONTH  PIC 9(2).</pre>
<p>集団項目は、下の項目がすき間なく並んだ<b>1本の文字列</b>としても扱えます。<code>MOVE "0012202604" TO WS-STAFF</code> とすれば、各項目に切り分けられます。1行のデータを決まった桁で区切る、COBOLの基本の考え方です。</p>
<table><thead><tr><th>書き方</th><th>はたらき</th></tr></thead><tbody>
<tr><td><code>FILLER</code></td><td>名前の要らない項目。区切りや空白に使う</td></tr>
<tr><td><code>REDEFINES</code></td><td>同じ場所を別の形で定義し直す</td></tr>
<tr><td><code>INITIALIZE</code></td><td>数値は0、文字は空白にまとめて戻す</td></tr>
<tr><td><code>WS-DATE(1:4)</code></td><td>部分参照。1桁目から4桁を取り出す</td></tr></tbody></table>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. GROUP1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-STAFF.
    05  WS-ID         PIC 9(4).
    05  WS-NAME       PIC X(6).
    05  WS-JOIN.
        10  WS-YEAR   PIC 9(4).
        10  WS-MONTH  PIC 9(2).
01  WS-DATE           PIC 9(8) VALUE 20260401.
01  WS-DATE-R REDEFINES WS-DATE.
    05  WS-YYYY       PIC 9(4).
    05  WS-MM         PIC 9(2).
    05  WS-DD         PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.
    MOVE "0012SUZUKI202504" TO WS-STAFF.
    DISPLAY "ID   " WS-ID.
    DISPLAY "NAME " WS-NAME.
    DISPLAY "JOIN " WS-YEAR "-" WS-MONTH.
    DISPLAY WS-YYYY "年" WS-MM "月" WS-DD "日".
    DISPLAY "部分参照 " WS-DATE(5:4).
    INITIALIZE WS-STAFF.
    DISPLAY "[" WS-STAFF "]".
    STOP RUN.
` }],
      exercises: [{
        title: '伝票を切り分ける',
        task: `<p>1行の伝票を受け取り、項目に分けて表示してください。桁の並びは次のとおりです。</p><table><thead><tr><th>桁</th><th>内容</th></tr></thead><tbody><tr><td>1〜3</td><td>店番号(数字)</td></tr><tr><td>4〜8</td><td>商品名(文字)</td></tr><tr><td>9〜11</td><td>数量(数字)</td></tr><tr><td>12〜15</td><td>単価(数字)</td></tr></tbody></table><p><code>001APPLE0120150</code> なら:</p><pre>SHOP=001
ITEM=APPLE
AMOUNT=0001800</pre><p>AMOUNTは数量×単価で、<code>PIC 9(7)</code> です。</p>`,
        hint: '01 WS-SLIP の下に05レベルを4つ定義し、<code>ACCEPT WS-SLIP</code> とします。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1101.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-SLIP.
    05  WS-SHOP       PIC 9(3).

01  WS-AMOUNT         PIC 9(7).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-SLIP.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1101.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-SLIP.
    05  WS-SHOP       PIC 9(3).
    05  WS-ITEM       PIC X(5).
    05  WS-QTY        PIC 9(3).
    05  WS-PRICE      PIC 9(4).
01  WS-AMOUNT         PIC 9(7).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-SLIP.
    COMPUTE WS-AMOUNT = WS-QTY * WS-PRICE.
    DISPLAY "SHOP=" WS-SHOP.
    DISPLAY "ITEM=" WS-ITEM.
    DISPLAY "AMOUNT=" WS-AMOUNT.
    STOP RUN.
`,
        tests: [{ input: ['001APPLE0120150'], expect: 'SHOP=001\nITEM=APPLE\nAMOUNT=0001800' }, { input: ['120TEA  9999999'], expect: 'SHOP=120\nITEM=TEA\nAMOUNT=9989001' }],
      }],
    },
    // ───────────────────────────────── 12
    {
      id: 'table', part: 'データを扱う', title: '表(OCCURS)',
      summary: '同じ形のデータを並べ、探す',
      body: `
<p>同じ形の項目を並べたものが<b>表</b>です。ほかの言語の配列にあたり、<code>OCCURS 回数 TIMES</code> で定義します。</p>
<pre>01  WS-TABLE.
    05  WS-SALES  PIC 9(5) OCCURS 12 TIMES.</pre>
<p><code>WS-SALES(3)</code> のように添字を付けて使います。添字は<b>1から</b>始まります。範囲を外れると、このサイトではエラーで教えます。実際の環境では気づかずに隣のデータを壊すことがあります。</p>
<h3>表を探す(SEARCH)</h3>
<p>表に <code>INDEXED BY 指標名</code> を付けると、<code>SEARCH</code> で探せます。始める位置は <code>SET 指標名 TO 1</code> で決めます。</p>
<pre>SET IX TO 1.
SEARCH WS-ITEM
    AT END
        DISPLAY "NOT FOUND"
    WHEN WS-CODE(IX) = WS-KEY
        DISPLAY WS-NAME(IX)
END-SEARCH.</pre>
<p>見本では、VALUEで並べたデータを REDEFINES で表に見立てています。表に初期値を持たせる定番の書き方です。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. TABLE1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-ITEM-DATA.
    05  FILLER        PIC X(12) VALUE "A01PEN   120".
    05  FILLER        PIC X(12) VALUE "B02NOTE  250".
    05  FILLER        PIC X(12) VALUE "C03ERASER080".
01  WS-ITEM-TABLE REDEFINES WS-ITEM-DATA.
    05  WS-ITEM OCCURS 3 TIMES INDEXED BY IX.
        10  WS-CODE   PIC X(3).
        10  WS-NAME   PIC X(6).
        10  WS-PRICE  PIC 9(3).
01  WS-KEY            PIC X(3).
PROCEDURE DIVISION.
MAIN-RTN.
    PERFORM VARYING IX FROM 1 BY 1 UNTIL IX > 3
        DISPLAY WS-CODE(IX) " " WS-NAME(IX) " " WS-PRICE(IX)
    END-PERFORM.
    DISPLAY "商品コード? " WITH NO ADVANCING.
    ACCEPT WS-KEY.
    SET IX TO 1.
    SEARCH WS-ITEM
        AT END
            DISPLAY "見つかりません"
        WHEN WS-CODE(IX) = WS-KEY
            DISPLAY WS-NAME(IX) "は" WS-PRICE(IX) "円"
    END-SEARCH.
    STOP RUN.
` }],
      exercises: [{
        title: '最高気温を探す',
        task: `<p>5日分の気温(2桁)を順に受け取って表に入れ、最も高い気温と、それが何日目かを表示してください。同じ気温があれば先の日とします。18、25、31、27、22 なら:</p><pre>MAX=31
DAY=3</pre>`,
        hint: 'まず繰り返しで <code>ACCEPT WS-TEMP(WS-I)</code>。次の繰り返しで、これまでの最大値と比べて大きければ、値と番号を覚えます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1201.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-TABLE.
    05  WS-TEMP       PIC 9(2) OCCURS 5 TIMES.
01  WS-I              PIC 9.
01  WS-MAX            PIC 9(2) VALUE 0.
01  WS-DAY            PIC 9.
PROCEDURE DIVISION.
MAIN-RTN.

    DISPLAY "MAX=" WS-MAX.
    DISPLAY "DAY=" WS-DAY.
    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1201.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-TABLE.
    05  WS-TEMP       PIC 9(2) OCCURS 5 TIMES.
01  WS-I              PIC 9.
01  WS-MAX            PIC 9(2) VALUE 0.
01  WS-DAY            PIC 9.
PROCEDURE DIVISION.
MAIN-RTN.
    PERFORM VARYING WS-I FROM 1 BY 1 UNTIL WS-I > 5
        ACCEPT WS-TEMP(WS-I)
    END-PERFORM.
    PERFORM VARYING WS-I FROM 1 BY 1 UNTIL WS-I > 5
        IF WS-TEMP(WS-I) > WS-MAX
            MOVE WS-TEMP(WS-I) TO WS-MAX
            MOVE WS-I TO WS-DAY
        END-IF
    END-PERFORM.
    DISPLAY "MAX=" WS-MAX.
    DISPLAY "DAY=" WS-DAY.
    STOP RUN.
`,
        tests: [{ input: ['18', '25', '31', '27', '22'], expect: 'MAX=31\nDAY=3' }, { input: ['30', '12', '30', '9', '5'], expect: 'MAX=30\nDAY=1' }, { input: ['1', '2', '3', '4', '5'], expect: 'MAX=05\nDAY=5' }],
      }, {
        title: '部署名を引く',
        task: `<p>部署コード(2桁)を受け取り、<code>SEARCH</code> で表から部署名を探して表示してください。なければ <code>NOT FOUND</code> と表示します。</p>`,
        hint: '<code>SET DX TO 1.</code> を忘れずに。その後の SEARCH に <code>AT END</code> と <code>WHEN</code> を書きます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1202.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-DEPT-DATA.
    05  FILLER        PIC X(8) VALUE "10SALES".
    05  FILLER        PIC X(8) VALUE "20FINANC".
    05  FILLER        PIC X(8) VALUE "30SYSTEM".
01  WS-DEPT-TABLE REDEFINES WS-DEPT-DATA.
    05  WS-DEPT OCCURS 3 TIMES INDEXED BY DX.
        10  WS-CODE   PIC X(2).
        10  WS-NAME   PIC X(6).
01  WS-KEY            PIC X(2).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-KEY.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1202.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-DEPT-DATA.
    05  FILLER        PIC X(8) VALUE "10SALES".
    05  FILLER        PIC X(8) VALUE "20FINANC".
    05  FILLER        PIC X(8) VALUE "30SYSTEM".
01  WS-DEPT-TABLE REDEFINES WS-DEPT-DATA.
    05  WS-DEPT OCCURS 3 TIMES INDEXED BY DX.
        10  WS-CODE   PIC X(2).
        10  WS-NAME   PIC X(6).
01  WS-KEY            PIC X(2).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-KEY.
    SET DX TO 1.
    SEARCH WS-DEPT
        AT END
            DISPLAY "NOT FOUND"
        WHEN WS-CODE(DX) = WS-KEY
            DISPLAY WS-NAME(DX)
    END-SEARCH.
    STOP RUN.
`,
        must: [{ re: /\bSEARCH\b/i, msg: 'SEARCH を使ってください。' }],
        tests: [{ input: ['10'], expect: 'SALES' }, { input: ['30'], expect: 'SYSTEM' }, { input: ['99'], expect: 'NOT FOUND' }],
      }],
    },
    // ───────────────────────────────── 13
    {
      id: 'string', part: 'データを扱う', title: '文字列をあやつる',
      summary: 'つなぐ、分ける、数える、置き換える',
      body: `
<p>文字列の操作には3つの命令を使い分けます。</p>
<table><thead><tr><th>命令</th><th>用途</th></tr></thead><tbody>
<tr><td><code>STRING</code></td><td>いくつかの項目をつなぐ</td></tr>
<tr><td><code>UNSTRING</code></td><td>区切り文字で分ける</td></tr>
<tr><td><code>INSPECT</code></td><td>文字を数える、置き換える</td></tr></tbody></table>
<pre>STRING WS-FIRST DELIMITED BY SPACE
       "-"      DELIMITED BY SIZE
       WS-LAST  DELIMITED BY SPACE
    INTO WS-FULL
END-STRING.</pre>
<p><code>DELIMITED BY SPACE</code> は最初の空白の手前まで、<code>DELIMITED BY SIZE</code> は項目の全桁を使います。</p>
<p class="note">STRINGは受け取る項目の<b>残りの桁を空白にしません</b>。先に <code>MOVE SPACE TO WS-FULL</code> として消しておきます。INSPECT の TALLYING も、足し込む前に0に戻しておきます。</p>
<p>前後の空白を除くには <code>FUNCTION TRIM(WS-NAME)</code>、大文字にするには <code>FUNCTION UPPER-CASE(WS-NAME)</code> が使えます。</p>`,
      samples: [{ title: '見本', code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. STR1.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-FIRST     PIC X(10) VALUE "TARO".
01  WS-LAST      PIC X(10) VALUE "YAMADA".
01  WS-FULL      PIC X(20).
01  WS-CSV       PIC X(20) VALUE "A01,NOTE,250".
01  WS-CODE      PIC X(3).
01  WS-NAME      PIC X(6).
01  WS-PRICE     PIC 9(5).
01  WS-CNT       PIC 9(2) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    MOVE SPACE TO WS-FULL.
    STRING WS-FIRST DELIMITED BY SPACE
           " "      DELIMITED BY SIZE
           WS-LAST  DELIMITED BY SPACE
        INTO WS-FULL
    END-STRING.
    DISPLAY "[" WS-FULL "]".
    DISPLAY "[" FUNCTION TRIM(WS-FULL) "]".

    UNSTRING WS-CSV DELIMITED BY "," OR SPACE
        INTO WS-CODE WS-NAME WS-PRICE
    END-UNSTRING.
    DISPLAY WS-CODE " / " WS-NAME " / " WS-PRICE.

    INSPECT WS-CSV TALLYING WS-CNT FOR ALL ",".
    DISPLAY "コンマは " WS-CNT " 個".
    INSPECT WS-CSV REPLACING ALL "," BY ";".
    DISPLAY WS-CSV.
    STOP RUN.
` }],
      exercises: [{
        title: '日付を組み替える',
        task: `<p><code>2026/4/1</code> のような、桁のそろっていない日付(文字10桁)を受け取り、8桁の数字に直して表示してください。</p><pre>20260401</pre>`,
        hint: 'UNSTRING で <code>"/"</code> と空白を区切りにして、<code>PIC 9(4)</code>、<code>9(2)</code>、<code>9(2)</code> の項目に受け取ります。数値項目なので0は自動で付きます。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1301.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-IN        PIC X(10).
01  WS-DATE.
    05  WS-Y     PIC 9(4).
    05  WS-M     PIC 9(2).
    05  WS-D     PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-IN.

    DISPLAY WS-DATE.
    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1301.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-IN        PIC X(10).
01  WS-DATE.
    05  WS-Y     PIC 9(4).
    05  WS-M     PIC 9(2).
    05  WS-D     PIC 9(2).
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-IN.
    UNSTRING WS-IN DELIMITED BY "/" OR SPACE
        INTO WS-Y WS-M WS-D
    END-UNSTRING.
    DISPLAY WS-DATE.
    STOP RUN.
`,
        tests: [{ input: ['2026/4/1'], expect: '20260401' }, { input: ['1999/12/31'], expect: '19991231' }, { input: ['2030/10/5'], expect: '20301005' }],
      }, {
        title: 'メールアドレスを作る',
        task: `<p>名(10桁)と姓(10桁)を順に受け取り、すべて小文字で <code>名.姓@example.com</code> の形にして表示してください。<code>HANAKO</code>、<code>SATO</code> なら:</p><pre>hanako.sato@example.com</pre>`,
        hint: 'STRING でつないでから <code>FUNCTION LOWER-CASE(WS-MAIL)</code> を表示します。',
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1302.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-FIRST     PIC X(10).
01  WS-LAST      PIC X(10).
01  WS-MAIL      PIC X(40) VALUE SPACE.
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-FIRST.
    ACCEPT WS-LAST.

    STOP RUN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1302.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-FIRST     PIC X(10).
01  WS-LAST      PIC X(10).
01  WS-MAIL      PIC X(40) VALUE SPACE.
PROCEDURE DIVISION.
MAIN-RTN.
    ACCEPT WS-FIRST.
    ACCEPT WS-LAST.
    STRING WS-FIRST       DELIMITED BY SPACE
           "."            DELIMITED BY SIZE
           WS-LAST        DELIMITED BY SPACE
           "@example.com" DELIMITED BY SIZE
        INTO WS-MAIL
    END-STRING.
    DISPLAY FUNCTION LOWER-CASE(WS-MAIL).
    STOP RUN.
`,
        tests: [{ input: ['HANAKO', 'SATO'], expect: 'hanako.sato@example.com' }, { input: ['Ken', 'Ito'], expect: 'ken.ito@example.com' }],
      }],
    },
    // ───────────────────────────────── 14
    {
      id: 'file', part: '業務の形', title: 'ファイルを読み書きする',
      summary: 'OPEN、READ、WRITE、CLOSE の基本形',
      body: `
<p>COBOLの本領はファイル処理です。1行を1<b>レコード</b>として、先頭から順に処理します。使うには3か所に書きます。</p>
<ol><li><code>ENVIRONMENT DIVISION</code> の <code>SELECT</code> で、プログラム内の名前と実際のファイルを結びつける</li><li><code>FILE SECTION</code> の <code>FD</code> で、1レコードの形を決める</li><li><code>PROCEDURE DIVISION</code> で OPEN → READ / WRITE → CLOSE</li></ol>
<p>もうデータがないときは <code>AT END</code> に来ます。ここで終わりの目印(フラグ)を立てます。</p>
<pre>READ IN-FILE
    AT END
        MOVE "Y" TO WS-EOF
END-READ.</pre>
<p class="note"><b>READはファイル名、WRITEはレコード名</b>を書きます。取り違えやすいところです。</p>
<p>最初に1件読んでから繰り返しに入り、処理の最後で次の1件を読む<b>先読み</b>が定番です。こうすると、データが0件でも正しく動きます。</p>
<p>このサイトではブラウザの中に仮のファイルを用意しています。「ファイル」タブで中身を見たり、書き換えたりできます。</p>`,
      samples: [{
        title: '見本',
        files: { 'STAFF.DAT': '0001TANAKA    TOKYO\n0002SUZUKI    OSAKA\n0003ITO       NAGOYA\n' },
        code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. FILE1.
ENVIRONMENT DIVISION.
INPUT-OUTPUT SECTION.
FILE-CONTROL.
    SELECT IN-FILE ASSIGN TO "STAFF.DAT"
        ORGANIZATION IS LINE SEQUENTIAL.
DATA DIVISION.
FILE SECTION.
FD  IN-FILE.
01  IN-REC.
    05  IN-ID        PIC 9(4).
    05  IN-NAME      PIC X(10).
    05  IN-CITY      PIC X(10).
WORKING-STORAGE SECTION.
01  WS-EOF           PIC X VALUE "N".
01  WS-COUNT         PIC 9(3) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    OPEN INPUT IN-FILE.
    PERFORM READ-RTN.
    PERFORM PROC-RTN UNTIL WS-EOF = "Y".
    CLOSE IN-FILE.
    DISPLAY WS-COUNT " 件".
    STOP RUN.

READ-RTN.
    READ IN-FILE
        AT END
            MOVE "Y" TO WS-EOF
    END-READ.

PROC-RTN.
    ADD 1 TO WS-COUNT.
    DISPLAY IN-ID ": " IN-NAME IN-CITY.
    PERFORM READ-RTN.
`,
      }],
      exercises: [{
        title: '条件に合う行を書き出す',
        task: `<p><code>STOCK.DAT</code> を読み、在庫が<b>10未満</b>の行だけを <code>ORDER.DAT</code> に書き出してください。最後に、書いた件数を表示します。</p><p>レコードは、商品名8桁と在庫3桁です。</p><pre>COUNT=02</pre><p>書き出し側のレコードは <code>OUT-REC PIC X(11)</code> です。</p>`,
        hint: 'PROC-RTN の中に <code>IF IN-STOCK < 10</code> を書き、<code>WRITE OUT-REC FROM IN-REC</code> とします。その後で次の READ を忘れないようにします。',
        files: { 'STOCK.DAT': 'PEN     120\nNOTE    008\nERASER  010\nRULER   003\n' },
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1401.
ENVIRONMENT DIVISION.
INPUT-OUTPUT SECTION.
FILE-CONTROL.
    SELECT IN-FILE  ASSIGN TO "STOCK.DAT"
        ORGANIZATION IS LINE SEQUENTIAL.
    SELECT OUT-FILE ASSIGN TO "ORDER.DAT"
        ORGANIZATION IS LINE SEQUENTIAL.
DATA DIVISION.
FILE SECTION.
FD  IN-FILE.
01  IN-REC.
    05  IN-NAME      PIC X(8).
    05  IN-STOCK     PIC 9(3).
FD  OUT-FILE.
01  OUT-REC          PIC X(11).
WORKING-STORAGE SECTION.
01  WS-EOF           PIC X VALUE "N".
01  WS-COUNT         PIC 9(2) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    OPEN INPUT IN-FILE OUTPUT OUT-FILE.
    PERFORM READ-RTN.
    PERFORM PROC-RTN UNTIL WS-EOF = "Y".
    CLOSE IN-FILE OUT-FILE.
    DISPLAY "COUNT=" WS-COUNT.
    STOP RUN.

READ-RTN.
    READ IN-FILE
        AT END
            MOVE "Y" TO WS-EOF
    END-READ.

PROC-RTN.
*    ここに処理を書く

    PERFORM READ-RTN.
`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1401.
ENVIRONMENT DIVISION.
INPUT-OUTPUT SECTION.
FILE-CONTROL.
    SELECT IN-FILE  ASSIGN TO "STOCK.DAT"
        ORGANIZATION IS LINE SEQUENTIAL.
    SELECT OUT-FILE ASSIGN TO "ORDER.DAT"
        ORGANIZATION IS LINE SEQUENTIAL.
DATA DIVISION.
FILE SECTION.
FD  IN-FILE.
01  IN-REC.
    05  IN-NAME      PIC X(8).
    05  IN-STOCK     PIC 9(3).
FD  OUT-FILE.
01  OUT-REC          PIC X(11).
WORKING-STORAGE SECTION.
01  WS-EOF           PIC X VALUE "N".
01  WS-COUNT         PIC 9(2) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    OPEN INPUT IN-FILE OUTPUT OUT-FILE.
    PERFORM READ-RTN.
    PERFORM PROC-RTN UNTIL WS-EOF = "Y".
    CLOSE IN-FILE OUT-FILE.
    DISPLAY "COUNT=" WS-COUNT.
    STOP RUN.

READ-RTN.
    READ IN-FILE
        AT END
            MOVE "Y" TO WS-EOF
    END-READ.

PROC-RTN.
    IF IN-STOCK < 10
        WRITE OUT-REC FROM IN-REC
        ADD 1 TO WS-COUNT
    END-IF.
    PERFORM READ-RTN.
`,
        tests: [
          { files: { 'STOCK.DAT': 'PEN     120\nNOTE    008\nERASER  010\nRULER   003\n' }, expect: 'COUNT=02', expectFiles: { 'ORDER.DAT': 'NOTE    008\nRULER   003' } },
          { files: { 'STOCK.DAT': 'TAPE    009\nGLUE    000\nCLIP    999\n' }, expect: 'COUNT=02', expectFiles: { 'ORDER.DAT': 'TAPE    009\nGLUE    000' } },
          { files: { 'STOCK.DAT': '' }, expect: 'COUNT=00', expectFiles: { 'ORDER.DAT': '' } },
        ],
      }],
    },
    // ───────────────────────────────── 15
    {
      id: 'break', part: '業務の形', title: '売上を店ごとに集計する',
      summary: '総仕上げ。コントロールブレイクで小計を出す',
      body: `
<p>最後は、業務プログラムの代表格<b>コントロールブレイク</b>です。店番号の順に並んだ売上を読み、店が変わるたびに小計を出します。</p>
<p>考え方は「<b>前のキーを覚えておき、変わったら小計を出す</b>」だけです。</p>
<ol><li>1件目を読み、その店番号を <code>WS-OLD</code> に覚える</li><li>店番号が <code>WS-OLD</code> と違ったら、小計を表示して0に戻し、新しい店番号を覚える</li><li>金額を小計に足し、次を読む</li><li>読み終わったら、<b>最後の店の小計</b>と総合計を表示する</li></ol>
<p>4番目を忘れると、最後の店だけ小計が出ません。昔からよくある間違いです。</p>
<p class="note">データがキーの順に並んでいることが前提です。「ファイル」タブで行の順番を入れ替えて、結果がどう崩れるか見てみましょう。</p>`,
      samples: [{
        title: '見本',
        files: { 'SALES.DAT': '10100500\n10102300\n20200800\n20100200\n20304100\n30101500\n' },
        code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. BREAK1.
* レコード: 店番号2桁 商品1桁 金額5桁
ENVIRONMENT DIVISION.
INPUT-OUTPUT SECTION.
FILE-CONTROL.
    SELECT SALES-FILE ASSIGN TO "SALES.DAT"
        ORGANIZATION IS LINE SEQUENTIAL.
DATA DIVISION.
FILE SECTION.
FD  SALES-FILE.
01  SALES-REC.
    05  SL-SHOP      PIC 9(2).
    05  SL-ITEM      PIC 9(1).
    05  SL-AMOUNT    PIC 9(5).
WORKING-STORAGE SECTION.
01  WS-EOF           PIC X VALUE "N".
    88  IS-EOF       VALUE "Y".
01  WS-OLD           PIC 9(2).
01  WS-SUB           PIC 9(7) VALUE 0.
01  WS-TOTAL         PIC 9(8) VALUE 0.
01  ED-SUB           PIC Z,ZZZ,ZZ9.
01  ED-TOTAL         PIC ZZ,ZZZ,ZZ9.
PROCEDURE DIVISION.
MAIN-RTN.
    OPEN INPUT SALES-FILE.
    PERFORM READ-RTN.
    IF NOT IS-EOF
        MOVE SL-SHOP TO WS-OLD
        PERFORM PROC-RTN UNTIL IS-EOF
        PERFORM SUB-RTN
    END-IF.
    MOVE WS-TOTAL TO ED-TOTAL.
    DISPLAY "総合計   " ED-TOTAL.
    CLOSE SALES-FILE.
    STOP RUN.

READ-RTN.
    READ SALES-FILE
        AT END
            SET IS-EOF TO TRUE
    END-READ.

PROC-RTN.
    IF SL-SHOP NOT = WS-OLD
        PERFORM SUB-RTN
        MOVE SL-SHOP TO WS-OLD
    END-IF.
    ADD SL-AMOUNT TO WS-SUB WS-TOTAL.
    PERFORM READ-RTN.

SUB-RTN.
    MOVE WS-SUB TO ED-SUB.
    DISPLAY "店 " WS-OLD " 小計 " ED-SUB.
    MOVE 0 TO WS-SUB.
`,
      }],
      exercises: [{
        title: '部署ごとの人数と残業時間',
        task: `<p><code>WORK.DAT</code> は、部署コード(文字2桁)と残業時間(数字3桁)が部署順に並んだファイルです。部署ごとに、人数と残業の合計を表示してください。</p><pre>AA 02 0045
BB 01 0010
CC 03 0066</pre><p>人数は <code>PIC 9(2)</code>、合計は <code>PIC 9(4)</code> です。データが0件なら何も表示しません。</p>`,
        hint: '見本とほぼ同じ形です。小計のほかに人数も数え、SUB-RTN で両方を0に戻します。最後の部署の表示も忘れずに。',
        files: { 'WORK.DAT': 'AA020\nAA025\nBB010\nCC001\nCC030\nCC035\n' },
        starter: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1501.
ENVIRONMENT DIVISION.
INPUT-OUTPUT SECTION.
FILE-CONTROL.
    SELECT WORK-FILE ASSIGN TO "WORK.DAT"
        ORGANIZATION IS LINE SEQUENTIAL.
DATA DIVISION.
FILE SECTION.
FD  WORK-FILE.
01  WORK-REC.
    05  WK-DEPT      PIC X(2).
    05  WK-HOURS     PIC 9(3).
WORKING-STORAGE SECTION.
01  WS-EOF           PIC X VALUE "N".
01  WS-OLD           PIC X(2).
01  WS-COUNT         PIC 9(2) VALUE 0.
01  WS-SUM           PIC 9(4) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    OPEN INPUT WORK-FILE.

    CLOSE WORK-FILE.
    STOP RUN.

`,
        solution: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. EX1501.
ENVIRONMENT DIVISION.
INPUT-OUTPUT SECTION.
FILE-CONTROL.
    SELECT WORK-FILE ASSIGN TO "WORK.DAT"
        ORGANIZATION IS LINE SEQUENTIAL.
DATA DIVISION.
FILE SECTION.
FD  WORK-FILE.
01  WORK-REC.
    05  WK-DEPT      PIC X(2).
    05  WK-HOURS     PIC 9(3).
WORKING-STORAGE SECTION.
01  WS-EOF           PIC X VALUE "N".
01  WS-OLD           PIC X(2).
01  WS-COUNT         PIC 9(2) VALUE 0.
01  WS-SUM           PIC 9(4) VALUE 0.
PROCEDURE DIVISION.
MAIN-RTN.
    OPEN INPUT WORK-FILE.
    PERFORM READ-RTN.
    IF WS-EOF = "N"
        MOVE WK-DEPT TO WS-OLD
        PERFORM PROC-RTN UNTIL WS-EOF = "Y"
        PERFORM SUB-RTN
    END-IF.
    CLOSE WORK-FILE.
    STOP RUN.

READ-RTN.
    READ WORK-FILE
        AT END
            MOVE "Y" TO WS-EOF
    END-READ.

PROC-RTN.
    IF WK-DEPT NOT = WS-OLD
        PERFORM SUB-RTN
        MOVE WK-DEPT TO WS-OLD
    END-IF.
    ADD 1 TO WS-COUNT.
    ADD WK-HOURS TO WS-SUM.
    PERFORM READ-RTN.

SUB-RTN.
    DISPLAY WS-OLD " " WS-COUNT " " WS-SUM.
    MOVE 0 TO WS-COUNT WS-SUM.
`,
        tests: [
          { files: { 'WORK.DAT': 'AA020\nAA025\nBB010\nCC001\nCC030\nCC035\n' }, expect: 'AA 02 0045\nBB 01 0010\nCC 03 0066' },
          { files: { 'WORK.DAT': 'ZZ100\n' }, expect: 'ZZ 01 0100' },
          { files: { 'WORK.DAT': '' }, expect: '' },
        ],
      }],
    },
  ];

  const PLAYGROUND = {
    title: '自由に書く',
    code: C`
IDENTIFICATION DIVISION.
PROGRAM-ID. MYPROG.
DATA DIVISION.
WORKING-STORAGE SECTION.
01  WS-NAME      PIC X(10).
PROCEDURE DIVISION.
MAIN-RTN.
    DISPLAY "NAME? " WITH NO ADVANCING.
    ACCEPT WS-NAME.
    DISPLAY "HELLO, " WS-NAME.
    STOP RUN.
`,
    files: { 'DATA.TXT': 'LINE1\nLINE2\n' },
  };

  /** 早見表 [分類, [[書き方, 説明, レッスンid]]] */
  const REFERENCE = [
    ['表示と入力', [
      ['DISPLAY "文字" 項目', '並べて表示し、改行する', 'hello'],
      ['DISPLAY 項目 WITH NO ADVANCING', '改行しないで表示する', 'accept'],
      ['ACCEPT 項目', '1行入力する', 'accept'],
      ['ACCEPT 項目 FROM DATE YYYYMMDD', '今日の日付を8桁で得る(TIME なら時刻)', 'accept'],
    ]],
    ['データの定義', [
      ['01 項目 PIC X(10) VALUE "A".', '文字10桁', 'data'],
      ['01 項目 PIC S9(5)V99.', '符号つき、整数5桁、小数2桁', 'data'],
      ['01 項目 PIC ZZZ,ZZ9.', '表示用の編集項目', 'edit'],
      ['88 条件名 VALUE 1 THRU 5.', '値に名前を付ける', 'if'],
      ['05 項目 PIC 9 OCCURS 10 TIMES.', '表。項目(1) から使う', 'table'],
      ['01 別名 REDEFINES 項目.', '同じ場所を別の形で見る', 'group'],
    ]],
    ['移す・計算する', [
      ['MOVE 元 TO 先1 先2', '値を移す', 'data'],
      ['INITIALIZE 項目', '数値は0、文字は空白に戻す', 'group'],
      ['ADD 値 TO 項目', '足し込む', 'calc'],
      ['SUBTRACT 値 FROM 項目', '引く', 'calc'],
      ['MULTIPLY A BY B GIVING C', 'C = A × B', 'calc'],
      ['DIVIDE A BY B GIVING C REMAINDER D', '商をC、余りをDに入れる', 'calc'],
      ['COMPUTE C ROUNDED = A * 1.1', '式で計算し、四捨五入する', 'calc'],
    ]],
    ['流れ', [
      ['IF 条件 ... ELSE ... END-IF', '分ける', 'if'],
      ['EVALUATE 項目 WHEN 値 ... END-EVALUATE', '多くの場合に分ける', 'evaluate'],
      ['PERFORM 段落名', '段落を呼び出す', 'paragraph'],
      ['PERFORM UNTIL 条件 ... END-PERFORM', '条件が成り立つまで繰り返す', 'loop'],
      ['PERFORM VARYING I FROM 1 BY 1 UNTIL I > 5', '数えながら繰り返す', 'loop'],
      ['EXIT PERFORM', '繰り返しを抜ける(CYCLE で次の回へ)', 'loop'],
      ['STOP RUN', 'プログラムを終える', 'hello'],
    ]],
    ['文字列と表', [
      ['STRING A DELIMITED BY SPACE INTO B', 'つなぐ', 'string'],
      ['UNSTRING A DELIMITED BY "," INTO B C', '分ける', 'string'],
      ['INSPECT A TALLYING N FOR ALL "X"', '数える', 'string'],
      ['INSPECT A REPLACING ALL "X" BY "Y"', '置き換える', 'string'],
      ['項目(開始:長さ)', '一部を取り出す', 'group'],
      ['SEARCH 表 AT END ... WHEN 条件 ... END-SEARCH', '表を探す', 'table'],
    ]],
    ['ファイル', [
      ['SELECT F ASSIGN TO "名前" ORGANIZATION IS LINE SEQUENTIAL.', 'ファイルを結びつける', 'file'],
      ['OPEN INPUT F / OUTPUT F / EXTEND F', '読む/書く/追記するために開く', 'file'],
      ['READ F AT END ... END-READ', '1件読む', 'file'],
      ['WRITE レコード名 FROM 項目', '1件書く', 'file'],
      ['CLOSE F', '閉じる', 'file'],
    ]],
    ['関数', [
      ['FUNCTION TRIM(A)', '前後の空白を除く', 'string'],
      ['FUNCTION UPPER-CASE(A) / LOWER-CASE(A)', '大文字/小文字にする', 'string'],
      ['FUNCTION LENGTH(A)', '長さ', 'string'],
      ['FUNCTION MOD(A, B)', '余り', 'loop'],
      ['FUNCTION MAX(A, B) / MIN / SUM / ABS / SQRT', '最大/最小/合計/絶対値/平方根', 'calc'],
      ['FUNCTION NUMVAL(A)', '文字を数値に変える', 'string'],
    ]],
  ];

  const sameText = (a, b) => {
    const n = (s) => s.replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').trimEnd();
    return n(a) === n(b);
  };
  /** 採点。{ pass, results: [{ ok, test, out, error, fileDiff }], missing } を返す */
  function grade(ex, code) {
    const body = code.split('\n').filter((l) => l[6] !== '*').join('\n');
    const missing = (ex.must || []).filter((m) => !m.re.test(body)).map((m) => m.msg);
    const results = ex.tests.map((test) => {
      const r = root.Cobol.runAll(code, { input: test.input, files: test.files });
      let fileDiff = null;
      for (const [n, want] of Object.entries(test.expectFiles || {})) if (!sameText(r.files[n] || '', want)) fileDiff = { name: n, want, got: r.files[n] };
      return { test, out: r.out, error: r.error, warnings: r.warnings, fileDiff, ok: r.ok && sameText(r.out, test.expect) && !fileDiff };
    });
    return { pass: !missing.length && results.every((r) => r.ok), results, missing };
  }

  root.Lessons = { LESSONS, PLAYGROUND, REFERENCE, grade };
})(typeof window !== 'undefined' ? window : globalThis);
