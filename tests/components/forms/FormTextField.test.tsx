import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { useForm, useWatch } from 'react-hook-form';

import { FormTextField } from '@/components/forms/FormTextField';

interface FormValues {
  note: unknown;
}

const mockFieldProps: { current: Record<string, unknown> | null } = { current: null };

interface MockInputProps {
  accessibilityLabel?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  onBlur?: () => void;
}

jest.mock('@/components/forms/AppTextInput', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { TextInput } = require('react-native');

  return {
    AppTextInput: (props: MockInputProps) => {
      mockFieldProps.current = props as unknown as Record<string, unknown>;
      return React.createElement(TextInput, {
        accessibilityLabel: props.accessibilityLabel,
        value: props.value,
        onChangeText: props.onChangeText,
        onBlur: props.onBlur,
      });
    },
  };
});

type FieldProps = Omit<Parameters<typeof FormTextField<FormValues>>[0], 'control' | 'name'>;

function Harness({ defaultValue, ...props }: { defaultValue?: unknown } & Partial<FieldProps>) {
  const {
    control,
    formState: { touchedFields },
  } = useForm<FormValues>({ defaultValues: { note: defaultValue } });
  const current = useWatch({ control, name: 'note' });

  return (
    <>
      <FormTextField<FormValues> control={control} name="note" label="Note" {...props} />
      <Text testID="form-value">{JSON.stringify(current ?? null)}</Text>
      <Text testID="touched">{touchedFields.note ? 'yes' : 'no'}</Text>
    </>
  );
}

async function renderHarness(props: { defaultValue?: unknown } & Partial<FieldProps> = {}) {
  return render(<Harness {...props} />);
}

function fieldProp(name: string) {
  return mockFieldProps.current?.[name];
}

describe('FormTextField', () => {
  beforeEach(() => {
    mockFieldProps.current = null;
  });

  describe('value passed to the input', () => {
    it.each([
      ['a non-empty string', 'Rent', 'Rent'],
      ['an empty string', '', ''],
    ])('passes %s through', async (_name, defaultValue, expected) => {
      await renderHarness({ defaultValue });

      expect(fieldProp('value')).toBe(expected);
    });

    it.each([
      ['undefined', undefined],
      ['null', null],
    ])('passes an empty string when the form value is %s', async (_name, defaultValue) => {
      await renderHarness({ defaultValue });

      expect(fieldProp('value')).toBe('');
    });

    it.each([
      ['a number', 42, '42'],
      ['zero', 0, '0'],
      ['a boolean', false, 'false'],
    ])('stringifies the form value when it is %s', async (_name, defaultValue, expected) => {
      await renderHarness({ defaultValue });

      expect(fieldProp('value')).toBe(expected);
    });
  });

  describe('changes', () => {
    it('stores typed text in the form', async () => {
      const view = await renderHarness({ defaultValue: '' });

      await fireEvent.changeText(view.getByLabelText('Note'), 'Rent');

      expect(view.getByTestId('form-value').props.children).toBe('"Rent"');
      expect(fieldProp('value')).toBe('Rent');
    });

    it('stores later edits as text when the original value was not a string', async () => {
      const view = await renderHarness({ defaultValue: 12 });

      expect(fieldProp('value')).toBe('12');

      await fireEvent.changeText(view.getByLabelText('Note'), '12.50');

      expect(view.getByTestId('form-value').props.children).toBe('"12.50"');
      expect(fieldProp('value')).toBe('12.50');
    });

    it('marks the field touched on blur', async () => {
      const view = await renderHarness({ defaultValue: '' });

      expect(view.getByTestId('touched').props.children).toBe('no');

      await fireEvent(view.getByLabelText('Note'), 'blur');

      expect(view.getByTestId('touched').props.children).toBe('yes');
    });
  });

  describe('props forwarded to the input', () => {
    it('forwards the label and defaults the accessibility label to it', async () => {
      await renderHarness();

      expect(fieldProp('label')).toBe('Note');
      expect(fieldProp('accessibilityLabel')).toBe('Note');
    });

    it('prefers an explicit accessibility label', async () => {
      await renderHarness({ accessibilityLabel: 'Transaction note' });

      expect(fieldProp('label')).toBe('Note');
      expect(fieldProp('accessibilityLabel')).toBe('Transaction note');
    });

    it('forwards messages and input options', async () => {
      await renderHarness({
        errorMessage: 'Enter a note',
        helperText: 'Optional',
        placeholder: 'e.g. Grocery Mart',
        secureTextEntry: true,
        autoCapitalize: 'sentences',
        keyboardType: 'decimal-pad',
        textContentType: 'name',
        multiline: true,
        numberOfLines: 3,
      });

      expect(fieldProp('errorMessage')).toBe('Enter a note');
      expect(fieldProp('helperText')).toBe('Optional');
      expect(fieldProp('placeholder')).toBe('e.g. Grocery Mart');
      expect(fieldProp('secureTextEntry')).toBe(true);
      expect(fieldProp('autoCapitalize')).toBe('sentences');
      expect(fieldProp('keyboardType')).toBe('decimal-pad');
      expect(fieldProp('textContentType')).toBe('name');
      expect(fieldProp('multiline')).toBe(true);
      expect(fieldProp('numberOfLines')).toBe(3);
    });

    it('uses the input defaults when options are omitted', async () => {
      await renderHarness();

      expect(fieldProp('secureTextEntry')).toBe(false);
      expect(fieldProp('autoCapitalize')).toBe('none');
      expect(fieldProp('keyboardType')).toBe('default');
      expect(fieldProp('textContentType')).toBe('none');
      expect(fieldProp('multiline')).toBe(false);
    });

    it('leaves optional props undefined when not given', async () => {
      await renderHarness();

      expect(fieldProp('errorMessage')).toBeUndefined();
      expect(fieldProp('helperText')).toBeUndefined();
      expect(fieldProp('placeholder')).toBeUndefined();
      expect(fieldProp('numberOfLines')).toBeUndefined();
    });
  });
});
