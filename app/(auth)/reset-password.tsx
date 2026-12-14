import { GuestRouteGate, ResetPasswordForm } from '@/features/auth';

export default function ResetPasswordScreen() {
  return (
    <GuestRouteGate requirePasswordRecovery>
      <ResetPasswordForm />
    </GuestRouteGate>
  );
}
