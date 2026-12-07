const { copyFileSync, mkdirSync } = require('node:fs');
const { dirname, join } = require('node:path');

const source = dirname(require.resolve('@echogarden/espeak-ng-emscripten'));
const destination = join(__dirname, '..', 'public', 'speech', 'vendor');

mkdirSync(destination, { recursive: true });
for (const file of ['espeak-ng.js', 'espeak-ng.data', 'COPYING', 'README.md']) {
  copyFileSync(join(source, file), join(destination, file));
}
