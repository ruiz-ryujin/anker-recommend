# 既存チャンクの訳を直す: python3 scripts/patch-tr.py '<json {id: {lang_index: text}}>'
import json, glob, sys
fix = json.loads(sys.argv[1])
for f in sorted(glob.glob('i18n-work/tr/chunk-*.json')):
    d = json.load(open(f)); ch = False
    for k, v in fix.items():
        if k in d:
            for i, t in v.items(): d[k][int(i)] = t
            ch = True
    if ch: json.dump(d, open(f, 'w'), ensure_ascii=False, indent=0)
