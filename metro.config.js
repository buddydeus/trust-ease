const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts = [
  ...new Set([...config.resolver.assetExts, 'wasm'])
];
// Ignore generated exports and temporary QA dependencies while watching the app.
config.resolver.blockList = [].concat(
  config.resolver.blockList || [],
  /[/\\]\.tmp[/\\]/
);
const previous = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = previous ? previous(middleware, server) : middleware;
  return (req, res, end) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    return next(req, res, end);
  };
};

module.exports = withNativeWind(config, { input: './src/global.css' });
