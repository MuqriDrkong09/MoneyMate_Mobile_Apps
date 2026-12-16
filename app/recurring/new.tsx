import { router } from 'expo-router';
import { useState } from 'react';
import { Snackbar, Text } from 'react-native-paper';

import { Screen } from '@/components';
import { ProtectedRouteGate } from '@/features/auth';
import { RecurringForm } from '@/features/recurring/components/RecurringForm';
import { useSaveRecurring } from '@/features/recurring/hooks/useRecurring';
import { spacing } from '@/theme';
import { getErrorMessage } from '@/utils/errors';

export default function NewRecurringScreen() {
  const save = useSaveRecurring();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  return (
    <ProtectedRouteGate>
      <Screen scrollable>
        <Text variant="headlineSmall" style={{ marginBottom: spacing.lg }}>
          Add recurring
        </Text>
        <RecurringForm
          isSubmitting={save.isPending}
          onCancel={() => router.back()}
          onSubmit={async (input) => {
            try {
              await save.mutateAsync(input);
              router.back();
            } catch (error) {
              setErrorMessage(getErrorMessage(error, 'Unable to save recurring transaction.'));
            }
          }}
        />
      </Screen>
      <Snackbar visible={Boolean(errorMessage)} onDismiss={() => setErrorMessage(null)}>
        {errorMessage}
      </Snackbar>
    </ProtectedRouteGate>
  );
}
