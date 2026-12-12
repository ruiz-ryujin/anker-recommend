# 翻訳チャンクの点検：JSONの形・id・3言語そろい・数字（数値・型番の数字）が原文と同じか・英数字の語（USB-C・IP68など）が残っているか
# 使い方: python3 scripts/check-tr.py   （未翻訳の件数と、怪しい所を出す）
import json, glob, re, unicodedata, sys
src = {x['id']: x['ja'] for x in json.load(open('i18n-work/strings.json'))}
tr = {}
bad = 0
for f in sorted(glob.glob('i18n-work/tr/chunk-*.json')):
    d = json.load(open(f))
    for k, v in d.items():
        if k not in src: print(f'{f}: 未知のid {k}'); bad += 1; continue
        if not (isinstance(v, list) and len(v) == 3 and all(isinstance(x, str) and x.strip() for x in v)):
            print(f'{f}: {k} 形が違う {v}'); bad += 1; continue
        if k in tr: print(f'{f}: {k} 重複'); bad += 1
        tr[k] = v
def nums(s):
    s = unicodedata.normalize('NFKC', s).replace(',', '')
    return sorted(re.findall(r'\d+(?:\.\d+)?', s))
def words(s):
    s = unicodedata.normalize('NFKC', s)
    return set(w for w in re.findall(r'[A-Za-z][A-Za-z0-9.\-]*[A-Za-z0-9]', s) if len(w) >= 2 and w not in GENERIC)
GENERIC = {'in-1', 'OK'}
# 「1万円台」→「10,000-yen」のように、意味は同じで数字の書き方だけ違うと確認済みのもの
NUM_OK = {'s0962', 's1317', 's1338', 's1340'}  # 1万円台・10万円・単4形（=AAA）
for k, (en, zh, ko) in tr.items():
    ja = src[k]
    for lang, t in (('en', en), ('zh', zh), ('ko', ko)):
        if nums(t) != nums(ja) and k not in NUM_OK:
            print(f'数字 {k} [{lang}] {ja} → {t}  ({nums(ja)} vs {nums(t)})'); bad += 1
        miss = [w for w in words(ja) if w not in unicodedata.normalize('NFKC', t)]
        if miss: print(f'英数語 {k} [{lang}] 欠け {miss}: {ja} → {t}'); bad += 1
        if lang != 'ja' and re.search(r'[぀-ヿ]', t): print(f'かな残り {k} [{lang}] {t}'); bad += 1
    if re.search(r'[一-鿿]', en): print(f'漢字残り {k} [en] {en}'); bad += 1
print(f'翻訳済み {len(tr)}/{len(src)}  要確認 {bad}')
