#!/usr/bin/env node
/* Regenerates repos-data.js: a snapshot of the public GitHub repositories.
 *
 * The Projects section fetches the GitHub API live when the site is served
 * over http(s). This snapshot is the fallback used when index.html is opened
 * directly (file://), where browsers block cross-origin fetch.
 *
 * Usage:  node scripts/update-repos.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const GITHUB_USER = 'sivanesh-dev';
const API_URL = 'https://api.github.com/users/' + GITHUB_USER +
    '/repos?per_page=100&sort=pushed';
const OUTPUT = path.join(__dirname, '..', 'repos-data.js');
const FIELDS = [
    'name', 'html_url', 'description', 'fork',
    'language', 'stargazers_count', 'pushed_at', 'updated_at'
];

async function main() {
    console.log('Fetching repositories for ' + GITHUB_USER + '...');
    const res = await fetch(API_URL, {
        headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': GITHUB_USER + '-portfolio-updater'
        }
    });

    if (!res.ok) {
        throw new Error('GitHub API responded with HTTP ' + res.status +
            (res.status === 403 ? ' (rate limit? try again later)' : ''));
    }

    const repos = await res.json();
    if (!Array.isArray(repos)) {
        throw new Error('Unexpected response from GitHub API');
    }

    const data = repos.map(function (repo) {
        const item = {};
        FIELDS.forEach(function (field) { item[field] = repo[field]; });
        return item;
    });

    const header = '/* Snapshot of public GitHub repositories for @' + GITHUB_USER + '.\n' +
        ' * Used as an offline/file:// fallback so the Projects section also works\n' +
        ' * when index.html is opened directly instead of through a web server.\n' +
        ' * Regenerate with: node scripts/update-repos.js\n' +
        ' */\n';

    fs.writeFileSync(OUTPUT,
        header + 'window.__REPOS__ = ' + JSON.stringify(data, null, 2) + ';\n');

    console.log('Updated ' + OUTPUT + ' with ' + data.length + ' repositories.');
}

main().catch(function (err) {
    console.error('Failed to update repos snapshot:', err.message);
    process.exit(1);
});
