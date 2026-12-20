#!/bin/bash
# Deletes in a file everything after <!-- index start -->

# abort if $1 is not a file
if [ ! -f "$1" ]; then
  echo "File $1 not found"
  exit 1
fi

tmp=$(mktemp) || exit 2
awk '
  /<!-- index start -->/ && !done { print; print ""; done = 1; skip = 1 }
  !skip { print }
' "$1" > "$tmp" && cat "$tmp" > "$1"
rm -f "$tmp"
