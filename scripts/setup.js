import { constants, copyFileSync } from 'node:fs';

const target = 'tgcloud/lib/config.js';
try {
  copyFileSync('config.example.js', target, constants.COPYFILE_EXCL);
  console.log(`Created ${target}. Add your Telegram ID to ownerIds, then run: npm run check`);
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log(`${target} already exists, nothing changed.`);
}
