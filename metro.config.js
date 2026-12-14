const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Keep non-source files out of Metro's file map (ignorePattern uses blockList).
config.resolver.blockList = [/\.env$/, /\.env\..+$/];

module.exports = config;
