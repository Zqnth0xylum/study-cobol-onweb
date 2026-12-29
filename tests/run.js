// 実行エンジンと教材の自動テスト:  node tests/run.js
require('../js/cobol.js');
require('../js/lessons.js');
const { Cobol, Lessons } = globalThis;
let ok = 0, ng = 0;
const check = (name, cond, info) => { if (cond) ok++; else { ng++; console.log('NG  ' + name + (info !== undefined ? '\n    ' + info : '')); } };

// 教材: 見本が動く / 模範解答が合格する / 最初の状態では合格しない
for (const l of Lessons.LESSONS) {
  l.samples.forEach((s, i) => {
    const r = Cobol.runAll(s.code, { input: ['50', '30', 'B02'], files: s.files });
    check(`${l.id} 見本${i + 1}`, r.ok, JSON.stringify(r.error));
    if (process.argv.includes('-v')) console.log(`== ${l.id}\n${r.out}${r.warnings.map((w) => `! ${w.line}: ${w.message}\n`).join('')}`);
  });
  l.exercises.forEach((e, i) => {
    const g = Lessons.grade(e, e.solution);
    check(`${l.id} 解答${i + 1}`, g.pass, JSON.stringify([g.missing, g.results.filter((r) => !r.ok).map((r) => [r.out, r.error, r.fileDiff])]));
    check(`${l.id} 解答${i + 1} 警告なし`, g.results.every((r) => !r.warnings.length), JSON.stringify(g.results.map((r) => r.warnings)));
    check(`${l.id} 初期状態${i + 1}は不合格`, !Lessons.grade(e, e.starter).pass);
    for (const c of [e.solution, e.starter]) check(`${l.id} 練習${i + 1} 72桁以内`, c.split('\n').every((x) => x.length <= 72));
  });
}
check('自由に書く', Cobol.runAll(Lessons.PLAYGROUND.code, { input: ['A'] }).ok);
for (const [, rows] of Lessons.REFERENCE) for (const [k, , id] of rows) check(`早見表 ${k}`, Lessons.LESSONS.some((l) => l.id === id));

// 実行エンジン
const run = (data, proc, o) => Cobol.runAll(['IDENTIFICATION DIVISION.', 'PROGRAM-ID. T.', 'DATA DIVISION.', 'WORKING-STORAGE SECTION.', ...data.split('\n'), 'PROCEDURE DIVISION.', 'MAIN-RTN.', ...proc.split('\n')].join('\n'), o);
const eq = (name, data, proc, want, o) => { const r = run(data, proc, o); const got = r.ok ? r.out.trimEnd() : 'ERR ' + r.error.line + ' ' + r.error.message; check(name, got === want, `期待 ${JSON.stringify(want)}\n    結果 ${JSON.stringify(got)}`); };
const err = (name, data, proc, re, o) => { const r = run(data, proc, o); check(name, !r.ok && re.test(r.error.message), r.ok ? r.out : r.error.message); };
const pic = (p, v, want) => { const r = run(`01 E PIC ${p}.`, `MOVE ${v} TO E. DISPLAY "[" E "]".`); check(`PIC ${p} <- ${v}`, r.out === `[${want}]\n`, r.ok ? r.out : r.error.message); };

pic('ZZZ,ZZ9', 12500, ' 12,500'); pic('***,**9', 12500, '*12,500'); pic('---,--9', 12500, ' 12,500'); pic('---,--9', -12500, '-12,500');
pic('---,--9', -5, '     -5'); pic('ZZ,ZZ9.99', 12500, '12,500.00'); pic('ZZZ', 0, '   '); pic('ZZ9.99-', '-1.5', '  1.50-'); pic('$$$,$$9.99', 1234.5, ' $1,234.50');
pic('ZZ9CR', -12, ' 12CR'); pic('ZZ9CR', 12, ' 12  '); pic('9999/99/99', 20260401, '2026/04/01'); pic('+++9', 12, ' +12'); pic('+999', -7, '-007'); pic('Z,ZZZ.ZZ', 0, '        '); pic('ZZ.99', 0.05, '  .05'); pic('**9.99', 1, '**1.00');
eq('十進の精度', '01 A PIC 9V99.', 'COMPUTE A = 0.1 + 0.2. IF A = 0.3 DISPLAY "Y" A END-IF.', 'Y0.30');
eq('負の四捨五入', '01 A PIC S99.', 'COMPUTE A ROUNDED = -2.5. DISPLAY A.', '-03');
eq('優先順位', '01 A PIC S9(4).', 'COMPUTE A = 2 + 3 * 4 ** 2 - (10 - 4) / 2. DISPLAY A.', '+0047');
eq('単項マイナス', '01 A PIC S9(4) VALUE 5.', 'COMPUTE A = - A * 2. DISPLAY A.', '-0010');
eq('SIZE ERRORで値を残す', '01 A PIC 9 VALUE 5.', 'ADD 7 TO A ON SIZE ERROR DISPLAY "OV" NOT ON SIZE ERROR DISPLAY "OK" END-ADD. DISPLAY A.', 'OV\n5');
eq('ゼロ除算', '01 A PIC 9 VALUE 5.', 'DIVIDE 0 INTO A ON SIZE ERROR DISPLAY "Z" END-DIVIDE.', 'Z');
eq('GIVING', '01 A PIC 99.\n01 B PIC 99 VALUE 7.', 'ADD 1 2 B GIVING A. DISPLAY A. SUBTRACT 3 FROM B GIVING A. DISPLAY A. ADD 1 TO B GIVING A. DISPLAY A. MULTIPLY 3 BY B. DISPLAY B.', '10\n04\n08\n21');
eq('複数の足し込み', '01 A PIC 99 VALUE 1.\n01 B PIC 99 VALUE 2.', 'ADD 1 A TO A B. DISPLAY A B.', '0304');
eq('負の余り', '01 Q PIC S99.\n01 R PIC S99.', 'DIVIDE -17 BY 5 GIVING Q REMAINDER R. DISPLAY Q R.', '-03-02');
eq('省略形の条件', '01 A PIC 9 VALUE 5.', 'IF A = 1 OR 5 DISPLAY 1 END-IF. IF A > 1 AND < 9 DISPLAY 2 END-IF. IF NOT (A = 5) DISPLAY 3 END-IF. IF (A + 1) * 2 = 12 DISPLAY 4 END-IF. IF A NOT = 1 AND 2 DISPLAY 5 END-IF. IF A IS NOT LESS THAN 5 DISPLAY 6 END-IF.', '1\n2\n4\n5\n6');
eq('NUMERIC', '01 A PIC X(3) VALUE "12".\n01 B PIC X(3) VALUE "123".', 'IF A NOT NUMERIC DISPLAY "N" END-IF. IF B IS NUMERIC DISPLAY "Y" END-IF.', 'N\nY');
eq('文字の比較は空白を補う', '01 A PIC X(5) VALUE "AB".', 'IF A = "AB" DISPLAY "Y" END-IF. IF A < "AC" DISPLAY "L" END-IF. IF A NOT = SPACE DISPLAY "S" END-IF.', 'Y\nL\nS');
eq('88と SET', '01 A PIC X VALUE "N".\n  88 Y VALUE "Y".', 'SET Y TO TRUE. IF Y DISPLAY A END-IF.', 'Y');
eq('TEST AFTER', '01 I PIC 99 VALUE 9.', 'PERFORM WITH TEST AFTER UNTIL I > 5 DISPLAY "X" END-PERFORM.', 'X');
eq('VARYING AFTER', '01 I PIC 9.\n01 J PIC 9.', 'PERFORM P1 VARYING I FROM 1 BY 1 UNTIL I > 2 AFTER J FROM 1 BY 1 UNTIL J > 2. STOP RUN.\nP1. DISPLAY I J " " NO ADVANCING.', '11 12 21 22');
eq('EXIT PERFORM', '01 I PIC 99.', 'PERFORM VARYING I FROM 1 BY 1 UNTIL I > 9 IF I = 2 EXIT PERFORM CYCLE END-IF IF I = 4 EXIT PERFORM END-IF DISPLAY I END-PERFORM.', '01\n03');
eq('項目の回数', '01 I PIC 99 VALUE 2.', 'PERFORM I TIMES DISPLAY "A" END-PERFORM. PERFORM P1 I TIMES. STOP RUN.\nP1. DISPLAY "B".', 'A\nA\nB\nB');
eq('GO TO と THRU', '01 I PIC 9 VALUE 0.', 'PERFORM P1 THRU P2. DISPLAY "E". STOP RUN.\nP1. ADD 1 TO I. IF I < 3 GO TO P1. GO TO P2.\nPX. DISPLAY "NO".\nP2. DISPLAY I.', '3\nE');
eq('SECTION', '01 I PIC 9.', 'PERFORM S1. STOP RUN.\nS1 SECTION.\nA1. DISPLAY "1". EXIT SECTION.\nA2. DISPLAY "2".\nS2 SECTION.\nB1. DISPLAY "3".', '1');
eq('2次元の表', '01 T.\n 03 R OCCURS 2.\n  05 C PIC 9 OCCURS 3 VALUE 7.\n01 I PIC 9 VALUE 1.', 'MOVE 1 TO C(1 1) MOVE 2 TO C(I + 1, 3). DISPLAY T. DISPLAY R(2).', '177772\n772');
eq('修飾', '01 A.\n 05 X1 PIC 9 VALUE 1.\n01 B.\n 05 X1 PIC 9 VALUE 2.', 'DISPLAY X1 OF A X1 IN B.', '12');
eq('負数の集団と再定義', '01 A PIC S999 VALUE -123.\n01 B REDEFINES A PIC X(3).', 'DISPLAY A " " B.', '-123 12s');
eq('部分参照への代入', '01 A PIC X(5) VALUE "ABCDE".', 'MOVE "ZZ" TO A(2:2). DISPLAY A. DISPLAY A(4:).', 'AZZDE\nDE');
eq('INSPECT', '01 A PIC X(8) VALUE "00120300".\n01 N PIC 99 VALUE 0.', 'INSPECT A TALLYING N FOR LEADING "0". DISPLAY N. INSPECT A REPLACING LEADING "0" BY SPACE. DISPLAY A. INSPECT A CONVERTING "123" TO "ABC". DISPLAY A.', '02\n  120300\n  AB0C00');
eq('STRINGのPOINTER', '01 A PIC X(6) VALUE "------".\n01 P PIC 99 VALUE 2.', 'STRING "AB" "C" DELIMITED BY SIZE INTO A POINTER P. DISPLAY A P.', '-ABC--05');
eq('UNSTRINGの補助', '01 A PIC X(9) VALUE "AA,,B;C".\n01 X PIC X(3).\n01 Y PIC X(3).\n01 Z PIC X(3).\n01 N PIC 9 VALUE 0.\n01 D PIC X.', 'UNSTRING A DELIMITED BY ALL "," OR ";" INTO X DELIMITER IN D Y Z TALLYING IN N. DISPLAY X Y Z N D.', 'AA B  C  3,');
eq('SEARCH ALL', '01 T.\n 05 E PIC 99 OCCURS 3 ASCENDING KEY E INDEXED BY X.', 'MOVE "102030" TO T. SEARCH ALL E WHEN E(X) = 30 DISPLAY "F" END-SEARCH. SET X TO 2. SET X UP BY 1. DISPLAY E(X).', 'F\n30');
eq('EVALUATE 値と範囲', '01 A PIC 9 VALUE 4.', 'EVALUATE A WHEN 1 WHEN 2 DISPLAY "a" WHEN 3 THRU 5 DISPLAY "b" WHEN OTHER DISPLAY "c" END-EVALUATE.', 'b');
eq('de-edit', '01 E PIC Z,ZZ9-.\n01 N PIC S9(5).', 'MOVE -1234 TO E. MOVE E TO N. DISPLAY N.', '-01234');
eq('関数', '01 A PIC X(6) VALUE " ab ".', 'DISPLAY "[" FUNCTION TRIM(A) "]" FUNCTION UPPER-CASE(A) FUNCTION LENGTH(A) " " FUNCTION MAX(1, 9, 3) " " FUNCTION MOD(-7, 3) " " FUNCTION SQRT(16).', '[ab] AB   6 9 2 4');
eq('日本語のデータ名', '01 金額 PIC 9(3) VALUE 5.', 'ADD 1 TO 金額. DISPLAY 金額.', '006');
eq('日付', '01 D PIC 9(8).', 'ACCEPT D FROM DATE YYYYMMDD. DISPLAY D.', '20260102', { now: () => new Date(2026, 0, 2) });

err('つづり', '01 A PIC 9.', 'DISPLEY "A".', /DISPLAY/);
err('続きの行のつづり', '01 A PIC 9.', 'DISPLAY A\nDISPLEY A.', /DISPLAY/);
err('未定義', '01 WS-COUNT PIC 9.', 'ADD 1 TO WS-COUMT.', /WS-COUNT/);
err('全角スペース', '01 A PIC 9.', 'DISPLAY　"A".', /全角スペース/);
err('ピリオドなし', '01 A PIC 9', 'DISPLAY A.', /ピリオド/);
err('END-PERFORMなし', '01 A PIC 9.', 'PERFORM 3 TIMES DISPLAY "A".', /END-PERFORM/);
err('添字の範囲', '01 T.\n 05 E PIC 9 OCCURS 3.\n01 I PIC 9 VALUE 4.', 'DISPLAY E(I).', /1〜3/);
err('添字なし', '01 T.\n 05 E PIC 9 OCCURS 3.', 'DISPLAY E.', /添字/);
err('無限ループ', '01 I PIC 9.', 'PERFORM VARYING I FROM 1 BY 1 UNTIL I > 9 CONTINUE END-PERFORM.', /終わりません/);
err('段落なし', '01 I PIC 9.', 'PERFORM SUB-RTN.\nSUB-RTM. DISPLAY "A".', /SUB-RTM/);
err('文字で計算', '01 A PIC X.', 'ADD 1 TO A.', /数値/);
err('自己再帰', '01 A PIC X.', 'PERFORM MAIN-RTN.', /自分自身/);
err('余分なEND-IF', '01 A PIC 9.', 'IF A = 1 DISPLAY "A". END-IF.', /ピリオド/);
check('自由形式', Cobol.runAll('identification division.\nprogram-id. f.\nprocedure division.\ndisplay "a".\n*> comment\nstop run.').out === 'a\n');
check('1〜6桁目のエラー', /1〜6桁目/.test(Cobol.runAll('       IDENTIFICATION DIVISION.\n       PROGRAM-ID. F.\n   PROCEDURE DIVISION.\n').error.message));
check('73桁目の警告', Cobol.runAll('       IDENTIFICATION DIVISION.\n       PROGRAM-ID. F.\n       PROCEDURE DIVISION.\n' + '           DISPLAY "A".'.padEnd(72) + 'ZZZ\n').warnings.length === 1);

console.log(`${ok} 件成功、${ng} 件失敗`);
process.exitCode = ng ? 1 : 0;
