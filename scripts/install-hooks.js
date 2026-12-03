import fs from 'fs';
import path from 'path';

const gitDir = path.join(process.cwd(), '.git');
if (!fs.existsSync(gitDir)) {
  process.exit(0);
}

const hooksDir = path.join(gitDir, 'hooks');
fs.mkdirSync(hooksDir, { recursive: true });

const hooks = {
  'pre-commit': '#!/bin/sh\nnode scripts/check-secrets.js\n',
  'pre-push': '#!/bin/sh\nnode scripts/check-secrets.js --pre-push\n'
};

for (const [name, content] of Object.entries(hooks)) {
  const hookPath = path.join(hooksDir, name);
  fs.writeFileSync(hookPath, content, { mode: 0o755 });
  console.log(`Installed git hook: .git/hooks/${name}`);
}
