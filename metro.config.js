// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Exclude large non-app directories (Python backend, virtual environments, git)
// from Metro file watcher to prevent EMFILE (too many open files) errors on Windows.
const exclusionList = [
  /.*[/\\]backend[/\\](?!$|data_exports(?:$|[/\\](?:$|lesson_(?:card|knowledge)_updates\.json$))).*/,
  /.*[/\\]venv[/\\].*/,
  /.*[/\\]\.git[/\\].*/,
];

if (Array.isArray(config.resolver.blockList)) {
  config.resolver.blockList.push(...exclusionList);
} else if (config.resolver.blockList) {
  config.resolver.blockList = [config.resolver.blockList, ...exclusionList];
} else {
  config.resolver.blockList = exclusionList;
}

const fs = require('fs');
const path = require('path');

const SPEECH_MODELS_ROOT = process.env.CLEVO_SPEECH_MODELS_DIR || 'S:\\serverspace\\apps\\clevo kids\\speech_models';
const ALLOWED_SPEECH_MODEL_FILES = new Set([
  'gu/config.json',
  'gu/onnx/text_encoder.onnx',
  'gu/onnx/flow_decoder.onnx',
  'gu/onnx/vocoder.onnx',
  'hi/config.json',
  'hi/onnx/text_encoder.onnx',
  'hi/onnx/flow_decoder.onnx',
]);

// Serve self-hosted Indic Tiny TTS models during local `expo start --web` so localhost:8081
// does not fall back to index.html and trigger robotic eSpeak NG synthesis.
const prevEnhanceMiddleware = config.server?.enhanceMiddleware;
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware, metroServer) => {
    const wrapped = prevEnhanceMiddleware ? prevEnhanceMiddleware(middleware, metroServer) : middleware;
    return (req, res, next) => {
      const urlPath = (req.url || '').split('?')[0];
      if (urlPath.startsWith('/speech/models/')) {
        const rel = urlPath.slice('/speech/models/'.length);
        if (!ALLOWED_SPEECH_MODEL_FILES.has(rel)) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        const rootResolved = path.resolve(SPEECH_MODELS_ROOT);
        const target = path.resolve(rootResolved, rel);
        if (!target.startsWith(rootResolved + path.sep) || !fs.existsSync(target)) {
          res.statusCode = 404;
          res.end('Speech model not found locally');
          return;
        }
        const contentType = target.endsWith('.json') ? 'application/json; charset=utf-8' : 'application/octet-stream';
        const stat = fs.statSync(target);
        res.statusCode = 200;
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Length', stat.size);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(target).pipe(res);
        return;
      }
      return wrapped(req, res, next);
    };
  },
};

module.exports = config;
