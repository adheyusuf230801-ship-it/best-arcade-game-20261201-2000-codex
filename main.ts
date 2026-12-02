import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
mkdirSync(join(output, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(output, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(formatRefusalReport(output, caps, error));
  process.exitCode = 1;
}

function formatRefusalReport(dir: string, limits: DossierCaps, error: Error): string {
  const notes: string[] = [];
  const countFormat = (count: number) => count.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const gameMaxFiles = limits.game_max_files ?? Infinity;
  const gameMaxBytes = limits.game_max_bytes ?? Infinity;
  const gameMaxPath = limits.game_path_max_bytes ?? Infinity;
  let gameEntries = 0;
  let gameBytes = 0;
  let indexBytes: number | null = null;

  function walk(folder: string, prefix: string): void {
    let entries;
    try { entries = readdirSync(folder, { withFileTypes: true }); }
    catch {
      notes.push(`dossier: ${prefix || 'game/'} cannot be read`);
      return;
    }
    entries.sort((left, right) => left.name < right.name ? -1 : left.name > right.name ? 1 : 0);
    for (const entry of entries) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const fullPath = join(folder, entry.name);
      const length = Buffer.byteLength(relative);
      if (length > gameMaxPath) notes.push(`dossier cap: game/${relative} is a path of ${countFormat(length)} bytes (max ${countFormat(gameMaxPath)})`);
      gameEntries += 1;
      try {
        const stats = lstatSync(fullPath);
        if (stats.isSymbolicLink() || (!stats.isDirectory() && !stats.isFile())) {
          notes.push(`dossier: game/${relative} is a symbolic link or special file`);
        } else if (stats.isDirectory()) walk(fullPath, relative);
        else {
          gameBytes += stats.size;
          if (relative === 'index.html') indexBytes = stats.size;
        }
      } catch {
        notes.push(`dossier: game/${relative} cannot be read`);
      }
    }
  }

  try {
    const info = lstatSync(gameDir);
    if (!info.isDirectory()) notes.push('dossier: game/ is missing or not a directory');
    else walk(gameDir, '');
  } catch {
    notes.push('dossier: game/ is missing or not a directory');
  }
  if (gameEntries > gameMaxFiles) notes.push(`dossier cap: game/ has ${countFormat(gameEntries)} files and directories (max ${countFormat(gameMaxFiles)})`);
  if (gameBytes > gameMaxBytes) notes.push(`dossier cap: game/ files total ${countFormat(gameBytes)} bytes (max ${countFormat(gameMaxBytes)})`);
  if (indexBytes === null) notes.push('dossier: game/index.html is missing');
  else if (indexBytes > 1048576) notes.push(`dossier cap: game/index.html is ${countFormat(indexBytes)} bytes (max 1,048,576)`);

  const screenshotDir = join(dir, 'screenshots');
  let images: string[] = [];
  try {
    images = readdirSync(screenshotDir, { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    notes.push('dossier: screenshots/ is missing or cannot be read');
  }
  const maxImages = limits.screenshots?.max ?? 4;
  const maxImageBytes = limits.screenshots?.max_bytes ?? 262144;
  if (images.length === 0) notes.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (images.length > maxImages) notes.push(`dossier cap: screenshots/ has ${countFormat(images.length)} images (max ${countFormat(maxImages)})`);
  for (const name of images) {
    const fullPath = join(screenshotDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      notes.push(`dossier: screenshots/${name} has an invalid image filename`);
    }
    try {
      const stats = lstatSync(fullPath);
      if (!stats.isFile()) {
        notes.push(`dossier: screenshots/${name} is not a regular image file`);
        continue;
      }
      notes.push(`screenshot: screenshots/${name} is ${countFormat(stats.size)} bytes`);
      if (stats.size > maxImageBytes) notes.push(`dossier cap: screenshots/${name} is ${countFormat(stats.size)} bytes (max ${countFormat(maxImageBytes)})`);
      const header = Buffer.alloc(8);
      const handle = openSync(fullPath, 'r');
      try { readSync(handle, header, 0, 8, 0); } finally { closeSync(handle); }
      const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
      const isPng = header.equals(pngHeader);
      const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
      if (!isPng && !isJpeg) notes.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
    } catch {
      notes.push(`dossier: screenshots/${name} cannot be read`);
    }
  }

  if (notes.length === 0) return `main.ts: no dossier.json written: ${error.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${notes.length} ${notes.length === 1 ? 'reason' : 'reasons'}):`,
    ...notes.map((note) => `  ${note}`),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n');
}
