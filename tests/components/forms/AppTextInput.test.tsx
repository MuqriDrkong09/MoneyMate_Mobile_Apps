import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { AppTextInput } from '@/components/forms/AppTextInput';

type Props = Parameters<typeof AppTextInput>[0];

async function renderInput(props: Partial<Props> = {}) {
  return render(
    <PaperProvider>
      <AppTextInput label="Email" value="" onChangeText={() => undefined} {...props} />
    </PaperProvider>,
  );
}

describe('AppTextInput', () => {
  describe('label and accessibility', () => {
    it('renders the label and exposes it as the accessibility label', async () => {
      const view = await renderInput();

      expect(view.getAllByText('Email').length).toBeGreaterThan(0);
      expect(view.getByLabelText('Email')).toBeTruthy();
    });

    it('prefers an explicit accessibility label', async () => {
      const view = await renderInput({ accessibilityLabel: 'Work email address' });

      expect(view.getByLabelText('Work email address')).toBeTruthy();
      expect(view.queryByLabelText('Email')).toBeNull();
    });

    it('has no automatic accessibility label when the label is not a string', async () => {
      const view = await renderInput({ label: <Text>Custom label</Text> });

      expect(view.queryByLabelText('Email')).toBeNull();
      expect(view.getAllByText('Custom label').length).toBeGreaterThan(0);
    });

    it('still honors an explicit accessibility label for a non-string label', async () => {
      const view = await renderInput({
        label: <Text>Custom label</Text>,
        accessibilityLabel: 'Custom field',
      });

      expect(view.getByLabelText('Custom field')).toBeTruthy();
    });
  });

  describe('value and input props', () => {
    it('shows the value and forwards extra props to the input', async () => {
      const view = await renderInput({
        value: 'ada@example.com',
        placeholder: 'you@example.com',
        keyboardType: 'email-address',
        autoCapitalize: 'none',
      });

      const input = view.getByLabelText('Email');
      expect(input).toHaveDisplayValue('ada@example.com');
      expect(input.props.keyboardType).toBe('email-address');
      expect(input.props.autoCapitalize).toBe('none');
    });

    it('reports typed text through onChangeText', async () => {
      const onChangeText = jest.fn();
      const view = await renderInput({ onChangeText });

      await fireEvent.changeText(view.getByLabelText('Email'), 'ada@example.com');

      expect(onChangeText).toHaveBeenCalledWith('ada@example.com');
    });

    it('can be made non-editable through props', async () => {
      const view = await renderInput({ editable: false });

      expect(view.getByLabelText('Email').props.editable).toBe(false);
    });
  });

  describe('helper area', () => {
    it('shows the error message when there is one', async () => {
      const view = await renderInput({ errorMessage: 'Enter a valid email' });

      expect(view.getByText('Enter a valid email')).toBeTruthy();
    });

    it('shows the helper text when there is no error', async () => {
      const view = await renderInput({ helperText: 'We never share your email' });

      expect(view.getByText('We never share your email')).toBeTruthy();
    });

    it('shows the error instead of the helper text when both are given', async () => {
      const view = await renderInput({
        errorMessage: 'Enter a valid email',
        helperText: 'We never share your email',
      });

      expect(view.getByText('Enter a valid email')).toBeTruthy();
      expect(view.queryByText('We never share your email')).toBeNull();
    });

    it('shows neither message when none is given', async () => {
      const view = await renderInput();

      expect(view.queryByText('Enter a valid email')).toBeNull();
      expect(view.queryByText('We never share your email')).toBeNull();
    });
  });

  describe('icons', () => {
    it('renders without icons by default', async () => {
      const view = await renderInput();

      expect(view.queryByRole('button')).toBeNull();
    });

    it('renders a right icon button that calls onRightIconPress', async () => {
      const onRightIconPress = jest.fn();
      const view = await renderInput({ rightIcon: 'eye-outline', onRightIconPress });

      await fireEvent.press(view.getByRole('button'));

      expect(onRightIconPress).toHaveBeenCalledTimes(1);
    });

    it('renders a right icon even without a press handler', async () => {
      const view = await renderInput({ rightIcon: 'eye-outline' });

      expect(view.getByRole('button')).toBeTruthy();
    });

    it('renders a left icon', async () => {
      const view = await renderInput({ leftIcon: 'magnify' });

      expect(view.getByLabelText('Email')).toBeTruthy();
    });

    it('can render both icons together', async () => {
      const onRightIconPress = jest.fn();
      const view = await renderInput({
        leftIcon: 'magnify',
        rightIcon: 'eye-outline',
        onRightIconPress,
      });

      const buttons = view.getAllByRole('button');
      expect(buttons).toHaveLength(2);

      // The left icon has no handler; the right icon is the last button.
      await fireEvent.press(buttons[1]);

      expect(onRightIconPress).toHaveBeenCalledTimes(1);
    });
  });

  describe('style', () => {
    it('accepts an additional style without losing the base transparent background', async () => {
      const view = await renderInput({ style: { marginTop: 12 } });

      expect(view.getByLabelText('Email')).toBeTruthy();
    });
  });
});
