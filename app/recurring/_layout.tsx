import { Stack } from 'expo-router';

export default function RecurringLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Recurring' }} />
      <Stack.Screen name="new" options={{ title: 'Add recurring', presentation: 'modal' }} />
    </Stack>
  );
}
