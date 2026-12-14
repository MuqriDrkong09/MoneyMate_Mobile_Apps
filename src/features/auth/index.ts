export { AuthFeedback } from '@/features/auth/components/AuthFeedback';
export { AuthFooterLink } from '@/features/auth/components/AuthFooterLink';
export { AuthHeader } from '@/features/auth/components/AuthHeader';
export { AuthPasswordField } from '@/features/auth/components/AuthPasswordField';
export { GuestRouteGate, ProtectedRouteGate } from '@/features/auth/components/AuthRouteGate';
export { AuthScreen } from '@/features/auth/components/AuthScreen';
export { ForgotPasswordForm } from '@/features/auth/components/ForgotPasswordForm';
export { ResetPasswordForm } from '@/features/auth/components/ResetPasswordForm';
export { SignInForm } from '@/features/auth/components/SignInForm';
export { SignUpForm } from '@/features/auth/components/SignUpForm';
export { useAuth } from '@/features/auth/hooks/useAuth';
export { useAuthDeepLink } from '@/features/auth/hooks/useAuthDeepLink';
export { changePasswordSchema } from '@/features/auth/schemas/changePasswordSchema';
export type { ChangePasswordFormValues } from '@/features/auth/schemas/changePasswordSchema';
export { credentialsSchema } from '@/features/auth/schemas/credentialsSchema';
export type { CredentialsFormValues } from '@/features/auth/schemas/credentialsSchema';
export { forgotPasswordSchema } from '@/features/auth/schemas/forgotPasswordSchema';
export type { ForgotPasswordFormValues } from '@/features/auth/schemas/forgotPasswordSchema';
export { resetPasswordSchema } from '@/features/auth/schemas/resetPasswordSchema';
export type { ResetPasswordFormValues } from '@/features/auth/schemas/resetPasswordSchema';
export { signUpSchema } from '@/features/auth/schemas/signUpSchema';
export type { SignUpFormValues } from '@/features/auth/schemas/signUpSchema';
export {
  changePassword,
  getPasswordResetRedirectUrl,
  getSession,
  requestPasswordReset,
  refreshSession,
  setSessionFromTokens,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  updatePassword,
  verifyRecoveryTokenHash,
} from '@/features/auth/services/authService';

export { __resetAuthListenerForTests, useAuthStore } from '@/features/auth/stores/authStore';
export type { AuthCredentials, SignUpCredentials } from '@/features/auth/types/auth';
export {
  resolveGuestRouteAccess,
  resolveIndexRedirect,
  resolveProtectedRouteAccess,
} from '@/features/auth/utils/authNavigation';
export { mapAuthError } from '@/features/auth/utils/authErrors';
export {
  isPasswordRecoveryCallback,
  parseAuthCallbackUrl,
} from '@/features/auth/utils/parseAuthCallbackUrl';
