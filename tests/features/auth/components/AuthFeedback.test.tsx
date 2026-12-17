import { fireEvent, render } from '@testing-library/react-native';

const mockSnackbars: {
  visible: boolean;
  duration?: number;
  children?: string | null;
  onDismiss?: () => void;
}[] = [];

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  const actual = jest.requireActual('react-native-paper');

  return {
    ...actual,
    Snackbar: ({
      children,
      visible,
      onDismiss,
      duration,
    }: {
      children?: string | null;
      visible: boolean;
      onDismiss?: () => void;
      duration?: number;
    }) => {
      mockSnackbars.push({ visible, duration, children, onDismiss });
      if (!visible) {
        return null;
      }
      return React.createElement(
        Pressable,
        { accessibilityLabel: `Dismiss ${children}`, onPress: onDismiss },
        React.createElement(Text, null, children),
      );
    },
  };
});

import { AuthFeedback } from '@/features/auth/components/AuthFeedback';

describe('AuthFeedback', () => {
  beforeEach(() => {
    mockSnackbars.length = 0;
  });

  it('shows the error and info messages for their own durations', async () => {
    const onDismissError = jest.fn();
    const onDismissInfo = jest.fn();
    const view = await render(
      <AuthFeedback
        errorMessage="Invalid email"
        infoMessage="Check your inbox"
        onDismissError={onDismissError}
        onDismissInfo={onDismissInfo}
      />,
    );

    expect(view.getByText('Invalid email')).toBeTruthy();
    expect(view.getByText('Check your inbox')).toBeTruthy();
    expect(mockSnackbars).toEqual([
      expect.objectContaining({
        visible: true,
        duration: 4500,
        children: 'Invalid email',
      }),
      expect.objectContaining({
        visible: true,
        duration: 5000,
        children: 'Check your inbox',
      }),
    ]);

    await fireEvent.press(view.getByLabelText('Dismiss Invalid email'));
    await fireEvent.press(view.getByLabelText('Dismiss Check your inbox'));
    expect(onDismissError).toHaveBeenCalledTimes(1);
    expect(onDismissInfo).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, null, ''])(
    'hides both snackbars when the messages are empty (%s)',
    async (message) => {
      const view = await render(<AuthFeedback errorMessage={message} infoMessage={message} />);

      expect(view.queryByText('Invalid email')).toBeNull();
      expect(mockSnackbars).toEqual([
        expect.objectContaining({ visible: false, duration: 4500, children: message }),
        expect.objectContaining({ visible: false, duration: 5000, children: message }),
      ]);
    },
  );

  it('ignores dismiss when no handlers are provided', async () => {
    const view = await render(<AuthFeedback errorMessage="Try again" infoMessage="Sent" />);

    await expect(
      fireEvent.press(view.getByLabelText('Dismiss Try again')),
    ).resolves.toBeUndefined();
    await expect(fireEvent.press(view.getByLabelText('Dismiss Sent'))).resolves.toBeUndefined();
  });
});
