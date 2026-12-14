import { useColorScheme as useRNColorScheme } from 'react-native';

/** Web color scheme hook — defaults to light when the platform value is null. */
export function useColorScheme(): 'light' | 'dark' {
  const colorScheme = useRNColorScheme();
  return colorScheme === 'dark' ? 'dark' : 'light';
}
