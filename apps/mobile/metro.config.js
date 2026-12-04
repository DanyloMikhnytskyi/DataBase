// Learn more https://docs.expo.io/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Не додаємо node_modules у watchFolders, щоб уникнути вичерпання дескрипторів EMFILE на macOS
config.watchFolders = [];

// Дозволяємо Metro знаходити модулі як у локальній папці, так і в корені монорепозиторію
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

config.resolver.disableHierarchicalLookup = true;

// Блокуємо відстеження важких папок бекенду та гіта
config.resolver.blockList = [
  /.*\/apps\/web-api\/.*/,
  /.*\/packages\/database\/.*/,
  /.*\/\.git\/.*/,
];

module.exports = config;
