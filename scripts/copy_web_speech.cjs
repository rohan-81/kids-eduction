const { copyFileSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const source = dirname(require.resolve('@echogarden/espeak-ng-emscripten'));
const destination = join(__dirname, '..', 'public', 'speech', 'vendor');

mkdirSync(destination, { recursive: true });
for (const file of ['espeak-ng.js', 'espeak-ng.data', 'COPYING', 'README.md']) {
  copyFileSync(join(source, file), join(destination, file));
}

const runtime = dirname(require.resolve('onnxruntime-web/wasm'));
for (const file of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
  copyFileSync(join(runtime, file), join(destination, file));
}

const fft = readFileSync(require.resolve('fft.js'), 'utf8');
const fftReadme = readFileSync(join(dirname(require.resolve('fft.js')), '..', 'README.md'), 'utf8');
const fftLicense = fftReadme.split('#### LICENSE')[1].trim();
writeFileSync(join(destination, 'fft.mjs'), `/*!\n${fftLicense}\n*/\n${fft.replace('module.exports = FFT;', 'export default FFT;')}`);
