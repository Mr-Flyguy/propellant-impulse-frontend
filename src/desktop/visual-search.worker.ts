import {
  AutoProcessor,
  AutoTokenizer,
  RawImage,
  SiglipTextModel,
  SiglipVisionModel,
  env,
  type Tensor,
} from '@huggingface/transformers';
import {
  MAX_CAPTION_TOKENS,
  MODEL_ID,
  type SearchRequest,
  type SearchResponse,
} from './visual-search';

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = new URL('/models/', self.location.origin).href;
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.wasmPaths = new URL('/runtime/', self.location.origin).href;
}

const modelOptions = { device: 'wasm', dtype: 'q8', local_files_only: true } as const;

function send(message: SearchResponse) {
  self.postMessage(message);
}

let resources: ReturnType<typeof load> | undefined;
function load() {
  return Promise.all([
    AutoTokenizer.from_pretrained(MODEL_ID, modelOptions),
    AutoProcessor.from_pretrained(MODEL_ID, modelOptions),
    SiglipTextModel.from_pretrained(MODEL_ID, modelOptions),
    SiglipVisionModel.from_pretrained(MODEL_ID, modelOptions),
  ]);
}

function unit(tensor: Tensor) {
  const values = Array.from(tensor.data as Float32Array);
  const norm = Math.hypot(...values);
  if (!norm || !Number.isFinite(norm)) throw new Error('Не удалось обработать изображение или описание');
  return values.map((value) => value / norm);
}

self.onmessage = async ({ data }: MessageEvent<SearchRequest>) => {
  try {
    if (!resources) {
      send({ type: 'progress', status: 'Подготовка поиска…' });
      resources = load().catch((error: unknown) => {
        resources = undefined;
        throw error;
      });
    }
    const [tokenizer, processor, textModel, visionModel] = await resources;
    const texts: Record<string, number[]> = {};
    for (const [index, caption] of data.descriptions.entries()) {
      if (tokenizer.encode(caption, { add_special_tokens: false }).length > MAX_CAPTION_TOKENS) {
        throw new Error('В каталоге есть описание длиннее 20 токенов');
      }
      send({ type: 'progress', status: `Обработка описаний · ${index + 1} из ${data.descriptions.length}` });
      const inputs = tokenizer(caption, { padding: 'max_length', max_length: 64, truncation: false });
      const output = await textModel(inputs);
      texts[caption] = unit(output.pooler_output);
    }
    send({ type: 'progress', status: 'Сопоставление изображения…' });
    const input = await processor(await RawImage.fromBlob(data.file));
    const output = await visionModel({ pixel_values: input.pixel_values });
    send({ type: 'complete', image: unit(output.pooler_output), texts });
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : 'Не удалось провести поиск' });
  }
};
