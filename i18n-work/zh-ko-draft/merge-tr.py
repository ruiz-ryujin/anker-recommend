# 翻訳チャンクをまとめて、アプリが読む辞書（日本語の原文 → 訳）を作る: src/i18n/data/{en,zh,ko}.json
import json, glob
src = {x['id']: x['ja'] for x in json.load(open('i18n-work/strings.json'))}
out = {'en': {}, 'zh': {}, 'ko': {}}
for f in sorted(glob.glob('i18n-work/tr/chunk-*.json')):
    for k, v in json.load(open(f)).items():
        for lang, t in zip(('en', 'zh', 'ko'), v): out[lang][src[k]] = t
for lang, d in out.items():
    json.dump(d, open(f'src/i18n/data/{lang}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(lang, len(d))
