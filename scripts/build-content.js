#!/usr/bin/env node
/* Generates data/content.js from data/content.json.
 *
 * content.js is the offline/file:// fallback for the portfolio and is also
 * written by the admin page on every save. Run this after editing the JSON
 * by hand:  node scripts/build-content.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const jsonPath = path.join(root, 'data', 'content.json');
const jsPath = path.join(root, 'data', 'content.js');

const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

const output = '/* Auto-generated from data/content.json — do not edit by hand. */\n' +
    'window.__CONTENT__ = ' + JSON.stringify(data, null, 2) + ';\n';

fs.writeFileSync(jsPath, output);
console.log('Wrote ' + jsPath);
