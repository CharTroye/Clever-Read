// This worker accepts only the selected sentence. The optional model is entirely local.
const root = '/vendor/press-local/';
let pipelinePromise;
async function loadTranslator() {
  const { env, pipeline } = await import(root + 'transformers.min.js');
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = root;
  env.useBrowserCache = false;
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.logLevel = 'error';
  env.backends.onnx.wasm.wasmPaths = root;
  return pipeline('translation', 'model', { quantized: true, local_files_only: true });
}

let latest = 0, busy = false, next;
self.onmessage = async event => {
  next = event.data;
  latest = next.id;
  if (busy) return;
  busy = true;
  while (next) {
    const { text, id } = next;
    next = null;
    try {
      const translate = await (pipelinePromise ??= loadTranslator());
      if (latest !== id) continue;
      const [result] = await translate(text, { num_beams: 2, max_new_tokens: 220, no_repeat_ngram_size: 5 });
      const value = result.translation_text?.trim().replace(/([\u3400-\u9fff]) +(?=[\u3400-\u9fff])/g, '$1');
      if (!value || !/\p{Script=Han}/u.test(value)) throw new Error('No translation');
      self.postMessage({ id, value });
    } catch (error) {
      pipelinePromise = null;
      self.postMessage({ id, error: true });
    }
  }
  busy = false;
};
