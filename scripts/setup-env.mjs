import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
for (const dir of ['.', 'student-backend', 'admin-backend', 'student-web', 'student-mobile', 'admin-mobile']) {
  const file = join(root, dir, '.env');
  const template = readFileSync(`${file}.example`, 'utf8');
  const settings = template.replace(/^(JWT_SECRET|GRPC_SERVICE_TOKEN)=(?=\r?$)/gm,
    (_, key) => `${key}=${randomBytes(32).toString('hex')}`);
  try {
    writeFileSync(file, settings, { flag: 'wx', mode: 0o600 });
    console.log(`Created ${dir}/.env`);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log(`Kept ${dir}/.env`);
  }
}
