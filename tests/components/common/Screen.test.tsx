import { type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, Text, type ViewStyle } from 'react-native';
import { render, type RenderResult } from '@testing-library/react-native';

import { Screen } from '@/components/common/Screen';
import { spacing } from '@/theme';

const mockLayout: {
  horizontalGutter: number;
  contentMaxWidth: number;
  isCompact: boolean;
} = {
  horizontalGutter: spacing.xl,
  contentMaxWidth: 390,
  isCompact: true,
};

const mockInsets = { top: 0, right: 0, bottom: 34, left: 0 };

const theme = {
  colors: {
    background: '#F8FAFC',
    primary: '#0D9488',
  },
};

jest.mock('@/hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => mockLayout,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => mockInsets,
}));

jest.mock('react-native-paper', () => ({
  ...jest.requireActual('react-native-paper'),
  useTheme: () => theme,
}));

interface HostNode {
  props: Record<string, unknown>;
  parent: HostNode | null;
}

function contentLayout(bottomInset = true, contentStyle?: ViewStyle) {
  const paddingBottom =
    (bottomInset ? spacing.xxxl : spacing.lg) + (bottomInset ? 0 : mockInsets.bottom);

  return {
    flexGrow: 1,
    paddingHorizontal: mockLayout.horizontalGutter,
    paddingTop: mockLayout.isCompact ? spacing.xl : spacing.xxl,
    paddingBottom,
    maxWidth: mockLayout.contentMaxWidth,
    width: '100%',
    alignSelf: 'center',
    ...contentStyle,
  };
}

function containerLayout(style?: ViewStyle) {
  return {
    flex: 1,
    backgroundColor: theme.colors.background,
    ...style,
  };
}

function ancestor(node: HostNode | null, predicate: (candidate: HostNode) => boolean): HostNode {
  let current = node;
  while (current) {
    if (predicate(current)) {
      return current;
    }
    current = current.parent;
  }
  throw new Error('Screen host was not found');
}

function staticScreen(view: RenderResult) {
  return ancestor(view.getByText('Balance') as unknown as HostNode, (node) => {
    const style = StyleSheet.flatten(node.props.style as ViewStyle);
    return style?.flex === 1 && style?.flexGrow === 1;
  });
}

function scrollingScreen(view: RenderResult) {
  return ancestor(view.getByText('Balance') as unknown as HostNode, (node) => {
    return node.props.keyboardShouldPersistTaps === 'handled';
  });
}

function renderScreen(props: Partial<ComponentProps<typeof Screen>> = {}) {
  return render(
    <Screen {...props}>
      <Text>Balance</Text>
    </Screen>,
  );
}

describe('Screen', () => {
  beforeEach(() => {
    mockLayout.horizontalGutter = spacing.xl;
    mockLayout.contentMaxWidth = 390;
    mockLayout.isCompact = true;
    mockInsets.bottom = 34;
  });

  it('lays out children with compact spacing and the default bottom inset', async () => {
    const view = await renderScreen();
    const screen = staticScreen(view);

    expect(view.getByText('Balance')).toBeTruthy();
    expect(StyleSheet.flatten(screen.props.style as ViewStyle)).toEqual({
      ...containerLayout(),
      ...contentLayout(),
    });
    expect(screen.props.refreshControl).toBeUndefined();
  });

  it('uses regular spacing when the layout is not compact', async () => {
    mockLayout.isCompact = false;
    mockLayout.horizontalGutter = spacing.xxxl;
    mockLayout.contentMaxWidth = 720;
    const view = await renderScreen();

    expect(StyleSheet.flatten(staticScreen(view).props.style as ViewStyle)).toEqual({
      ...containerLayout(),
      ...contentLayout(),
    });
  });

  it('adds the safe-area inset when the extra bottom inset is off', async () => {
    const view = await renderScreen({ bottomInset: false });

    const style = StyleSheet.flatten(staticScreen(view).props.style as ViewStyle);

    expect(style?.paddingBottom).toBe(spacing.lg + mockInsets.bottom);
  });

  it('merges container and content style overrides', async () => {
    const view = await renderScreen({
      style: { opacity: 0.9 },
      contentStyle: { gap: 12, maxWidth: 480 },
    });

    expect(StyleSheet.flatten(staticScreen(view).props.style as ViewStyle)).toEqual({
      ...containerLayout({ opacity: 0.9 }),
      ...contentLayout(true, { gap: 12, maxWidth: 480 }),
    });
  });

  it('ignores refresh props when the screen does not scroll', async () => {
    const view = await renderScreen({ onRefresh: jest.fn(), refreshing: true });
    const screen = staticScreen(view);

    expect(screen.props.refreshControl).toBeUndefined();
    expect(screen.props.keyboardShouldPersistTaps).toBeUndefined();
  });

  describe('scrolling', () => {
    it('scrolls the content and keeps taps available', async () => {
      const view = await renderScreen({
        scrollable: true,
        style: { opacity: 0.9 },
        contentStyle: { gap: 12 },
      });
      const screen = scrollingScreen(view);

      expect(view.getByText('Balance')).toBeTruthy();
      expect(screen.props.showsVerticalScrollIndicator).toBe(false);
      expect(screen.props.refreshControl).toBeUndefined();
      expect(StyleSheet.flatten(screen.props.style as ViewStyle)).toEqual(
        containerLayout({ opacity: 0.9 }),
      );
      expect(StyleSheet.flatten(screen.props.contentContainerStyle as ViewStyle)).toEqual(
        contentLayout(true, { gap: 12 }),
      );
    });

    it('attaches a refresh control when a refresh handler is given', async () => {
      const onRefresh = jest.fn();
      const view = await renderScreen({ scrollable: true, refreshing: true, onRefresh });
      const control = scrollingScreen(view).props.refreshControl as ReactNode & {
        props: { refreshing: boolean; onRefresh: () => void; tintColor: string; colors: string[] };
      };

      expect(control.props).toMatchObject({
        refreshing: true,
        onRefresh,
        tintColor: theme.colors.primary,
        colors: [theme.colors.primary],
      });
    });

    it('leaves the refresh control at rest when refreshing is omitted', async () => {
      const view = await renderScreen({ scrollable: true, onRefresh: jest.fn() });
      const control = scrollingScreen(view).props.refreshControl as {
        props: { refreshing: boolean };
      };

      expect(control.props.refreshing).toBe(false);
    });
  });
});
