import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { AppError } from '@/utils/errors';
import { ChangePasswordForm } from '@/features/settings/components/ChangePasswordForm';

const mockChangePassword = jest.fn();

jest.mock('@/features/auth/services/authService', () => ({
  changePassword: (...args: unknown[]) => mockChangePassword(...args),
}));

const EMAIL = 'ada@example.com';

async function renderForm(props: { onSuccess?: () => void; onCancel?: () => void } = {}) {
  const view = await render(
    <PaperProvider>
      <ChangePasswordForm email={EMAIL} {...props} />
    </PaperProvider>,
  );

  return {
    view,
    async fill(current: string, next: string, confirm: string) {
      await fireEvent.changeText(view.getByLabelText('Current password'), current);
      await fireEvent.changeText(view.getByLabelText('New password'), next);
      await fireEvent.changeText(view.getByLabelText('Confirm new password'), confirm);
    },
    async submit() {
      await fireEvent.press(view.getByLabelText('Update password'));
    },
  };
}

describe('ChangePasswordForm', () => {
  beforeEach(() => {
    mockChangePassword.mockReset();
    mockChangePassword.mockResolvedValue(undefined);
  });

  it('renders the title, instructions, fields and submit button', async () => {
    const { view } = await renderForm();

    expect(view.getByText('Change password')).toBeTruthy();
    expect(view.getByText(/Enter your current password, then choose a new one/)).toBeTruthy();
    expect(view.getByLabelText('Current password')).toBeTruthy();
    expect(view.getByLabelText('New password')).toBeTruthy();
    expect(view.getByLabelText('Confirm new password')).toBeTruthy();
    expect(view.getByLabelText('Update password')).toBeTruthy();
  });

  it('hides the cancel button when no onCancel handler is given', async () => {
    const { view } = await renderForm();

    expect(view.queryByLabelText('Cancel change password')).toBeNull();
  });

  it('calls onCancel when the cancel button is pressed', async () => {
    const onCancel = jest.fn();
    const { view } = await renderForm({ onCancel });

    await fireEvent.press(view.getByLabelText('Cancel change password'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  describe('validation', () => {
    it('shows an error for every empty field and does not submit', async () => {
      const { view, submit } = await renderForm();

      await submit();

      expect(await view.findByText('Enter your current password')).toBeTruthy();
      expect(view.getByText('Password must be at least 8 characters')).toBeTruthy();
      expect(view.getByText('Confirm your password')).toBeTruthy();
      expect(mockChangePassword).not.toHaveBeenCalled();
    });

    it('rejects a new password that is too short', async () => {
      const { view, fill, submit } = await renderForm();

      await fill('old-password', 'short', 'short');
      await submit();

      expect(await view.findByText('Password must be at least 8 characters')).toBeTruthy();
      expect(mockChangePassword).not.toHaveBeenCalled();
    });

    it('rejects a confirmation that does not match', async () => {
      const { view, fill, submit } = await renderForm();

      await fill('old-password', 'new-password-1', 'new-password-2');
      await submit();

      expect(await view.findByText('Passwords do not match')).toBeTruthy();
      expect(mockChangePassword).not.toHaveBeenCalled();
    });

    it('rejects a new password that equals the current one', async () => {
      const { view, fill, submit } = await renderForm();

      await fill('same-password', 'same-password', 'same-password');
      await submit();

      expect(
        await view.findByText('New password must be different from your current password'),
      ).toBeTruthy();
      expect(mockChangePassword).not.toHaveBeenCalled();
    });
  });

  describe('submitting', () => {
    it('changes the password, confirms, clears the fields and calls onSuccess', async () => {
      const onSuccess = jest.fn();
      const { view, fill, submit } = await renderForm({ onSuccess });

      await fill('old-password', 'new-password-1', 'new-password-1');
      await submit();

      expect(await view.findByText('Password updated successfully.')).toBeTruthy();
      expect(mockChangePassword).toHaveBeenCalledTimes(1);
      expect(mockChangePassword).toHaveBeenCalledWith({
        email: EMAIL,
        currentPassword: 'old-password',
        newPassword: 'new-password-1',
      });
      expect(onSuccess).toHaveBeenCalledTimes(1);
      expect(view.getByLabelText('Current password')).toHaveDisplayValue('');
      expect(view.getByLabelText('New password')).toHaveDisplayValue('');
      expect(view.getByLabelText('Confirm new password')).toHaveDisplayValue('');
    });

    it('succeeds without an onSuccess handler', async () => {
      const { view, fill, submit } = await renderForm();

      await fill('old-password', 'new-password-1', 'new-password-1');
      await submit();

      expect(await view.findByText('Password updated successfully.')).toBeTruthy();
    });

    it('shows the service error message and keeps the entered values', async () => {
      const onSuccess = jest.fn();
      mockChangePassword.mockRejectedValue(new AppError('Current password is incorrect.'));
      const { view, fill, submit } = await renderForm({ onSuccess });

      await fill('wrong-password', 'new-password-1', 'new-password-1');
      await submit();

      expect(await view.findByText('Current password is incorrect.')).toBeTruthy();
      expect(view.queryByText('Password updated successfully.')).toBeNull();
      expect(onSuccess).not.toHaveBeenCalled();
      expect(view.getByLabelText('Current password')).toHaveDisplayValue('wrong-password');
    });

    it('falls back to a generic message for an unreadable error', async () => {
      mockChangePassword.mockRejectedValue({ code: 'weird' });
      const { view, fill, submit } = await renderForm();

      await fill('old-password', 'new-password-1', 'new-password-1');
      await submit();

      expect(await view.findByText('Unable to change password.')).toBeTruthy();
    });

    it('clears a previous error when the next attempt succeeds', async () => {
      mockChangePassword
        .mockRejectedValueOnce(new AppError('Current password is incorrect.'))
        .mockResolvedValueOnce(undefined);
      const { view, fill, submit } = await renderForm();

      await fill('wrong-password', 'new-password-1', 'new-password-1');
      await submit();
      expect(await view.findByText('Current password is incorrect.')).toBeTruthy();

      await fill('old-password', 'new-password-1', 'new-password-1');
      await submit();

      expect(await view.findByText('Password updated successfully.')).toBeTruthy();
      expect(view.queryByText('Current password is incorrect.')).toBeNull();
    });

    it('disables the buttons while the request is in flight', async () => {
      let resolveRequest: () => void = () => undefined;
      mockChangePassword.mockReturnValue(
        new Promise<void>((resolve) => {
          resolveRequest = resolve;
        }),
      );
      const { view, fill, submit } = await renderForm({ onCancel: jest.fn() });

      await fill('old-password', 'new-password-1', 'new-password-1');
      await submit();

      await waitFor(() => {
        expect(view.getByLabelText('Update password')).toBeDisabled();
      });
      expect(view.getByLabelText('Cancel change password')).toBeDisabled();

      resolveRequest();

      expect(await view.findByText('Password updated successfully.')).toBeTruthy();
      await waitFor(() => {
        expect(view.getByLabelText('Update password')).not.toBeDisabled();
      });
      expect(view.getByLabelText('Cancel change password')).not.toBeDisabled();
    });
  });
});
