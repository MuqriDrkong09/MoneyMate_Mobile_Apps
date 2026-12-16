import type { ReactNode } from 'react';
import { render, within } from '@testing-library/react-native';

import SignUpScreen from '@routes/(auth)/sign-up';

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
    SignUpForm: () => React.createElement(Text, { testID: 'sign-up-form' }, 'Sign up form'),
  };
});

describe('SignUpScreen', () => {
  beforeEach(() => {
    mockGateProps.mockClear();
  });

  it('renders the sign-up form', async () => {
    const view = await render(<SignUpScreen />);

    expect(view.getByText('Sign up form')).toBeTruthy();
  });

  it('wraps the form in the guest-only route gate', async () => {
    const view = await render(<SignUpScreen />);

    const gate = view.getByTestId('guest-gate');
    expect(within(gate).getByTestId('sign-up-form')).toBeTruthy();
  });

  it('does not require password recovery to open the screen', async () => {
    await render(<SignUpScreen />);

    expect(mockGateProps).toHaveBeenCalledTimes(1);
    expect(mockGateProps.mock.calls[0][0].requirePasswordRecovery).toBeUndefined();
  });
});
