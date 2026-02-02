/**
 * Version utility - Dev Infrastructure
 */

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

let cachedVersion: string | undefined;

/**
 * Read the package version from package.json
 */
export function getVersion(): string {
  if (cachedVersion) return cachedVersion;

  const __dirname = dirname(fileURLToPath(import.meta.url));
  const pkgPath = join(__dirname, '..', 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
  cachedVersion = pkg.version as string;
  return cachedVersion;
}
