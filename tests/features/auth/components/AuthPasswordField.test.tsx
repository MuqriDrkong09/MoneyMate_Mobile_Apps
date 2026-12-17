import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { useForm, useWatch } from 'react-hook-form';

import { AuthPasswordField } from '@/features/auth/components/AuthPasswordField';

interface FormValues {
  password: string;
}

const mockFieldProps: { current: Record<string, unknown> | null } = { current: null };

interface MockInputProps {
  accessibilityLabel?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  onBlur?: () => void;
  onRightIconPress?: () => void;
}

jest.mock('@/components/forms', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, TextInput } = require('react-native');

  return {
    AppTextInput: (props: MockInputProps) => {
      mockFieldProps.current = props as unknown as Record<string, unknown>;
      return React.createElement(
        React.Fragment,
        null,
        React.createElement(TextInput, {
          accessibilityLabel: props.accessibilityLabel,
          value: props.value,
          onChangeText: props.onChangeText,
          onBlur: props.onBlur,
        }),
        React.createElement(Pressable, {
          accessibilityLabel: 'Toggle password visibility',
          onPress: props.onRightIconPress,
        }),
      );
    },
  };
});

function fieldProp(name: string) {
  return mockFieldProps.current?.[name];
}

function Harness({
  defaultValue = '',
  ...props
}: {
  defaultValue?: string;
  errorMessage?: string;
  textContentType?: 'password' | 'newPassword';
  accessibilityLabel?: string;
  label?: string;
}) {
  const {
    control,
    formState: { touchedFields },
  } = useForm<FormValues>({ defaultValues: { password: defaultValue } });
  const current = useWatch({ control, name: 'password' });

  return (
    <>
      <AuthPasswordField<FormValues>
        control={control}
        name="password"
        label={props.label ?? 'Password'}
        errorMessage={props.errorMessage}
        textContentType={props.textContentType}
        accessibilityLabel={props.accessibilityLabel}
      />
      <Text testID="form-value">{JSON.stringify(current ?? null)}</Text>
      <Text testID="touched">{touchedFields.password ? 'yes' : 'no'}</Text>
    </>
  );
}

describe('AuthPasswordField', () => {
  beforeEach(() => {
    mockFieldProps.current = null;
  });

  it('hides the password and uses the label as the accessible name', async () => {
    const view = await render(<Harness defaultValue="secret" />);

    expect(view.getByLabelText('Password').props.value).toBe('secret');
    expect(fieldProp('label')).toBe('Password');
    expect(fieldProp('secureTextEntry')).toBe(true);
    expect(fieldProp('autoCapitalize')).toBe('none');
    expect(fieldProp('textContentType')).toBe('password');
    expect(fieldProp('rightIcon')).toBe('eye-outline');
    expect(fieldProp('errorMessage')).toBeUndefined();
    expect(fieldProp('accessibilityLabel')).toBe('Password');
  });

  it('shows the password after the icon is pressed and hides it again', async () => {
    const view = await render(<Harness defaultValue="secret" />);

    await fireEvent.press(view.getByLabelText('Toggle password visibility'));

    expect(fieldProp('secureTextEntry')).toBe(false);
    expect(fieldProp('rightIcon')).toBe('eye-off-outline');
    expect(view.getByLabelText('Password').props.value).toBe('secret');

    await fireEvent.press(view.getByLabelText('Toggle password visibility'));

    expect(fieldProp('secureTextEntry')).toBe(true);
    expect(fieldProp('rightIcon')).toBe('eye-outline');
  });

  it('writes typed text into the form and marks the field touched on blur', async () => {
    const view = await render(<Harness />);

    expect(view.getByTestId('touched').props.children).toBe('no');

    await fireEvent.changeText(view.getByLabelText('Password'), 'new-secret');
    await fireEvent(view.getByLabelText('Password'), 'blur');

    expect(view.getByTestId('form-value').props.children).toBe('"new-secret"');
    expect(fieldProp('value')).toBe('new-secret');
    expect(view.getByTestId('touched').props.children).toBe('yes');
  });

  it('forwards a custom accessible name, a new-password type, and an error', async () => {
    await render(
      <Harness
        label="Confirm password"
        accessibilityLabel="Repeat your password"
        textContentType="newPassword"
        errorMessage="Passwords do not match"
      />,
    );

    expect(fieldProp('label')).toBe('Confirm password');
    expect(fieldProp('accessibilityLabel')).toBe('Repeat your password');
    expect(fieldProp('textContentType')).toBe('newPassword');
    expect(fieldProp('errorMessage')).toBe('Passwords do not match');
  });
});
