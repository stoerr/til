#!/usr/bin/env bash
echo update database for bin/tilsearch
echo large language model based search
progfile=$0
if test -L "$progfile"; then
  progfile=$(readlink "$progfile")
fi
progdir=$(dirname "$progfile")/..
cd $progdir || exit 3

STORE="--store"
# STORE=""
#MODEL="minilm"
MODEL="3-large"

# Only embed new or changed files (llm itself would re-embed everything and cost money):
# compare md5 of the file content with the content_hash stored by llm, remove entries of deleted files.
# If you change MODEL, delete db/llmsearch.db to re-embed everything.
python3 - <<'PYEOF' | llm embed-multi til - --format nl -d db/llmsearch.db -m $MODEL $STORE
import hashlib, json, pathlib, sqlite3, sys

stored = {}
db = None
if pathlib.Path('db/llmsearch.db').exists():
    db = sqlite3.connect('db/llmsearch.db')
    try:
        stored = {id: bytes(h) for id, h in db.execute(
            "select id, content_hash from embeddings where collection_id = (select id from collections where name = 'til')")}
    except sqlite3.OperationalError:
        stored = {}

current = set()
for path in sorted(pathlib.Path('.').glob('**/*.md')):
    id = str(path)
    try:
        content = path.read_text(encoding='utf-8')
    except (UnicodeDecodeError, OSError):
        continue
    current.add(id)
    if stored.get(id) != hashlib.md5(content.encode('utf-8')).digest():
        print(json.dumps({'id': id, 'content': content}))

removed = set(stored) - current
if db is not None and removed:
    with db:
        db.executemany("delete from embeddings where id = ? and collection_id = (select id from collections where name = 'til')",
                       [(id,) for id in removed])
    print('removed from index: ' + ', '.join(sorted(removed)), file=sys.stderr)
PYEOF
# llm embed-multi til -d db/llmsearch.db -m $MODEL $STORE --files . '**/src/**/*.java'
# llm embed-multi til -d db/llmsearch.db -m $MODEL $STORE --files . '**/src/**/*.js'
# llm embed-multi til -d db/llmsearch.db -m $MODEL $STORE --files . '**/src/**/*.html'
