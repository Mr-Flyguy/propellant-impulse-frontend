import { copyFile, mkdir, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createWriteStream } from 'node:fs';

const model = 'Xenova/siglip-base-patch16-224';
const revision = '4649052661e53c7000355844105f8a1792088239';
const files = [
  'config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json',
  'special_tokens_map.json', 'onnx/text_model_quantized.onnx', 'onnx/vision_model_quantized.onnx',
];

const assets = 'desktop-public';
await mkdir(join(assets, 'runtime'), { recursive: true });
await mkdir(join(assets, 'video'), { recursive: true });
await Promise.all([
  copyFile('public/favicon.svg', join(assets, 'favicon.svg')),
  copyFile('public/video/default_exhaust.mp4', join(assets, 'video/default_exhaust.mp4')),
  ...['ort-wasm-simd-threaded', 'ort-wasm-simd-threaded.jsep'].flatMap((stem) =>
    ['mjs', 'wasm'].map((extension) => {
      const name = `${stem}.${extension}`;
      return copyFile(join('node_modules/onnxruntime-web/dist', name), join(assets, 'runtime', name));
    })),
]);

await Promise.all(files.map(async (file) => {
  const target = join(assets, 'models', model, file);
  const minimum = file.endsWith('.onnx') ? 1_000_000 : 10;
  if ((await stat(target).catch(() => undefined))?.size >= minimum) return;

  const response = await fetch(`https://huggingface.co/${model}/resolve/${revision}/${file}`, {
    signal: AbortSignal.timeout(240000),
  });
  if (!response.ok || !response.body) {
    throw new Error(`Не удалось получить файл ${file}: ${response.status}`);
  }
  await mkdir(dirname(target), { recursive: true });
  const partial = `${target}.part`;
  await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
  if ((await stat(partial)).size < minimum) throw new Error(`Файл ${file} неполный`);
  await rename(partial, target);
}));
await writeFile(join(assets, 'models', model, 'revision.txt'), `${revision}
`);
