import type { ReactNode } from 'react';
import { render, within } from '@testing-library/react-native';

import SignInScreen from '@routes/(auth)/sign-in';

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
    SignInForm: () => React.createElement(Text, { testID: 'sign-in-form' }, 'Sign in form'),
  };
});

describe('SignInScreen', () => {
  beforeEach(() => {
    mockGateProps.mockClear();
  });

  it('renders the sign-in form', async () => {
    const view = await render(<SignInScreen />);

    expect(view.getByText('Sign in form')).toBeTruthy();
  });

  it('wraps the form in the guest-only route gate', async () => {
    const view = await render(<SignInScreen />);

    const gate = view.getByTestId('guest-gate');
    expect(within(gate).getByTestId('sign-in-form')).toBeTruthy();
  });

  it('does not require password recovery to open the screen', async () => {
    await render(<SignInScreen />);

    expect(mockGateProps).toHaveBeenCalledTimes(1);
    expect(mockGateProps.mock.calls[0][0].requirePasswordRecovery).toBeUndefined();
  });
});
