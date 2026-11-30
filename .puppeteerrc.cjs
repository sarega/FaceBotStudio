const { join } = require("node:path");

module.exports = {
  cacheDirectory: join(__dirname, ".puppeteer-cache"),
  "chrome-headless-shell": { skipDownload: true },
  firefox: { skipDownload: true },
};
