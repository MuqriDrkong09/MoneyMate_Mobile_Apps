import { GuestRouteGate, SignUpForm } from '@/features/auth';

export default function SignUpScreen() {
  return (
    <GuestRouteGate>
      <SignUpForm />
    </GuestRouteGate>
  );
}
