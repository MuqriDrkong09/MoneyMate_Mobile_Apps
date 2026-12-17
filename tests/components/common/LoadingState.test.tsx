import { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { LoadingState } from '@/components/common/LoadingState';
import { spacing } from '@/theme';

interface TextProps {
  children?: ReactNode;
  variant?: string;
  style?: unknown;
}

interface IndicatorProps {
  size?: string;
  color?: string;
}

const mockTexts: TextProps[] = [];
const mockIndicators: IndicatorProps[] = [];
const theme = {
  colors: {
    background: '#F8FAFC',
    primary: '#0D9488',
    onSurfaceVariant: '#64748B',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');

  return {
    ...jest.requireActual('react-native-paper'),
    useTheme: () => theme,
    ActivityIndicator: (props: IndicatorProps) => {
      mockIndicators.push(props);
      return React.createElement(View, { testID: 'loading-indicator' });
    },
    Text: ({ children, variant, style }: TextProps) => {
      mockTexts.push({ children, variant, style });
      return React.createElement(Text, { style }, children);
    },
  };
});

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

describe('LoadingState', () => {
  beforeEach(() => {
    mockTexts.length = 0;
    mockIndicators.length = 0;
  });

  it('shows the default message and a large progress indicator', async () => {
    const view = await render(<LoadingState />);
    const progress = view.getByLabelText('Loading…');

    expect(view.getByText('Loading…')).toBeTruthy();
    expect(progress.props.accessibilityRole).toBe('progressbar');
    expect(textByValueAndVariant('Loading…', 'bodyMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(textByValueAndVariant('Loading…', 'bodyMedium').style as never),
    ).toEqual({
      marginTop: spacing.md,
      textAlign: 'center',
      color: theme.colors.onSurfaceVariant,
    });
    expect(mockIndicators.at(-1)).toEqual({ size: 'large', color: theme.colors.primary });
    expect(StyleSheet.flatten(view.getByTestId('loading-indicator').parent?.props.style)).toEqual({
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xxl,
      backgroundColor: theme.colors.background,
    });
  });

  it('uses a custom message for the text and the progress label', async () => {
    const view = await render(<LoadingState message="Saving your changes…" />);

    expect(view.getByText('Saving your changes…')).toBeTruthy();
    expect(view.getByLabelText('Saving your changes…').props.accessibilityRole).toBe('progressbar');
    expect(textByValueAndVariant('Saving your changes…', 'bodyMedium')).toBeTruthy();
    expect(view.queryByText('Loading…')).toBeNull();
    expect(view.queryByLabelText('Loading…')).toBeNull();
  });

  it('keeps an empty message when one is passed', async () => {
    const view = await render(<LoadingState message="" />);
    const progress = view.getByTestId('loading-indicator').parent;

    expect(progress?.props.accessibilityLabel).toBe('');
    expect(progress?.props.accessibilityRole).toBe('progressbar');
    expect(view.queryByText('Loading…')).toBeNull();
    expect(textByValueAndVariant('', 'bodyMedium')).toBeTruthy();
  });
});
