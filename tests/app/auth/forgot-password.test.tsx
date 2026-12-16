import type { ReactNode } from 'react';
import { render, within } from '@testing-library/react-native';

import ForgotPasswordScreen from '@routes/(auth)/forgot-password';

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
    ForgotPasswordForm: () => React.createElement(Text, { testID: 'forgot-form' }, 'Forgot form'),
  };
});

describe('ForgotPasswordScreen', () => {
  beforeEach(() => {
    mockGateProps.mockClear();
  });

  it('renders the forgot-password form', async () => {
    const view = await render(<ForgotPasswordScreen />);

    expect(view.getByText('Forgot form')).toBeTruthy();
  });

  it('wraps the form in the guest-only route gate', async () => {
    const view = await render(<ForgotPasswordScreen />);

    const gate = view.getByTestId('guest-gate');
    expect(within(gate).getByTestId('forgot-form')).toBeTruthy();
  });

  it('does not require password recovery to open the screen', async () => {
    await render(<ForgotPasswordScreen />);

    expect(mockGateProps).toHaveBeenCalledTimes(1);
    expect(mockGateProps.mock.calls[0][0].requirePasswordRecovery).toBeUndefined();
  });
});
