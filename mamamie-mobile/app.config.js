// Adds the sub-path the web build is served from (see scripts/build-web.js). Everything else is in app.json.
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: process.env.WEB_BASE_URL || '' },
});
