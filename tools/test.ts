// npm test → type check, unit tests, then the end-to-end run at three phone sizes.
// Needs the dev server on :5440 (npm run dev). Stops at the first failure.
import { execFileSync } from 'node:child_process';

const run = (label: string, cmd: string, args: string[]) => {
  process.stdout.write(`${label} … `);
  try {
    execFileSync(cmd, args, { stdio: 'pipe' });
    console.log('ok');
  } catch (e) {
    const err = e as { stdout?: Buffer; stderr?: Buffer };
    console.log('FAIL');
    console.log(String(err.stdout ?? '') + String(err.stderr ?? ''));
    process.exit(1);
  }
};

run('tsc', 'npx', ['tsc', '--noEmit']);
run('unit tests', 'node', ['--test', 'tests/']);
const base = process.argv[2] ?? 'http://127.0.0.1:5440/';
for (const [w, h] of [[390, 844], [375, 667], [430, 932]]) run(`e2e ${w}x${h}`, 'node', ['tools/e2e.ts', String(w), String(h), base]);
console.log('ALL OK');
