import { Animated, StyleSheet, type ViewStyle } from 'react-native';
import { render, type RenderResult } from '@testing-library/react-native';

import { Skeleton, SkeletonCard } from '@/components/common/Skeleton';
import { radii, spacing } from '@/theme';

const theme = {
  colors: {
    surfaceVariant: '#E2E8F0',
  },
};

const looped = {
  start: jest.fn(),
  stop: jest.fn(),
};

jest.mock('react-native-paper', () => ({
  ...jest.requireActual('react-native-paper'),
  useTheme: () => theme,
}));

function bones(view: RenderResult) {
  return view.container.queryAll((node) => {
    const style = StyleSheet.flatten(node.props.style);
    return style?.backgroundColor === theme.colors.surfaceVariant;
  });
}

function boneStyle(node: ReturnType<typeof bones>[number]) {
  return StyleSheet.flatten(node.props.style) as ViewStyle;
}

const styles = StyleSheet.create({
  offset: { marginTop: spacing.sm },
  compact: { height: 24, width: 80 },
});

describe('Skeleton', () => {
  let timing: jest.Spied<typeof Animated.timing>;

  beforeEach(() => {
    looped.start.mockClear();
    looped.stop.mockClear();
    timing = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
        }) as unknown as ReturnType<typeof Animated.timing>,
    );
    jest.spyOn(Animated, 'sequence').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
        }) as unknown as ReturnType<typeof Animated.sequence>,
    );
    jest
      .spyOn(Animated, 'loop')
      .mockReturnValue(looped as unknown as ReturnType<typeof Animated.loop>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders a full-width pulse with the default size', async () => {
    const view = await render(<Skeleton />);
    const style = boneStyle(bones(view)[0]);

    expect(bones(view)).toHaveLength(1);
    expect(style).toMatchObject({
      width: '100%',
      height: 16,
      borderRadius: radii.sm,
      backgroundColor: theme.colors.surfaceVariant,
    });
    expect(looped.start).toHaveBeenCalledTimes(1);
    expect(timing).toHaveBeenNthCalledWith(1, expect.anything(), {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    });
    expect(timing).toHaveBeenNthCalledWith(2, timing.mock.calls[0][0], {
      toValue: 0.4,
      duration: 700,
      useNativeDriver: true,
    });
  });

  it('accepts a custom size and style', async () => {
    const view = await render(
      <Skeleton width={120} height={32} borderRadius={radii.md} style={styles.offset} />,
    );

    expect(boneStyle(bones(view)[0])).toMatchObject({
      width: 120,
      height: 32,
      borderRadius: radii.md,
      marginTop: spacing.sm,
      backgroundColor: theme.colors.surfaceVariant,
    });
  });

  it('lets a style override the default size', async () => {
    const view = await render(<Skeleton style={styles.compact} />);

    expect(boneStyle(bones(view)[0])).toMatchObject({
      width: 80,
      height: 24,
      borderRadius: radii.sm,
    });
  });

  it('stops the pulse when the skeleton unmounts', async () => {
    const view = await render(<Skeleton />);

    await view.unmount();

    expect(looped.stop).toHaveBeenCalledTimes(1);
  });
});

describe('SkeletonCard', () => {
  beforeEach(() => {
    jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
        }) as unknown as ReturnType<typeof Animated.timing>,
    );
    jest.spyOn(Animated, 'sequence').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
        }) as unknown as ReturnType<typeof Animated.sequence>,
    );
    jest
      .spyOn(Animated, 'loop')
      .mockReturnValue(looped as unknown as ReturnType<typeof Animated.loop>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lays out an avatar, two text lines, and an amount', async () => {
    const view = await render(<SkeletonCard />);
    const [avatar, title, subtitle, amount] = bones(view);
    const card = avatar?.parent;
    const meta = card?.children.find((child) => {
      return typeof child !== 'string' && StyleSheet.flatten(child.props.style)?.flex === 1;
    });

    expect(bones(view)).toHaveLength(4);
    expect(boneStyle(avatar)).toMatchObject({
      width: 44,
      height: 44,
      borderRadius: radii.full,
    });
    expect(boneStyle(title)).toMatchObject({ width: '70%', height: 14 });
    expect(boneStyle(subtitle)).toMatchObject({
      width: '45%',
      height: 12,
      marginTop: spacing.sm,
    });
    expect(boneStyle(amount)).toMatchObject({ width: 64, height: 14 });
    expect(StyleSheet.flatten(card?.props.style)).toEqual({
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.md,
    });
    expect(
      StyleSheet.flatten(meta && typeof meta !== 'string' ? meta.props.style : undefined),
    ).toEqual({
      flex: 1,
    });
  });
});
