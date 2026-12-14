import { Snackbar } from 'react-native-paper';

interface AuthFeedbackProps {
  errorMessage?: string | null;
  infoMessage?: string | null;
  onDismissError?: () => void;
  onDismissInfo?: () => void;
}

export function AuthFeedback({
  errorMessage,
  infoMessage,
  onDismissError,
  onDismissInfo,
}: AuthFeedbackProps) {
  return (
    <>
      <Snackbar
        visible={Boolean(errorMessage)}
        onDismiss={() => onDismissError?.()}
        duration={4500}
      >
        {errorMessage}
      </Snackbar>
      <Snackbar visible={Boolean(infoMessage)} onDismiss={() => onDismissInfo?.()} duration={5000}>
        {infoMessage}
      </Snackbar>
    </>
  );
}
