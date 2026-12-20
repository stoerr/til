# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A Jekyll-based "Today I learned" knowledge base: small Markdown notes grouped in topic directories, published at https://til.stoerr.net/. There is no application code, no build step for the notes themselves, no test suite and no linter.

## Commands

- Preview the site locally: `bundle exec jekyll serve` (Ruby gems from `Gemfile`, Jekyll 4.3.x).
- Regenerate the index on `index.md` (below `<!-- index start -->`): `bin/updateindex.sh`. It calls `bin/deleteafterindexstart.sh` to truncate, then `bin/makeindex.sh` to append the new list. Run from the repo root.
- Regenerate `sitemap.xml`: `bin/generate_sitemap.sh`.
- Add "Created ..., last change ..." line (line 2 of every note) from git history: `bin/updatetimes.sh`. Only run it when you intend to rewrite that header line in all notes.
- Rebuild the LLM search DB: `bin/llmupdatedb.sh` (needs the `llm` CLI; setup in `bin/llminit.sh`). `bin/tilsearch "<query>"` queries it.
- Tests and lint: none exist.

## Branches and publishing

- Work on `develop`. The GitHub workflow `.github/workflows/updateindex.yml` runs on every push to `develop`: it merges `develop` into `master` (`-X theirs`), regenerates `index.md`, `sitemap.xml` and the note time headers, and commits/pushes to `master`. Do not hand-edit generated content on `master`, and do not expect `index.md` changes committed on `develop` to be the final word.
- `db/embeddings.json` is generated from `db/llmsearch.db` (via `bin/llmupdatedb.sh` and `sqlite-utils`). `*.db` is gitignored.

## Structure and conventions

- Each note is a Markdown file in a topic directory (`AdobeAEM/`, `Misc/`, `LLM/`, `Javascript/`, ...). Line 1 is `# Title`; the title becomes the link text in the generated index.
- Index entries are ordered by the date of the last content change, which is taken from git history (`makeindex.sh` follows renames with `--follow`). New notes need to be committed to appear with a correct date.
- A top-level directory appears in the index only if it contains at least one `*.md` file.
- Files whose names start with `hpsx` (e.g. `hpsxTILPlanned.md`, `hpsx*.md`) are personal/planning notes: `generate_sitemap.sh` skips them.
- `README.md` is excluded from the sitemap. `search.md` holds the Google CSE and embedding search UI; `assets/js/search.js` loads `db/embeddings.json` in the browser.
- Jekyll config is in `_config.yml`, layouts in `_layouts/` and `_includes/`, styling in `assets/css/style.scss`.
- Notes are mostly German or English; match the language of the note you are editing.
- The `Misc/Referenzen.md` file currently has uncommitted changes in the working tree; do not overwrite them without asking.
