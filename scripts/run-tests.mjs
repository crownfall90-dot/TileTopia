import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const mode = process.argv[2] || 'unit';
const dir = 'tests';
const files = readdirSync(dir)
  .filter(f => f.endsWith('.test.cjs') && f !== 'agent-mailbox-relay.test.cjs')
  .sort();

const isE2e = f => /playwright|chromium/.test(readFileSync(join(dir, f), 'utf8'));
const selected = files.filter(f => (mode === 'e2e' ? isE2e(f) : !isE2e(f))).map(f => join(dir, f));

if (!selected.length) {
  console.error(`No tests matched mode=${mode}`);
  process.exit(1);
}

const res = spawnSync(process.execPath, ['--test', ...selected], { stdio: 'inherit' });
process.exit(res.status ?? 1);
