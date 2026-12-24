// The admin password from the uzi script: status, or set with the password on stdin

import { openAccounts, ADMIN } from './accounts.js';

const db = openAccounts(process.env.UZI_DB || '/data/uzi.db');
const command = process.argv[2];

async function readPassword() {
  let raw = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    raw += chunk;
    if (raw.length > 4096) break;
  }
  return raw.replace(/^﻿/, '').replace(/\r?\n$/, '');
}

try {
  if (command === 'status') console.log(db.adminStatus());
  else if (command === 'set') {
    const r = await db.setPassword(ADMIN.name, await readPassword());
    if (r.ok) console.log('admin password set');
    else {
      console.error(`refused: ${r.reason}`);
      process.exitCode = 1;
    }
  } else {
    console.error('usage: admin.js status | set');
    process.exitCode = 2;
  }
} finally {
  db.close();
}
