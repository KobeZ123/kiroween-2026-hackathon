// Empty stand-in for Node built-ins (fs, path, url) in browser bundles.
//
// @xenova/transformers decides whether it is running in Node by checking
// `Object.keys(fs).length === 0`. Webpack stubs browser `fs` as `{}`, but
// Turbopack replaces it with `undefined`, so that check throws and the
// embedding worker crashes on load. Aliasing to an empty object restores the
// behaviour the library expects. See `turbopack.resolveAlias` in next.config.ts.
module.exports = {};
