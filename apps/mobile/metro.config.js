// Learn more https://docs.expo.dev/guides/customizing-metro
// Починаючи з SDK 52, Expo сам налаштовує Metro для монорепозиторію
// (watchFolders і nodeModulesPaths), тому беремо стандартну конфігурацію.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Не відстежуємо бекенд, пакет БД і .git: мобільному застосунку вони не потрібні,
// а в apps/web-api лежить власна копія React 18 для Next.js.
config.resolver.blockList = [
  /.*\/apps\/web-api\/.*/,
  /.*\/packages\/database\/.*/,
  /.*\/\.git\/.*/,
];

module.exports = config;
