// React Native Testing Library v14 includes Jest matchers by default.
// Keep this file for shared test setup (mocks, polyfills) as the app grows.

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@react-native-community/datetimepicker', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  const Picker = () => React.createElement(View, null);
  return {
    __esModule: true,
    default: Picker,
    DateTimePickerAndroid: { open: jest.fn() },
  };
});

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    fetch: () => Promise.resolve({ isConnected: true, isInternetReachable: true }),
    addEventListener: () => () => undefined,
  },
}));
