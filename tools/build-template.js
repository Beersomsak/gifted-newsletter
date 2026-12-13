'use strict';
const fs = require('node:fs');
const path = require('node:path');
const src = path.join(__dirname, '..', 'assets', 'template.png');
const out = path.join(__dirname, '..', 'js', 'template.js');
const url = 'data:image/png;base64,' + fs.readFileSync(src).toString('base64');
fs.writeFileSync(out, "window.NL = window.NL || {};\nwindow.NL.TEMPLATE_DATA_URL = '" + url + "';\n");
console.log(out, fs.statSync(out).size);
