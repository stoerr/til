#!/bin/bash

# Start the sitemap.xml file
echo '<?xml version="1.0" encoding="UTF-8"?>' > sitemap.xml
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' >> sitemap.xml

# For each .md file in the repository
while IFS= read -r file; do
    # If file name starts with hpsx (personal notes) or is CLAUDE.md, skip it
    if [[ $(basename "$file") == hpsx* || $file == "./CLAUDE.md" ]]; then
        continue
    fi

    # Skip pages that are marked noindex in their front matter
    if head -n 5 "$file" | grep -qE '^noindex: *true'; then
        continue
    fi

    # Get the last commit date for the file
    last_commit_date=$(git log -1 --format=%cd --date=format:'%Y-%m-%d' -- "$file")
    
    # Convert the .md file path to .html
    html_path="${file%.md}.html"

    # Remove the leading ./
    html_path="${html_path#./}"

    # Ignore README.md
    if [ "$html_path" == "README.html" ]; then
        continue
    fi

    # If it's index.md then set html_path to "" since that's just the root.
    if [ "$html_path" == "index.html" ]; then
        html_path=""
    fi

    # Append the entry to the sitemap.xml
echo "  <url>" >> sitemap.xml
echo "    <loc>https://til.stoerr.net/$html_path</loc>" >> sitemap.xml
echo "    <lastmod>$last_commit_date</lastmod>" >> sitemap.xml
echo "  </url>" >> sitemap.xml
done < <(find . -type f -name "*.md" | sort)

# Close the sitemap.xml file
echo '</urlset>' >> sitemap.xml
