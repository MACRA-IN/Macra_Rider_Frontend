const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rootBlocked = (sub) =>
  new RegExp(`^${escapeRegex(path.resolve(__dirname, sub))}[/\\\\].*`);

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

const existingBlockList = config.resolver.blockList
  ? Array.isArray(config.resolver.blockList)
    ? config.resolver.blockList
    : [config.resolver.blockList]
  : [];

config.resolver.blockList = [
  ...existingBlockList,
  rootBlocked('.git'),
  rootBlocked('dist'),
  rootBlocked('.expo-shared'),
];

module.exports = config;
