// Sets the admin password. Asks for it without showing what you type, hashes it with scrypt,
// and writes only the hash into .env.local as ADMIN_PASSWORD_HASH.
//   node scripts/set-admin-password.mjs
// Format: <salt hex>:<hash hex>. No "$" signs, because Next's env loader would expand them.
import { scryptSync, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const ENV = new URL('../.env.local', import.meta.url);

function ask(prompt) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) { console.error('Run this in your own terminal so the password stays hidden.'); process.exit(1); }
    stdout.write(prompt);
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    let value = '';
    const onData = (ch) => {
      if (ch === '\r' || ch === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData); stdout.write('\n'); resolve(value); }
      else if (ch === '\u0003') { stdout.write('\n'); process.exit(1); }
      else if (ch === '\u007f') value = value.slice(0, -1);
      else value += ch;
    };
    stdin.on('data', onData);
  });
}

const pw = await ask('New admin password: ');
if (pw.length < 12) { console.error('Use at least 12 characters.'); process.exit(1); }
if ((await ask('Type it again: ')) !== pw) { console.error("They don't match. Nothing changed."); process.exit(1); }

const salt = randomBytes(16);
const hash = scryptSync(pw.normalize('NFKC'), salt, 64);
const line = `ADMIN_PASSWORD_HASH=${salt.toString('hex')}:${hash.toString('hex')}`;

const env = existsSync(ENV) ? readFileSync(ENV, 'utf8') : '';
const next = /^ADMIN_PASSWORD_HASH=.*$/m.test(env) ? env.replace(/^ADMIN_PASSWORD_HASH=.*$/m, line) : `${env.trimEnd()}\n${line}\n`;
writeFileSync(ENV, next, { mode: 0o600 });
console.log('Saved. Keep the password in your password manager; it cannot be recovered from the hash.');
