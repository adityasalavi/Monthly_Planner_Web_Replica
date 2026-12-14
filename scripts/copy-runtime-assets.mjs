import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const ocrTarget = join('public', 'ocr');
await mkdir(ocrTarget, { recursive: true });
await copyFile(
  join('node_modules', 'tesseract.js', 'dist', 'worker.min.js'),
  join(ocrTarget, 'worker.min.js')
);
await copyFile(
  join('node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.worker.min.mjs'),
  join(ocrTarget, 'pdf.worker.min.mjs')
);

const coreDir = join('node_modules', 'tesseract.js-core');
const coreFiles = await readdir(coreDir);
for (const file of [
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm',
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-lstm.wasm',
]) {
  if (!coreFiles.includes(file)) {
    throw new Error(`Missing OCR runtime file: ${join(coreDir, file)}`);
  }
  await copyFile(join(coreDir, file), join(ocrTarget, file));
}
console.log(`Copied OCR assets to ${ocrTarget}`);
