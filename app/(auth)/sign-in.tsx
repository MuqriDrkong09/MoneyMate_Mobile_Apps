import { GuestRouteGate, SignInForm } from '@/features/auth';

export default function SignInScreen() {
  return (
    <GuestRouteGate>
      <SignInForm />
    </GuestRouteGate>
  );
}
