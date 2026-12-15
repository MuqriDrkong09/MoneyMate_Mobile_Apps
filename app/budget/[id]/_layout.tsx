import { Stack } from 'expo-router';

export default function BudgetIdLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Budget' }} />
      <Stack.Screen name="edit" options={{ title: 'Edit budget', presentation: 'modal' }} />
    </Stack>
  );
}
