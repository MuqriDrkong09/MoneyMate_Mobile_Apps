import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { AppButton } from '@/components/buttons/AppButton';
import { iconSizes, radii, spacing } from '@/theme';

interface ButtonProps {
  mode?: string;
  loading?: boolean;
  compact?: boolean;
  icon?: (props: { color: string; size?: number }) => ReactNode;
  buttonColor?: string;
  textColor?: string;
  style?: unknown;
  contentStyle?: unknown;
  labelStyle?: unknown;
  children?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

const mockButtons: ButtonProps[] = [];
const theme = {
  colors: {
    primary: '#0D9488',
    onPrimary: '#FFFFFF',
    secondary: '#1E3A5F',
    onSecondary: '#F8FAFC',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  return {
    ...jest.requireActual('react-native-paper'),
    useTheme: () => theme,
    Button: ({ children, onPress, disabled, accessibilityLabel, ...props }: ButtonProps) => {
      mockButtons.push({ children, onPress, disabled, accessibilityLabel, ...props });
      return React.createElement(
        Pressable,
        { onPress, disabled, accessibilityLabel, testID: 'paper-button' },
        React.createElement(Text, null, children),
      );
    },
  };
});

jest.mock('@expo/vector-icons', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    MaterialCommunityIcons: ({
      name,
      color,
      size,
    }: {
      name: string;
      color: string;
      size: number;
    }) => React.createElement(Text, null, `${name}|${color}|${size}`),
  };
});

const customStyles = StyleSheet.create({
  button: { opacity: 0.5 },
  content: { minWidth: 120 },
  label: { letterSpacing: 1 },
});

function lastButton(): ButtonProps {
  const button = mockButtons.at(-1);
  if (!button) {
    throw new Error('AppButton did not render a button');
  }
  return button;
}

describe('AppButton', () => {
  beforeEach(() => {
    mockButtons.length = 0;
  });

  it('renders the label', async () => {
    const view = await render(<AppButton label="Save" />);

    expect(view.getByText('Save')).toBeTruthy();
  });

  describe('variants', () => {
    it.each([
      ['primary', 'contained', theme.colors.primary, theme.colors.onPrimary],
      ['secondary', 'contained', theme.colors.secondary, theme.colors.onSecondary],
      ['tonal', 'contained-tonal', undefined, undefined],
      ['outlined', 'outlined', undefined, undefined],
      ['text', 'text', undefined, undefined],
    ] as const)(
      '%s uses mode %s and its theme colors',
      async (variant, mode, buttonColor, textColor) => {
        await render(<AppButton label="Save" variant={variant} />);

        expect(lastButton()).toMatchObject({ mode, buttonColor, textColor });
      },
    );

    it('defaults to the primary variant', async () => {
      await render(<AppButton label="Save" />);

      expect(lastButton()).toMatchObject({
        mode: 'contained',
        buttonColor: theme.colors.primary,
        textColor: theme.colors.onPrimary,
      });
    });

    it('lets an explicit button color win over the variant', async () => {
      await render(<AppButton label="Save" variant="primary" buttonColor="#123456" />);

      expect(lastButton().buttonColor).toBe('#123456');
    });

    it('lets an explicit text color win over the variant', async () => {
      await render(<AppButton label="Save" variant="secondary" textColor="#ABCDEF" />);

      expect(lastButton().textColor).toBe('#ABCDEF');
    });
  });

  describe('sizes', () => {
    it('uses the medium size by default', async () => {
      await render(<AppButton label="Save" />);

      expect(lastButton().compact).toBe(false);
      expect(StyleSheet.flatten(lastButton().style as never)).toEqual({
        borderRadius: radii.md,
      });
      expect(StyleSheet.flatten(lastButton().contentStyle as never)).toEqual({
        height: 44,
        paddingHorizontal: spacing.md,
      });
      expect(StyleSheet.flatten(lastButton().labelStyle as never)).toEqual({
        fontSize: 15,
        marginVertical: 0,
      });
    });

    it('uses a compact small size', async () => {
      await render(<AppButton label="Save" size="sm" />);

      expect(lastButton().compact).toBe(true);
      expect(StyleSheet.flatten(lastButton().contentStyle as never)).toEqual({
        height: 36,
        paddingHorizontal: spacing.sm,
      });
      expect(StyleSheet.flatten(lastButton().labelStyle as never)).toEqual({
        fontSize: 13,
        marginVertical: 0,
      });
    });

    it('uses the large size and a larger corner radius', async () => {
      await render(<AppButton label="Save" size="lg" />);

      expect(lastButton().compact).toBe(false);
      expect(StyleSheet.flatten(lastButton().style as never)).toEqual({
        borderRadius: radii.lg,
      });
      expect(StyleSheet.flatten(lastButton().contentStyle as never)).toEqual({
        height: 52,
        paddingHorizontal: spacing.lg,
      });
      expect(StyleSheet.flatten(lastButton().labelStyle as never)).toEqual({
        fontSize: 15,
        marginVertical: 0,
      });
    });
  });

  describe('icon', () => {
    it('does not pass an icon when none is given', async () => {
      await render(<AppButton label="Save" />);

      expect(lastButton().icon).toBeUndefined();
    });

    it('renders the named icon at the size the button asks for', async () => {
      await render(<AppButton label="Save" icon="plus" />);
      const icon = lastButton().icon;
      if (!icon) {
        throw new Error('Expected an icon renderer');
      }

      const view = await render(<>{icon({ color: '#FFFFFF', size: iconSizes.lg })}</>);

      expect(view.getByText(`plus|#FFFFFF|${iconSizes.lg}`)).toBeTruthy();
    });

    it('falls back to the medium icon size', async () => {
      await render(<AppButton label="Save" icon="plus" />);
      const icon = lastButton().icon;
      if (!icon) {
        throw new Error('Expected an icon renderer');
      }

      const view = await render(<>{icon({ color: '#111111' })}</>);

      expect(view.getByText(`plus|#111111|${iconSizes.md}`)).toBeTruthy();
    });
  });

  describe('state and extra props', () => {
    it('is not loading by default', async () => {
      await render(<AppButton label="Save" />);

      expect(lastButton().loading).toBe(false);
    });

    it('shows the loading state', async () => {
      await render(<AppButton label="Save" loading />);

      expect(lastButton().loading).toBe(true);
    });

    it('merges custom styles after its own', async () => {
      await render(
        <AppButton
          label="Save"
          style={customStyles.button}
          contentStyle={customStyles.content}
          labelStyle={customStyles.label}
        />,
      );

      expect(StyleSheet.flatten(lastButton().style as never)).toMatchObject({
        borderRadius: radii.md,
        opacity: 0.5,
      });
      expect(StyleSheet.flatten(lastButton().contentStyle as never)).toMatchObject({
        height: 44,
        minWidth: 120,
      });
      expect(StyleSheet.flatten(lastButton().labelStyle as never)).toMatchObject({
        fontSize: 15,
        letterSpacing: 1,
      });
    });

    it('forwards disabled and accessibility props', async () => {
      const onPress = jest.fn();
      await render(
        <AppButton label="Save" onPress={onPress} disabled accessibilityLabel="Save the form" />,
      );

      expect(lastButton().onPress).toBe(onPress);
      expect(lastButton()).toMatchObject({
        disabled: true,
        accessibilityLabel: 'Save the form',
      });
    });

    it('calls the press handler', async () => {
      const onPress = jest.fn();
      const view = await render(<AppButton label="Save" onPress={onPress} />);

      await fireEvent.press(view.getByTestId('paper-button'));

      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });
});
