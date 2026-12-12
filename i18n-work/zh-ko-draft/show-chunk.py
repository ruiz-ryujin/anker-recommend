# 翻訳用にチャンクの原文を見やすく出す: python3 scripts/show-chunk.py <chunk番号> [件数=130]
import json, sys
s = json.load(open('i18n-work/strings.json'))
k = int(sys.argv[1]); size = int(sys.argv[2]) if len(sys.argv) > 2 else 130
last = None
for x in s[k*size:(k+1)*size]:
    ctx = x['ctx']
    head = ctx.rsplit(' ', 1)[0] if ctx.startswith('p:') else ctx.split(':')[0]
    if ctx.startswith('why:'): head = 'why:' + ctx.split(':')[1].split('.')[0]
    if head != last: print(f'## {head}'); last = head
    tail = ctx.rsplit(' ', 1)[1] if ctx.startswith('p:') else ''
    print(f"{x['id']}\t{tail}\t{x['ja']}")
