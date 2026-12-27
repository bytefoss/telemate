import { existsSync } from 'node:fs';

if (!existsSync('tgcloud/lib/config.js')) {
  console.error('tgcloud/lib/config.js is missing. Run: npm run setup');
  process.exit(1);
}
const { configProblems } = await import('../tgcloud/lib/settings/validate.js');
const problems = configProblems();
for (const problem of problems) console.error(`config.js: ${problem}`);
if (problems.length) process.exit(1);
console.log('config.js is valid.');
