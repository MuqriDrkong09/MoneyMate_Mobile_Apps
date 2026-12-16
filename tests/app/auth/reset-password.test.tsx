import type { ReactNode } from 'react';
import { render, within } from '@testing-library/react-native';

import ResetPasswordScreen from '@routes/(auth)/reset-password';

const mockGateProps = jest.fn();

jest.mock('@/features/auth', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');

  return {
    GuestRouteGate: (props: { children: ReactNode; requirePasswordRecovery?: boolean }) => {
      mockGateProps(props);
      return React.createElement(View, { testID: 'guest-gate' }, props.children);
    },
    ResetPasswordForm: () => React.createElement(Text, { testID: 'reset-form' }, 'Reset form'),
  };
});

describe('ResetPasswordScreen', () => {
  beforeEach(() => {
    mockGateProps.mockClear();
  });

  it('renders the reset-password form', async () => {
    const view = await render(<ResetPasswordScreen />);

    expect(view.getByText('Reset form')).toBeTruthy();
  });

  it('wraps the form in the guest route gate', async () => {
    const view = await render(<ResetPasswordScreen />);

    const gate = view.getByTestId('guest-gate');
    expect(within(gate).getByTestId('reset-form')).toBeTruthy();
  });

  it('requires an active password-recovery session to open the screen', async () => {
    await render(<ResetPasswordScreen />);

    expect(mockGateProps).toHaveBeenCalledTimes(1);
    expect(mockGateProps.mock.calls[0][0].requirePasswordRecovery).toBe(true);
  });
});
