import { type ReactNode } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { radii, spacing } from '@/theme';

interface DialogProps {
  visible?: boolean;
  onDismiss?: () => void;
  style?: unknown;
}

interface ButtonProps {
  children?: ReactNode;
  mode?: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
}

interface TextProps {
  children?: ReactNode;
  variant?: string;
  style?: unknown;
}

const mockWindow = { width: 360 };
const mockButtons: ButtonProps[] = [];
const mockTexts: TextProps[] = [];
const mockDialog: { current: DialogProps | null } = { current: null };
const mockActionsStyle: { current: unknown } = { current: null };
const theme = {
  colors: {
    elevation: { level3: '#E2E8F0' },
    error: '#B91C1C',
  },
};

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({
    width: mockWindow.width,
    height: 800,
    scale: 1,
    fontScale: 1,
  }),
}));

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text: PaperText, View } = require('react-native');

  function Dialog({ children, ...props }: DialogProps & { children?: ReactNode }) {
    mockDialog.current = props;
    return React.createElement(View, { testID: 'confirm-dialog' }, children);
  }
  function DialogTitle({ children }: { children?: ReactNode }) {
    return React.createElement(PaperText, null, children);
  }
  function DialogContent({ children }: { children?: ReactNode }) {
    return React.createElement(View, null, children);
  }
  function DialogActions({ children, style }: { children?: ReactNode; style?: unknown }) {
    mockActionsStyle.current = style;
    return React.createElement(View, { style }, children);
  }
  Dialog.Title = DialogTitle;
  Dialog.Content = DialogContent;
  Dialog.Actions = DialogActions;

  return {
    ...jest.requireActual('react-native-paper'),
    useTheme: () => theme,
    Portal: ({ children }: { children?: ReactNode }) => children,
    Dialog,
    Button: ({ children, onPress, disabled, ...props }: ButtonProps) => {
      mockButtons.push({ children, onPress, disabled, ...props });
      return React.createElement(
        Pressable,
        { onPress, disabled, accessibilityRole: 'button' },
        React.createElement(PaperText, null, children),
      );
    },
    Text: ({ children, variant, style }: TextProps) => {
      mockTexts.push({ children, variant, style });
      return React.createElement(PaperText, { style }, children);
    },
  };
});

const originalOs = Platform.OS;

function dialog(): DialogProps {
  if (!mockDialog.current) {
    throw new Error('ConfirmDialog did not render a dialog');
  }
  return mockDialog.current;
}

function textContent(children: ReactNode): string {
  if (Array.isArray(children)) {
    return children.map((child) => textContent(child)).join('');
  }
  if (children == null || typeof children === 'boolean') {
    return '';
  }
  return String(children);
}

function textByValueAndVariant(value: string, variant: string): TextProps {
  const text = mockTexts.find(
    (entry) => textContent(entry.children) === value && entry.variant === variant,
  );
  if (!text) {
    throw new Error(`Text "${value}" with variant "${variant}" was not rendered`);
  }
  return text;
}

function buttonNamed(label: string): ButtonProps {
  const button = mockButtons.findLast((entry) => entry.children === label);
  if (!button) {
    throw new Error(`Button "${label}" was not rendered`);
  }
  return button;
}

describe('ConfirmDialog', () => {
  beforeEach(() => {
    mockButtons.length = 0;
    mockTexts.length = 0;
    mockDialog.current = null;
    mockActionsStyle.current = null;
    mockWindow.width = 360;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
  });

  it('shows the title, message, and default actions', async () => {
    const onConfirm = jest.fn();
    const onDismiss = jest.fn();
    const view = await render(
      <ConfirmDialog
        visible
        title="Delete transaction"
        message="This cannot be undone."
        onConfirm={onConfirm}
        onDismiss={onDismiss}
      />,
    );

    expect(view.getByText('Delete transaction')).toBeTruthy();
    expect(view.getByText('This cannot be undone.')).toBeTruthy();
    expect(view.getByText('Cancel')).toBeTruthy();
    expect(view.getByText('Confirm')).toBeTruthy();
    expect(textByValueAndVariant('This cannot be undone.', 'bodyMedium')).toBeTruthy();
    expect(dialog().visible).toBe(true);
    expect(dialog().onDismiss).toBe(onDismiss);
    expect(buttonNamed('Cancel')).toMatchObject({
      mode: 'text',
      disabled: false,
      compact: true,
      onPress: onDismiss,
    });
    expect(buttonNamed('Confirm')).toMatchObject({
      mode: 'contained',
      disabled: false,
      loading: false,
      compact: true,
      onPress: onConfirm,
    });
    expect(StyleSheet.flatten(mockActionsStyle.current as never)).toEqual({
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.md,
      gap: spacing.xs,
    });
    expect(mockTexts.filter((entry) => entry.variant === 'bodySmall')).toHaveLength(0);

    await fireEvent.press(view.getByText('Cancel'));
    await fireEvent.press(view.getByText('Confirm'));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('uses custom action labels', async () => {
    const view = await render(
      <ConfirmDialog
        visible
        title="Delete transaction"
        message="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        onConfirm={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    expect(view.getByText('Delete')).toBeTruthy();
    expect(view.getByText('Keep')).toBeTruthy();
    expect(view.queryByText('Confirm')).toBeNull();
    expect(view.queryByText('Cancel')).toBeNull();
  });

  it('shows extra content and an error under the message', async () => {
    const view = await render(
      <ConfirmDialog
        visible
        title="Delete transaction"
        message="This cannot be undone."
        errorMessage="The transaction is still syncing."
        onConfirm={jest.fn()}
        onDismiss={jest.fn()}
      >
        <Text>Receipts will be removed too.</Text>
      </ConfirmDialog>,
    );

    expect(view.getByText('Receipts will be removed too.')).toBeTruthy();
    expect(view.getByText('The transaction is still syncing.')).toBeTruthy();
    expect(textByValueAndVariant('The transaction is still syncing.', 'bodySmall')).toBeTruthy();
    expect(
      StyleSheet.flatten(
        textByValueAndVariant('The transaction is still syncing.', 'bodySmall').style as never,
      ),
    ).toEqual({ color: theme.colors.error, marginTop: spacing.md });
  });

  it.each<[string, string | null]>([
    ['null', null],
    ['empty', ''],
  ])('hides the error line when the message is %s', async (_name, errorMessage) => {
    const view = await render(
      <ConfirmDialog
        visible
        title="Delete transaction"
        message="This cannot be undone."
        errorMessage={errorMessage}
        onConfirm={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    expect(view.queryByText('The transaction is still syncing.')).toBeNull();
    expect(mockTexts.filter((entry) => entry.variant === 'bodySmall')).toHaveLength(0);
  });

  it('blocks dismissal and confirmation while loading', async () => {
    const onConfirm = jest.fn();
    const onDismiss = jest.fn();
    await render(
      <ConfirmDialog
        visible
        title="Delete transaction"
        message="This cannot be undone."
        loading
        onConfirm={onConfirm}
        onDismiss={onDismiss}
      />,
    );

    expect(dialog().onDismiss).toBeUndefined();
    expect(buttonNamed('Cancel')).toMatchObject({ disabled: true, onPress: onDismiss });
    expect(buttonNamed('Confirm')).toMatchObject({
      disabled: true,
      loading: true,
      onPress: onConfirm,
    });
  });

  it('can be hidden', async () => {
    const view = await render(
      <ConfirmDialog
        visible={false}
        title="Delete transaction"
        message="This cannot be undone."
        onConfirm={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    expect(dialog().visible).toBe(false);
    await view.rerender(
      <ConfirmDialog
        visible
        title="Delete transaction"
        message="This cannot be undone."
        onConfirm={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );
    expect(dialog().visible).toBe(true);
  });

  it.each([
    [200, 280],
    [328, 280],
    [360, 312],
    [468, 420],
    [800, 420],
  ])('sizes a %i-wide window to a %i-wide dialog', async (windowWidth, expectedWidth) => {
    mockWindow.width = windowWidth;
    await render(
      <ConfirmDialog
        visible
        title="Delete transaction"
        message="This cannot be undone."
        onConfirm={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    expect(StyleSheet.flatten(dialog().style as never)).toEqual({
      alignSelf: 'center',
      borderRadius: radii.lg,
      marginHorizontal: spacing.lg,
      width: expectedWidth,
      maxWidth: expectedWidth,
      backgroundColor: theme.colors.elevation.level3,
    });
  });

  it('caps the web dialog at 420 while keeping the calculated width', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'web' });
    mockWindow.width = 360;
    await render(
      <ConfirmDialog
        visible
        title="Delete transaction"
        message="This cannot be undone."
        onConfirm={jest.fn()}
        onDismiss={jest.fn()}
      />,
    );

    expect(StyleSheet.flatten(dialog().style as never)).toEqual({
      alignSelf: 'center',
      borderRadius: radii.lg,
      marginHorizontal: spacing.lg,
      width: 312,
      maxWidth: 420,
      backgroundColor: theme.colors.elevation.level3,
    });
  });
});
