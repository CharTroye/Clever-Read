"""Build compact local English-Chinese lookup shards from ECDICT's ecdict.csv."""
import csv
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys

source = Path(sys.argv[1])
destination = Path(__file__).resolve().parents[1] / 'public/vendor/ecdict'
destination.mkdir(exist_ok=True)
print("ecdict.csv SHA-256", hashlib.sha256(source.read_bytes()).hexdigest())
lexicon = {}
forms = {}
with source.open(encoding='utf-8-sig', newline='') as f:
    for row in csv.DictReader(f):
        word = row['word'].strip()
        key = word.lower().replace('’', "'")
        if not re.fullmatch(r"[a-z][a-z' .-]{0,71}", key):
            continue
        if key in lexicon and word != key:
            continue
        senses = [line.strip() for line in row['translation'].split(r'\n') if line.strip()]
        # Prefer general senses to specialist glosses and scraped web suggestions.
        general = [line for line in senses if not line.startswith(('[', '【'))]
        meaning = '\n'.join(general or senses[:1])[:650]
        if not meaning:
            continue
        exchange = dict(part.split(':', 1) for part in row['exchange'].split('/') if ':' in part)
        lemma = exchange.get('0', '').lower()
        if key != word and not row['tag'] and not row['phonetic'] and not lemma and not general:
            continue
        lexicon[key] = [meaning, lemma if lemma != key else '']
        if not lemma:
            for flag in 'pdi3srt':
                variant = exchange.get(flag, '').lower()
                if variant and variant != key and re.fullmatch('[a-z-]+', variant):
                    forms.setdefault(variant, key)

for variant, key in forms.items():
    if variant not in lexicon:
        lexicon[variant] = ['', key]
shards = {}
for key, (sense, lemma) in sorted(lexicon.items()):
    if lemma in lexicon:
        sense = '\n'.join(line for line in sense.splitlines()
                          if not re.search('的(过去|现在分|复数|第三人称|比较级|最高级)', line))
    if lemma not in lexicon:
        lemma = ''
    if not sense and not lemma:
        continue
    shards.setdefault(key[0], {})[key] = [sense, lemma] if lemma else sense
for name, entries in shards.items():
    data = json.dumps(entries, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    (destination / (name + '.gz')).write_bytes(gzip.compress(data, compresslevel=6, mtime=0))
print(sum(len(shard) for shard in shards.values()), 'entries')
