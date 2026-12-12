# 中国語訳の「・」（日本語の中黒）を「、」に置き換える（簡体字の表記に合わせる）
import json, glob
for f in sorted(glob.glob('i18n-work/tr/chunk-*.json')):
    d = json.load(open(f)); ch = False
    for v in d.values():
        if '・' in v[1]: v[1] = v[1].replace('・', '、'); ch = True
    if ch: json.dump(d, open(f, 'w'), ensure_ascii=False, indent=0)
