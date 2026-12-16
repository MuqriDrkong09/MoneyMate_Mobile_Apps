import { Platform } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { DatePickerField, type DatePickerFieldProps } from '@/components/forms/DatePickerField';
import { formatDateOnlyLabel, toDateOnlyString } from '@/utils/date';

interface AndroidOpenOptions {
  value: Date;
  mode: string;
  minimumDate?: Date;
  maximumDate?: Date;
  onChange: (event: { type: string }, selected?: Date) => void;
}

const mockAndroidOpen = jest.fn();
const mockPickerProps: { current: Record<string, unknown> | null } = { current: null };

// Replace the shared stub from jest.setup.ts with one the tests can drive.
jest.mock('@react-native-community/datetimepicker', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text, View } = require('react-native');

  function Picker(props: {
    onChange: (event: object, selected?: Date) => void;
    [key: string]: unknown;
  }) {
    mockPickerProps.current = props;
    return React.createElement(
      View,
      { testID: 'ios-picker' },
      React.createElement(
        Pressable,
        {
          accessibilityLabel: 'pick-july-4',
          onPress: () => props.onChange({}, new Date(2026, 6, 4)),
        },
        React.createElement(Text, null, 'pick'),
      ),
      React.createElement(
        Pressable,
        { accessibilityLabel: 'pick-nothing', onPress: () => props.onChange({}, undefined) },
        React.createElement(Text, null, 'nothing'),
      ),
    );
  }

  return {
    __esModule: true,
    default: Picker,
    DateTimePickerAndroid: { open: (options: unknown) => mockAndroidOpen(options) },
  };
});

function setPlatform(os: 'ios' | 'android' | 'web') {
  jest.replaceProperty(Platform, 'OS', os);
}

async function renderField(props: Partial<DatePickerFieldProps> = {}) {
  const onChange = jest.fn();
  const view = await render(
    <PaperProvider>
      <DatePickerField label="Due date" value={null} onChange={onChange} {...props} />
    </PaperProvider>,
  );
  return { view, onChange };
}

type Ancestor = { props: Record<string, unknown>; parent: Ancestor | null };

/** Walk up from a rendered element and collect ancestors that define the given prop. */
function ancestorsWithProp(element: unknown, prop: string): Ancestor[] {
  const found: Ancestor[] = [];
  let current = (element as Ancestor).parent;
  while (current) {
    if (typeof current.props[prop] === 'function') {
      found.push(current);
    }
    current = current.parent;
  }
  return found;
}

function lastAndroidOptions(): AndroidOpenOptions {
  const call = mockAndroidOpen.mock.calls.at(-1);
  if (!call) {
    throw new Error('DateTimePickerAndroid.open was not called');
  }
  return call[0] as AndroidOpenOptions;
}

describe('DatePickerField', () => {
  beforeEach(() => {
    mockAndroidOpen.mockClear();
    mockPickerProps.current = null;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('display (native)', () => {
    beforeEach(() => setPlatform('android'));

    it('shows the placeholder when there is no value', async () => {
      const { view } = await renderField();

      expect(view.getByPlaceholderText('Select date')).toBeTruthy();
      expect(view.getByDisplayValue('')).toBeTruthy();
    });

    it('shows a custom placeholder', async () => {
      const { view } = await renderField({ placeholder: 'Pick a day' });

      expect(view.getByPlaceholderText('Pick a day')).toBeTruthy();
    });

    it('shows the formatted date when there is a value', async () => {
      const { view } = await renderField({ value: '2026-06-15' });

      expect(view.getByDisplayValue(formatDateOnlyLabel('2026-06-15'))).toBeTruthy();
    });

    it('uses the label as the button accessibility label by default', async () => {
      const { view } = await renderField();

      expect(view.getByLabelText('Due date')).toBeTruthy();
    });

    it('prefers an explicit accessibility label', async () => {
      const { view } = await renderField({ accessibilityLabel: 'Choose due date' });

      expect(view.getByLabelText('Choose due date')).toBeTruthy();
      expect(view.queryByLabelText('Due date')).toBeNull();
    });
  });

  describe('helper area', () => {
    beforeEach(() => setPlatform('android'));

    it('shows the error message', async () => {
      const { view } = await renderField({ errorMessage: 'Pick a date' });

      expect(view.getByText('Pick a date')).toBeTruthy();
    });

    it('shows the helper text when there is no error', async () => {
      const { view } = await renderField({ helperText: 'Optional' });

      expect(view.getByText('Optional')).toBeTruthy();
    });

    it('prefers the error over the helper text', async () => {
      const { view } = await renderField({ errorMessage: 'Pick a date', helperText: 'Optional' });

      expect(view.getByText('Pick a date')).toBeTruthy();
      expect(view.queryByText('Optional')).toBeNull();
    });

    it('shows neither when none is given', async () => {
      const { view } = await renderField();

      expect(view.queryByText('Pick a date')).toBeNull();
      expect(view.queryByText('Optional')).toBeNull();
    });
  });

  describe('clear button', () => {
    beforeEach(() => setPlatform('android'));

    it('is hidden unless the field is clearable', async () => {
      const { view } = await renderField({ value: '2026-06-15' });

      expect(view.queryByLabelText('Clear Due date')).toBeNull();
    });

    it('is hidden when clearable but empty', async () => {
      const { view } = await renderField({ clearable: true });

      expect(view.queryByLabelText('Clear Due date')).toBeNull();
    });

    it('clears the value when pressed', async () => {
      const { view, onChange } = await renderField({ clearable: true, value: '2026-06-15' });

      await fireEvent.press(view.getByLabelText('Clear Due date'));

      expect(onChange).toHaveBeenCalledWith(null);
    });
  });

  describe('Android', () => {
    beforeEach(() => setPlatform('android'));

    it('opens the native date dialog with the current value and limits', async () => {
      const minimumDate = new Date(2026, 0, 1);
      const maximumDate = new Date(2026, 11, 31);
      const { view } = await renderField({ value: '2026-06-15', minimumDate, maximumDate });

      await fireEvent.press(view.getByLabelText('Due date'));

      expect(mockAndroidOpen).toHaveBeenCalledTimes(1);
      const options = lastAndroidOptions();
      expect(options.mode).toBe('date');
      expect(toDateOnlyString(options.value)).toBe('2026-06-15');
      expect(options.minimumDate).toBe(minimumDate);
      expect(options.maximumDate).toBe(maximumDate);
    });

    it('opens on today when there is no value', async () => {
      const { view } = await renderField();

      await fireEvent.press(view.getByLabelText('Due date'));

      expect(toDateOnlyString(lastAndroidOptions().value)).toBe(toDateOnlyString(new Date()));
    });

    it('falls back to today when the stored value is not a valid date', async () => {
      const { view } = await renderField({ value: 'not-a-date' });

      await fireEvent.press(view.getByLabelText('Due date'));

      const { value } = lastAndroidOptions();
      expect(value).toBeInstanceOf(Date);
      expect(Number.isNaN(value.getTime())).toBe(false);
      expect(toDateOnlyString(value)).toBe(toDateOnlyString(new Date()));
    });

    it('reports the chosen date as a date-only string', async () => {
      const { view, onChange } = await renderField();
      await fireEvent.press(view.getByLabelText('Due date'));

      lastAndroidOptions().onChange({ type: 'set' }, new Date(2026, 8, 3));

      expect(onChange).toHaveBeenCalledWith('2026-09-03');
    });

    it('ignores a dismissed dialog', async () => {
      const { view, onChange } = await renderField();
      await fireEvent.press(view.getByLabelText('Due date'));

      lastAndroidOptions().onChange({ type: 'dismissed' }, new Date(2026, 8, 3));

      expect(onChange).not.toHaveBeenCalled();
    });

    it('ignores a result without a date', async () => {
      const { view, onChange } = await renderField();
      await fireEvent.press(view.getByLabelText('Due date'));

      lastAndroidOptions().onChange({ type: 'set' }, undefined);

      expect(onChange).not.toHaveBeenCalled();
    });

    it('does not render the iOS sheet', async () => {
      const { view } = await renderField();
      await fireEvent.press(view.getByLabelText('Due date'));

      expect(view.queryByText('Done')).toBeNull();
      expect(view.queryByTestId('ios-picker')).toBeNull();
    });
  });

  describe('iOS', () => {
    beforeEach(() => setPlatform('ios'));

    async function openSheet(props: Partial<DatePickerFieldProps> = {}) {
      const rendered = await renderField(props);
      await fireEvent.press(rendered.view.getByLabelText('Due date'));
      return rendered;
    }

    it('keeps the sheet closed until the field is pressed', async () => {
      const { view } = await renderField();

      expect(view.queryByText('Done')).toBeNull();
      expect(view.queryByTestId('ios-picker')).toBeNull();
      expect(mockAndroidOpen).not.toHaveBeenCalled();
    });

    it('opens a sheet with the picker, title and actions', async () => {
      const minimumDate = new Date(2026, 0, 1);
      const maximumDate = new Date(2026, 11, 31);
      const { view } = await openSheet({ value: '2026-06-15', minimumDate, maximumDate });

      expect(view.getByTestId('ios-picker')).toBeTruthy();
      expect(view.getByText('Done')).toBeTruthy();
      expect(view.getByText('Cancel')).toBeTruthy();
      // Once in the input label and once as the sheet title.
      expect(view.getAllByText('Due date').length).toBeGreaterThanOrEqual(2);
      expect(mockPickerProps.current).toMatchObject({
        mode: 'date',
        display: 'spinner',
        minimumDate,
        maximumDate,
      });
      expect(toDateOnlyString(mockPickerProps.current?.value as Date)).toBe('2026-06-15');
    });

    it('confirms the existing value when Done is pressed without changes', async () => {
      const { view, onChange } = await openSheet({ value: '2026-06-15' });

      await fireEvent.press(view.getByText('Done'));

      expect(onChange).toHaveBeenCalledWith('2026-06-15');
      await waitFor(() => expect(view.queryByText('Done')).toBeNull());
    });

    it('confirms today when Done is pressed on an empty field', async () => {
      const { view, onChange } = await openSheet();

      await fireEvent.press(view.getByText('Done'));

      expect(onChange).toHaveBeenCalledWith(toDateOnlyString(new Date()));
    });

    it('confirms the date picked in the spinner', async () => {
      const { view, onChange } = await openSheet({ value: '2026-06-15' });

      await fireEvent.press(view.getByLabelText('pick-july-4'));
      await fireEvent.press(view.getByText('Done'));

      expect(onChange).toHaveBeenCalledWith('2026-07-04');
    });

    it('keeps the previous draft when the spinner reports no date', async () => {
      const { view, onChange } = await openSheet({ value: '2026-06-15' });

      await fireEvent.press(view.getByLabelText('pick-nothing'));
      await fireEvent.press(view.getByText('Done'));

      expect(onChange).toHaveBeenCalledWith('2026-06-15');
    });

    it('closes without changing the value on Cancel', async () => {
      const { view, onChange } = await openSheet({ value: '2026-06-15' });
      await fireEvent.press(view.getByLabelText('pick-july-4'));

      await fireEvent.press(view.getByText('Cancel'));

      expect(onChange).not.toHaveBeenCalled();
      await waitFor(() => expect(view.queryByText('Done')).toBeNull());
    });

    it('discards an unconfirmed pick the next time the sheet opens', async () => {
      const { view, onChange } = await openSheet({ value: '2026-06-15' });
      await fireEvent.press(view.getByLabelText('pick-july-4'));
      await fireEvent.press(view.getByText('Cancel'));
      await waitFor(() => expect(view.queryByText('Done')).toBeNull());

      await fireEvent.press(view.getByLabelText('Due date'));
      await fireEvent.press(view.getByText('Done'));

      expect(onChange).toHaveBeenCalledWith('2026-06-15');
    });

    it('closes when the backdrop is pressed', async () => {
      const { view, onChange } = await openSheet({ value: '2026-06-15' });
      const sheetTitle = view.getAllByText('Due date').at(-1);
      if (!sheetTitle) {
        throw new Error('sheet title not found');
      }
      // Pressable hosts above the title: first the sheet, then the full-screen backdrop.
      const [, backdrop] = ancestorsWithProp(sheetTitle, 'onClick');

      await fireEvent.press(backdrop as unknown as Parameters<typeof fireEvent.press>[0]);

      expect(onChange).not.toHaveBeenCalled();
      await waitFor(() => expect(view.queryByText('Done')).toBeNull());
    });

    it('stays open when the sheet itself is pressed', async () => {
      const { view } = await openSheet({ value: '2026-06-15' });
      const sheetTitle = view.getAllByText('Due date').at(-1);
      if (!sheetTitle) {
        throw new Error('sheet title not found');
      }
      const stopPropagation = jest.fn();

      await fireEvent.press(sheetTitle, { stopPropagation });

      expect(stopPropagation).toHaveBeenCalledTimes(1);
      expect(view.getByText('Done')).toBeTruthy();
    });

    it('closes when the system requests it (hardware back)', async () => {
      const { view, onChange } = await openSheet({ value: '2026-06-15' });

      const sheetTitle = view.getAllByText('Due date').at(-1);
      if (!sheetTitle) {
        throw new Error('sheet title not found');
      }
      const [modal] = ancestorsWithProp(sheetTitle, 'onRequestClose');

      await act(async () => {
        (modal.props.onRequestClose as () => void)();
      });

      expect(onChange).not.toHaveBeenCalled();
      await waitFor(() => expect(view.queryByText('Done')).toBeNull());
    });
  });

  describe('web', () => {
    beforeEach(() => setPlatform('web'));

    it('renders a labelled native date input with the current value', async () => {
      const { view } = await renderField({ value: '2026-06-15' });

      const input = view.getByLabelText('Due date');
      expect(input.type).toBe('input');
      expect(input.props.type).toBe('date');
      expect(input.props.value).toBe('2026-06-15');
      expect(view.getByText('Due date')).toBeTruthy();
    });

    it('uses an empty value and no limits by default', async () => {
      const { view } = await renderField();

      const input = view.getByLabelText('Due date');
      expect(input.props.value).toBe('');
      expect(input.props.min).toBeUndefined();
      expect(input.props.max).toBeUndefined();
    });

    it('passes the minimum and maximum dates as date-only strings', async () => {
      const { view } = await renderField({
        minimumDate: new Date(2026, 0, 1),
        maximumDate: new Date(2026, 11, 31),
      });

      const input = view.getByLabelText('Due date');
      expect(input.props.min).toBe('2026-01-01');
      expect(input.props.max).toBe('2026-12-31');
    });

    it('prefers an explicit accessibility label', async () => {
      const { view } = await renderField({ accessibilityLabel: 'Choose due date' });

      expect(view.getByLabelText('Choose due date')).toBeTruthy();
    });

    it('reports the typed date', async () => {
      const { view, onChange } = await renderField();

      await fireEvent(view.getByLabelText('Due date'), 'change', {
        target: { value: '2026-09-03' },
      });

      expect(onChange).toHaveBeenCalledWith('2026-09-03');
    });

    it('reports null when the input is cleared', async () => {
      const { view, onChange } = await renderField({ value: '2026-06-15' });

      await fireEvent(view.getByLabelText('Due date'), 'change', { target: { value: '' } });

      expect(onChange).toHaveBeenCalledWith(null);
    });

    it('highlights an error with the theme error color', async () => {
      const { view } = await renderField({ errorMessage: 'Pick a date' });

      const withError = view.getByLabelText('Due date').props.style.border as string;
      await view.unmount();

      const { view: plain } = await renderField();
      const withoutError = plain.getByLabelText('Due date').props.style.border as string;

      expect(withError).not.toBe(withoutError);
      expect(view.queryByText('Pick a date')).toBeNull();
    });

    it('supports the clear button', async () => {
      const { view, onChange } = await renderField({ clearable: true, value: '2026-06-15' });

      await fireEvent.press(view.getByLabelText('Clear Due date'));

      expect(onChange).toHaveBeenCalledWith(null);
    });

    it('does not render the iOS modal or open the Android dialog', async () => {
      const { view } = await renderField();

      expect(view.queryByText('Done')).toBeNull();
      expect(view.queryByTestId('ios-picker')).toBeNull();
      expect(mockAndroidOpen).not.toHaveBeenCalled();
    });
  });
});
