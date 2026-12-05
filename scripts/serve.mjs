#!/usr/bin/env node
// A static server for the kit's folder, for demo.html: node scripts/serve.mjs [port]
import { serve } from './chrome.mjs';
const server = await serve(+process.argv[2] || 5460, { index: 'demo.html' });
console.log(`http://127.0.0.1:${server.address().port}/`);
