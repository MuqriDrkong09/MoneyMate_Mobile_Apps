import { Stack } from 'expo-router';

export default function TransactionIdLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Transaction' }} />
      <Stack.Screen name="edit" options={{ title: 'Edit transaction', presentation: 'modal' }} />
    </Stack>
  );
}
