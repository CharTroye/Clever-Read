# Third-party libraries

The app vendors browser distributions so that document parsing and explanation rendering work without a CDN or an installation step.

- **PDF.js 5.6.205** — Mozilla and contributors, Apache-2.0. Source: https://github.com/mozilla/pdf.js . License: `public/vendor/pdfjs/LICENSE`.
- **JSZip 3.10.1** — Stuart Knightley and contributors, dual MIT / GPLv3. This project uses the MIT license. Source: https://github.com/Stuk/jszip . License: `public/vendor/jszip/LICENSE.markdown`.
- **KaTeX 0.19.0** — Khan Academy and contributors, MIT. Source: https://katex.org . License: `public/vendor/katex/LICENSE`. Browser module, stylesheet, and fonts are served locally.

Original library notices remain in the vendored files. PDF.js CMaps, standard fonts, and WASM dependencies include their original licenses.

## English reading

- [ECDICT](https://github.com/skywind3000/ECDICT) by Linwei, MIT. See [license](public/vendor/ecdict/LICENSE). The bundled compressed index is derived from `ecdict.csv` (SHA-256 `d1ecbdf9ee2b920afb6f430ca6b6bb9f559588cf0dff86e04bd255f9390843cc`) using `python3 scripts/build-dictionary.py /path/to/ecdict.csv`. The build keeps selected Chinese senses and inflection links. Run `python3 scripts/build-press-index.py` after rebuilding the dictionary to regenerate `reading.gz` with the inflection links and selected expressions from the 26 local shards.
- Optional local translation uses [Helsinki-NLP OPUS-MT en-zh](https://huggingface.co/Helsinki-NLP/opus-mt-en-zh) under Apache-2.0, in [quantized ONNX format](https://huggingface.co/Xenova/opus-mt-en-zh), [Transformers.js 2.17.2](https://www.npmjs.com/package/@xenova/transformers/v/2.17.2) under Apache-2.0, and its [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) dependency under MIT. The installer pins and verifies each download. The optional assets are excluded from version control.
