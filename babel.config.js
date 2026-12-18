function dynamicImportToRequire({ types: t }) {
  return {
    name: 'dynamic-import-to-require',
    visitor: {
      CallExpression(path) {
        if (!t.isImport(path.node.callee)) {
          return;
        }

        const source = path.node.arguments[0];
        path.replaceWith(
          t.callExpression(
            t.memberExpression(
              t.callExpression(
                t.memberExpression(t.identifier('Promise'), t.identifier('resolve')),
                [],
              ),
              t.identifier('then'),
            ),
            [t.arrowFunctionExpression([], t.callExpression(t.identifier('require'), [source]))],
          ),
        );
      },
    },
  };
}

module.exports = function (api) {
  const isTest = api.env('test');
  return {
    presets: ['babel-preset-expo'],
    plugins: [isTest && dynamicImportToRequire, 'react-native-reanimated/plugin'].filter(Boolean),
  };
};
