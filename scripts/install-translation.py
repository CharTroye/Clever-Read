"""Install the optional English to Chinese offline translator for Clever Read."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import shutil
import subprocess
import sys
import tarfile
import tempfile

# Pinned revision and SHA-256 digests of the published files, not user data.
base = 'https://huggingface.co/Xenova/opus-mt-en-zh/resolve/046f55aec303cdee3e0318604406d4df20f1e8ea/'
files = {
    'model/config.json': '4727d1229a04f95bf6f39abf949d8080615433d99d6ebd85f81c09edd247d5fa',
    'model/generation_config.json': 'b743baabb7da4c1a2f19fe558bd6b4c0c7c3b0762fcb5ca7a48fe5a2c2219803',
    'model/tokenizer_config.json': 'a914596e6bff113a8428d4793b586da87cd0b95697a0e72aba90cc1d95858481',
    'model/tokenizer.json': 'd0c7da27056e8f42adce9e76d8e792e5daa64e15f5acd2e7aabf0121877dd4c1',
    'model/onnx/encoder_model_quantized.onnx': 'd3b7912bf6a9bd27e4c074c2df91d4ff3d5b4bc5f7f6c8d7cc9c805c98fbafee',
    'model/onnx/decoder_model_merged_quantized.onnx': '023be4f841f4c47cd65fffcbaa81c0d99d7f7e0138f7ba0e03fa220a4e688aff',
    'trans.tgz': '3961b6bfe33867548e63955e610101c437179d6eac2aaea4ed81b5e6dc4443e5'
}

dest = Path(__file__).resolve().parents[1] / 'public/vendor/press-local'
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    def install(name):
        source = Path(sys.argv[1]) / name if len(sys.argv) > 1 else root / name
        if len(sys.argv) == 1:
            source.parent.mkdir(parents=True, exist_ok=True)
            url = ('https://registry.npmjs.org/@xenova/transformers/-/transformers-2.17.2.tgz'
                   if name == 'trans.tgz' else base + name[6:])
            subprocess.run(['curl', '--proto', '=https', '-fsSL', '--retry', '2', '--max-time', '300', '-o', str(source), url], check=True)
        if hashlib.sha256(source.read_bytes()).hexdigest() != files[name]:
            raise ValueError('checksum mismatch: ' + name)
        if name != 'trans.tgz':
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            if source != root / name:
                shutil.copyfile(source, root / name)
        else:
            with tarfile.open(source, 'r:gz') as tar:
                for part in ['LICENSE', 'dist/transformers.min.js', 'dist/ort-wasm-simd.wasm', 'dist/ort-wasm.wasm']:
                    (root / Path(part).name).write_bytes(tar.extractfile('package/' + part).read())
    with ThreadPoolExecutor(max_workers=3) as executor:
        list(executor.map(install, files))
    for part in root.rglob('*'):
        if part.is_file() and part.suffix != '.tgz':
            out = dest / part.relative_to(root)
            out.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(part, out)
print('Installed local en-zh translator at', dest)
