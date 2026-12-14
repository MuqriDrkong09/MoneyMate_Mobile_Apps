import { ForgotPasswordForm, GuestRouteGate } from '@/features/auth';

export default function ForgotPasswordScreen() {
  return (
    <GuestRouteGate>
      <ForgotPasswordForm />
    </GuestRouteGate>
  );
}
