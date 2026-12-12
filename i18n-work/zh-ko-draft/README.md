# 中国語・韓国語の下訳（後回し分の材料）
2026-12-12、同じ指示で同時に動いていたもう1つの実行（PID 1833）が作った訳。今回の公開（日本語／English）には使っていない。
- dict/{en,zh,ko}.json … 日本語の原文 → 訳 のフラットな辞書（各1646件）。zh は簡体字（zh-Hans）、大陸の用語（移动电源・降噪・笔记本电脑）、「・」→「、」。
- strings.json と tr/chunk-*.json … 原文の一覧と、チャンクごとの訳（[en, zh, ko]）。
- check-tr.py … 数字・英字の型番が原文と同じかの確認（作った側の報告では問題0件）。
- sources.ts / extract.test.ts.txt … 原文を集めるコード（元の置き場所は src/i18n/、scripts/）。

## 足す時の手順（今の仕組みに合わせる）
1. src/i18n/locales.ts の LOCALES に zh / ko を1行ずつ足す（コメントに書いてある形）。
2. dict/zh.json → src/i18n/zh/data/catalog.json、dict/ko.json → src/i18n/ko/data/catalog.json に置く。
3. src/i18n/zh/ui.ts・phrases.ts を en と同じ形で作る（画面の文言と、数字が入る文：予算・安め・1位との違い・比べた中で・価格帯）。ko も同じ。
4. tests/i18n.test.ts の英語の検査を zh・ko にも回す（未訳0・日本語の文字が残らない・数字と型番が原文どおり）。中国語は漢字を使うので「日本語の文字が残らない」の検査は仮名だけにする。
5. 言語が3つ以上になると、言語切り替えボタンは自動で選択リストに変わる（src/components/LangSwitch.tsx）。
