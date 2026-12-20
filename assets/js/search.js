console.log("SearchImpl.js loaded");

let embeddings = [];
let embeddingsPromise = null;
let searchCounter = 0; // to ignore results of outdated searches
const queryEmbeddingCache = new Map(); // avoids paying for the same query again on back / forward

// Fetch the embeddings on page load
window.addEventListener('load', () => {
    embeddingsPromise = loadEmbeddings();
    embeddingsPromise.catch(() => {}); // errors are reported when a search is triggered

    // restore the search from the URL (?q=...). Do not prompt for an API key on page load, though.
    const query = new URLSearchParams(location.search).get('q');
    if (query) {
        document.getElementById('search').value = query;
        history.replaceState({q: query}, '', location.href);
        if (hasApiKey()) runSearch(query);
    }
});

// browser back / forward: show the state belonging to the history entry
window.addEventListener('popstate', event => {
    const query = new URLSearchParams(location.search).get('q') || '';
    document.getElementById('search').value = query;
    if (query) {
        runSearch(query);
    } else {
        searchCounter++;
        document.getElementById('search-result').innerHTML = '';
    }
});

function hasApiKey() {
    const apiKey = localStorage.getItem('openai_api_key');
    return !!apiKey && apiKey.startsWith('sk-');
}

async function loadEmbeddings() {
    const nocache = Math.floor(new Date().getTime() / 86400000);
    const embeddingsResponse = await fetch('/db/embeddings.json?nocache=' + nocache);
    if (!embeddingsResponse.ok) {
        throw new Error('Could not load the search index (HTTP ' + embeddingsResponse.status + ')');
    }
    embeddings = await embeddingsResponse.json();

    // Decode base64 embeddings
    embeddings.forEach(embedding => {
        embedding.embedding = decodeBase64(embedding.embedding.encoded);
    });
}

document.getElementById('searchButton').addEventListener('click', triggerSearch);
document.getElementById('search').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
        triggerSearch(event);
    }
});

function triggerSearch(event) {
    const query = document.getElementById('search').value.trim();
    if (!query) return;

    // make the search a history entry so that back / forward switch between searches
    const url = new URL(location.href);
    if (url.searchParams.get('q') !== query) {
        url.searchParams.set('q', query);
        history.pushState({q: query}, '', url);
    }
    return runSearch(query);
}

async function runSearch(query) {
    const thisSearch = ++searchCounter;
    try {
        showMessage('Searching ...');

        // Make sure the search index is loaded
        if (!embeddingsPromise) embeddingsPromise = loadEmbeddings();
        await embeddingsPromise;

        // Get the embedding of the search query
        let queryEmbedding = queryEmbeddingCache.get(query);
        if (!queryEmbedding) {
            queryEmbedding = await getQueryEmbedding(query);
            if (queryEmbedding) queryEmbeddingCache.set(query, queryEmbedding);
        }
        if (thisSearch !== searchCounter) return; // a newer search or history navigation took over
        if (!queryEmbedding) {
            showMessage('Search cancelled: an OpenAI API key is needed.');
            return;
        }

        // Calculate cosine similarity
        const results = embeddings.map(embedding => {
            return {
                id: embedding.id,
                content: embedding.content,
                similarity: cosineSimilarity(queryEmbedding, embedding.embedding)
            };
        });

        // Sort results by similarity
        results.sort((a, b) => b.similarity - a.similarity);

        displayResults(results.slice(0, 25));
    } catch (error) {
        console.error(error);
        if (thisSearch !== searchCounter) return;
        embeddingsPromise = embeddings.length ? embeddingsPromise : null; // retry loading next time
        showMessage('Search failed: ' + error.message);
    }
}

async function getQueryEmbedding(query) {
    let apiKey = localStorage.getItem('openai_api_key');
    if (!apiKey || !apiKey.startsWith('sk-')) {
        apiKey = prompt('Please enter your OpenAI API key:');
        if (!apiKey) return undefined;
        apiKey = apiKey.trim();
    }

    const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        // CAUTION: model has to be consistent with bin/llmupdatedb.sh
        body: JSON.stringify({
            input: query,
            model: 'text-embedding-3-large',
            encoding_format: 'base64'
        })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.data || !data.data[0]) {
        if (response.status === 401) {
            localStorage.removeItem('openai_api_key'); // invalid key - ask again next time
        }
        const detail = data.error && data.error.message ? data.error.message : 'HTTP ' + response.status;
        throw new Error('OpenAI request failed: ' + detail);
    }
    // only remember keys that worked
    localStorage.setItem('openai_api_key', apiKey);
    return decodeBase64(data.data[0].embedding);
}

function decodeBase64(base64) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    const floats = new Float32Array(bytes.buffer);
    return Array.from(floats);
}

function cosineSimilarity(vecA, vecB) {
    const dotProduct = vecA.reduce((sum, a, idx) => sum + a * vecB[idx], 0);
    const magnitudeA = Math.sqrt(vecA.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(vecB.reduce((sum, val) => sum + val * val, 0));
    return dotProduct / (magnitudeA * magnitudeB);
}

function showMessage(text) {
    const linksContainer = document.getElementById('search-result');
    linksContainer.innerHTML = '';
    const li = document.createElement('li');
    li.textContent = text;
    linksContainer.appendChild(li);
}

function displayResults(results) {
    const linksContainer = document.getElementById('search-result');
    linksContainer.innerHTML = '';

    results.forEach(link => {
        const linkDescrUrl = link.id.replace(/\.md$/, '.html');
        const linkElement = document.createElement('li');
        linkElement.classList.add('linkDisplay');
        let title = link?.content?.split('\n')[0] || linkDescrUrl;
        // remove a '# ' prefix if present
        title = title.replace(/^#+ +/, '');
        const anchor = document.createElement('a');
        anchor.href = '/' + linkDescrUrl;
        anchor.textContent = `${title} (${Math.round(link.similarity * 100)} %)`;
        linkElement.appendChild(anchor);
        linksContainer.appendChild(linkElement);
    });
    linksContainer.scrollIntoView();
}

console.log("SearchImpl.js done");
