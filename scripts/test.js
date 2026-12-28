// Runs Vitest. On Windows a lower-case drive letter in the working directory (as VS Code sets it)
// makes Vitest load itself twice and fail with "failed to find the runner".
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..').replace(/^[a-z]:/, d => d.toUpperCase());
const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');
const { status } = spawnSync(process.execPath, [vitest, 'run', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
