import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { useForm, useWatch } from 'react-hook-form';

import { FormDatePickerField } from '@/components/forms/FormDatePickerField';

interface FormValues {
  dueDate: unknown;
}

const mockFieldProps: { current: Record<string, unknown> | null } = { current: null };

jest.mock('@/components/forms/DatePickerField', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text: RNText, View } = require('react-native');

  return {
    DatePickerField: (props: { onChange: (value: string | null) => void }) => {
      mockFieldProps.current = props as unknown as Record<string, unknown>;
      return React.createElement(
        View,
        null,
        React.createElement(
          Pressable,
          { accessibilityLabel: 'choose-date', onPress: () => props.onChange('2026-06-15') },
          React.createElement(RNText, null, 'choose'),
        ),
        React.createElement(
          Pressable,
          { accessibilityLabel: 'clear-date', onPress: () => props.onChange(null) },
          React.createElement(RNText, null, 'clear'),
        ),
      );
    },
  };
});

type FieldProps = Omit<Parameters<typeof FormDatePickerField<FormValues>>[0], 'control' | 'name'>;

function Harness({ defaultValue, ...props }: { defaultValue?: unknown } & Partial<FieldProps>) {
  const { control } = useForm<FormValues>({ defaultValues: { dueDate: defaultValue } });
  const current = useWatch({ control, name: 'dueDate' });

  return (
    <>
      <FormDatePickerField<FormValues>
        control={control}
        name="dueDate"
        label="Due date"
        {...props}
      />
      <Text testID="form-value">{JSON.stringify(current ?? null)}</Text>
    </>
  );
}

async function renderHarness(props: { defaultValue?: unknown } & Partial<FieldProps> = {}) {
  return render(<Harness {...props} />);
}

function fieldProp(name: string) {
  return mockFieldProps.current?.[name];
}

describe('FormDatePickerField', () => {
  beforeEach(() => {
    mockFieldProps.current = null;
  });

  describe('value passed to the picker', () => {
    it('passes a non-empty date string through', async () => {
      await renderHarness({ defaultValue: '2026-06-15' });

      expect(fieldProp('value')).toBe('2026-06-15');
    });

    it.each([
      ['an empty string', ''],
      ['undefined', undefined],
      ['null', null],
      ['a number', 20260615],
      ['a Date object', new Date(2026, 5, 15)],
    ])('passes null when the form value is %s', async (_name, defaultValue) => {
      await renderHarness({ defaultValue });

      expect(fieldProp('value')).toBeNull();
    });
  });

  describe('changes', () => {
    it('stores the chosen date in the form', async () => {
      const view = await renderHarness({ defaultValue: '' });

      await fireEvent.press(view.getByLabelText('choose-date'));

      expect(view.getByTestId('form-value').props.children).toBe('"2026-06-15"');
      expect(fieldProp('value')).toBe('2026-06-15');
    });

    it('stores an empty string when the date is cleared', async () => {
      const view = await renderHarness({ defaultValue: '2026-06-15' });

      await fireEvent.press(view.getByLabelText('clear-date'));

      expect(view.getByTestId('form-value').props.children).toBe('""');
      expect(fieldProp('value')).toBeNull();
    });
  });

  describe('props forwarded to the picker', () => {
    it('forwards the label and defaults the accessibility label to it', async () => {
      await renderHarness();

      expect(fieldProp('label')).toBe('Due date');
      expect(fieldProp('accessibilityLabel')).toBe('Due date');
    });

    it('prefers an explicit accessibility label', async () => {
      await renderHarness({ accessibilityLabel: 'Choose due date' });

      expect(fieldProp('accessibilityLabel')).toBe('Choose due date');
    });

    it('forwards messages and date limits', async () => {
      const minimumDate = new Date(2026, 0, 1);
      const maximumDate = new Date(2026, 11, 31);

      await renderHarness({
        errorMessage: 'Pick a date',
        helperText: 'Optional',
        minimumDate,
        maximumDate,
      });

      expect(fieldProp('errorMessage')).toBe('Pick a date');
      expect(fieldProp('helperText')).toBe('Optional');
      expect(fieldProp('minimumDate')).toBe(minimumDate);
      expect(fieldProp('maximumDate')).toBe(maximumDate);
    });

    it('leaves optional props undefined when not given', async () => {
      await renderHarness();

      expect(fieldProp('errorMessage')).toBeUndefined();
      expect(fieldProp('helperText')).toBeUndefined();
      expect(fieldProp('minimumDate')).toBeUndefined();
      expect(fieldProp('maximumDate')).toBeUndefined();
    });

    it('does not make the picker clearable', async () => {
      await renderHarness({ defaultValue: '2026-06-15' });

      expect(fieldProp('clearable')).toBeUndefined();
    });
  });
});
