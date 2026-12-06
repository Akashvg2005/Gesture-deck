import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const SUPPORTED_OFFICE_EXTENSIONS = new Set([
  'pptx',
  'ppt',
  'odp',
  'docx',
  'doc',
  'odt',
  'xlsx',
  'xls',
  'csv',
  'rtf',
]);

function getSofficeCandidates() {
  if (process.env.LIBREOFFICE_PATH) {
    return [process.env.LIBREOFFICE_PATH];
  }
  if (process.platform === 'win32') {
    return [
      'soffice',
      'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
      'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
    ];
  }
  return ['soffice', 'libreoffice'];
}

export async function findLibreOfficeBinary() {
  for (const candidate of getSofficeCandidates()) {
    try {
      await execFileAsync(candidate, ['--version'], { timeout: 5000 });
      return candidate;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export async function convertOfficeBufferToPdf(buffer, originalFilename) {
  const soffice = await findLibreOfficeBinary();
  if (!soffice) {
    const err = new Error(
      'LibreOffice (soffice) was not found on this host. Run the converter via Docker or install LibreOffice.',
    );
    err.code = 'LIBREOFFICE_MISSING';
    throw err;
  }

  const ext = path.extname(originalFilename).toLowerCase() || '.bin';
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gd-convert-'));
  const profileDir = path.join(workDir, 'lo-profile');
  const outDir = path.join(workDir, 'out');
  const inputPath = path.join(workDir, `input${ext}`);

  try {
    await fs.mkdir(profileDir, { recursive: true });
    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(inputPath, buffer);

    const userInstallUrl = pathToFileURL(profileDir).href;

    await execFileAsync(
      soffice,
      [
        '--headless',
        '--norestore',
        '--nofirststartwizard',
        `-env:UserInstallation=${userInstallUrl}`,
        '--convert-to',
        'pdf',
        '--outdir',
        outDir,
        inputPath,
      ],
      { timeout: 60000 },
    );

    const outputPath = path.join(outDir, 'input.pdf');
    return await fs.readFile(outputPath);
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
}
