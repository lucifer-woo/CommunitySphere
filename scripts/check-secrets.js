import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

/**
 * Pre-commit, pre-push, and pre-build secret leak validator.
 * Ensures no sensitive .env files, private keys, service accounts, or API tokens
 * are staged, tracked, committed, or pushed to GitHub.
 */
const isPrePush = process.argv.includes('--pre-push');
const repoRoot = process.cwd();
const selfPath = path.resolve(repoRoot, 'scripts', 'check-secrets.js');

console.log('Running security scan for exposed secrets...');

let errorsFound = 0;

const binaryExtensions = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico',
  '.pdf', '.zip', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mp3'
]);

const sensitivePatterns = [
  { name: 'Private Key header', regex: /-----BEGIN (RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/ },
  { name: 'Google / Firebase API Key', regex: /AIza[0-9A-Za-z_-]{35}/ },
  { name: 'Cloudinary URL with secret', regex: /cloudinary:\/\/[0-9]{6,}:[^@\s'"]+@/ },
  { name: 'Cloudinary API Secret', regex: /api_secret\s*[:=]\s*['"][a-zA-Z0-9_-]{12,}['"]/ },
  { name: 'GitHub Token', regex: /(?:gh[pous]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/ },
  { name: 'AWS Access Key ID', regex: /AKIA[0-9A-Z]{16}/ },
  { name: 'Secret API Key (sk- / live)', regex: /(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{24,}|(?:sk|rk)_live_[A-Za-z0-9]{16,})/ },
  { name: 'Service Account JSON', regex: /"type"\s*:\s*"service_account"/ }
];

function isForbiddenFile(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  const basename = path.basename(normalized);

  if ((basename.startsWith('.env') || basename.endsWith('.env')) && basename !== '.env.example') {
    return 'environment file';
  }
  if (/\.(pem|key|p12|pfx|pkcs12|jks)$/i.test(basename)) {
    return 'private key / certificate file';
  }
  if (/(?:serviceAccount|adminsdk|credentials).*\.json$/i.test(basename)) {
    return 'credential JSON file';
  }
  if (normalized === 'dist' || normalized.startsWith('dist/')) {
    return 'compiled dist bundle (may inline VITE_* keys)';
  }
  return null;
}

function scanText(content, label) {
  for (const { name, regex } of sensitivePatterns) {
    if (regex.test(content)) {
      console.error(`BLOCKED: ${name} detected in ${label}`);
      errorsFound++;
    }
  }
}

function runGit(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

function getNullSeparatedList(args) {
  const out = runGit(args);
  if (!out) return [];
  return out.split('\0').filter(Boolean);
}

// 1. Ensure no forbidden files are tracked in Git index
const trackedFiles = getNullSeparatedList(['ls-files', '-z']);
for (const filePath of trackedFiles) {
  const reason = isForbiddenFile(filePath);
  if (reason) {
    console.error(`BLOCKED: Forbidden ${reason} is tracked in Git: ${filePath}`);
    errorsFound++;
  }
}

// 2. Check staged files (filename and staged blob contents)
const stagedFiles = getNullSeparatedList(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']);
for (const filePath of stagedFiles) {
  const reason = isForbiddenFile(filePath);
  if (reason) {
    console.error(`BLOCKED: Attempting to commit ${reason}: ${filePath}`);
    errorsFound++;
    continue;
  }

  const ext = path.extname(filePath).toLowerCase();
  if (binaryExtensions.has(ext)) continue;
  if (path.resolve(repoRoot, filePath) === selfPath) continue;

  const stagedContent = runGit(['show', `:${filePath}`]);
  if (stagedContent) {
    scanText(stagedContent, `staged:${filePath}`);
  }
}

// 3. On pre-push, scan unpushed commits so bypassed local commits cannot reach GitHub
if (isPrePush) {
  const upstream = runGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
  const revRange = upstream ? `${upstream.trim()}..HEAD` : 'HEAD';
  const patch = runGit(['log', '-p', '--no-ext-diff', revRange]);
  if (patch) {
    const addedLines = patch
      .split('\n')
      .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
      .map((line) => line.slice(1))
      .join('\n');
    if (addedLines) {
      scanText(addedLines, `unpushed commit diff (${revRange})`);
    }
  }
}

// 4. Scan working tree source files
function scanDirectory(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (['node_modules', '.git', 'dist'].includes(entry.name)) continue;
      scanDirectory(fullPath);
    } else if (entry.isFile()) {
      if (fullPath === selfPath) continue;
      if ((entry.name.startsWith('.env') || entry.name.endsWith('.env')) && entry.name !== '.env.example') continue;
      if (binaryExtensions.has(path.extname(entry.name).toLowerCase())) continue;

      try {
        const content = fs.readFileSync(fullPath, 'utf-8');
        scanText(content, path.relative(repoRoot, fullPath));
      } catch {
        // Ignore unreadable files
      }
    }
  }
}

scanDirectory(repoRoot);

if (errorsFound > 0) {
  console.error(`\nSecurity scan failed with ${errorsFound} issue(s). Resolve before committing or pushing to GitHub!`);
  process.exit(1);
} else {
  console.log('Security check passed: No exposed API secrets or .env files detected.');
  process.exit(0);
}
