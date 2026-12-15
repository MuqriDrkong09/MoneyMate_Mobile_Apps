import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { createElement, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Button, HelperText, Text, TextInput, useTheme } from 'react-native-paper';

import { radii, spacing, uiIcons } from '@/theme';
import { formatDateOnlyLabel, parseDateOnlyString, toDateOnlyString } from '@/utils/date';

export interface DatePickerFieldProps {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  errorMessage?: string;
  helperText?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  clearable?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function DatePickerField({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  errorMessage,
  helperText,
  minimumDate,
  maximumDate,
  clearable = false,
  style,
  accessibilityLabel,
}: DatePickerFieldProps) {
  const theme = useTheme();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(() => (value ? safeParse(value) : new Date()));

  const hasError = Boolean(errorMessage);
  const displayValue = value ? formatDateOnlyLabel(value) : '';

  const openPicker = () => {
    const current = value ? safeParse(value) : new Date();
    setDraft(current);

    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        minimumDate,
        maximumDate,
        onChange: (event, selected) => {
          if (event.type === 'dismissed' || !selected) {
            return;
          }
          onChange(toDateOnlyString(selected));
        },
      });
      return;
    }

    setIosOpen(true);
  };

  return (
    <View style={[styles.wrapper, style]}>
      {Platform.OS === 'web' ? (
        <View style={styles.webField}>
          <Text
            variant="bodySmall"
            style={[styles.webLabel, { color: theme.colors.onSurfaceVariant }]}
          >
            {label}
          </Text>
          {createElement('input', {
            type: 'date',
            value: value ?? '',
            min: minimumDate ? toDateOnlyString(minimumDate) : undefined,
            max: maximumDate ? toDateOnlyString(maximumDate) : undefined,
            onChange: (event: { target: { value: string } }) => {
              onChange(event.target.value ? event.target.value : null);
            },
            'aria-label': accessibilityLabel ?? label,
            style: {
              width: '100%',
              boxSizing: 'border-box',
              padding: '14px 12px',
              borderRadius: radii.md,
              border: `1px solid ${hasError ? theme.colors.error : theme.colors.outline}`,
              backgroundColor: 'transparent',
              color: theme.colors.onSurface,
              fontSize: 16,
              fontFamily: 'inherit',
            },
          })}
        </View>
      ) : (
        <Pressable
          onPress={openPicker}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
        >
          <View pointerEvents="none">
            <TextInput
              mode="outlined"
              label={label}
              value={displayValue}
              placeholder={placeholder}
              editable={false}
              error={hasError}
              style={styles.input}
              outlineStyle={styles.outline}
              right={<TextInput.Icon icon={uiIcons.calendar} />}
            />
          </View>
        </Pressable>
      )}

      {clearable && value ? (
        <Button
          mode="text"
          compact
          onPress={() => onChange(null)}
          style={styles.clearButton}
          accessibilityLabel={`Clear ${label}`}
        >
          Clear
        </Button>
      ) : null}

      <HelperText type={hasError ? 'error' : 'info'} visible={hasError || Boolean(helperText)}>
        {errorMessage ?? helperText ?? ' '}
      </HelperText>

      {Platform.OS === 'ios' ? (
        <Modal
          visible={iosOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIosOpen(false)}
        >
          <Pressable style={styles.backdrop} onPress={() => setIosOpen(false)}>
            <Pressable
              style={[styles.sheet, { backgroundColor: theme.colors.elevation.level2 }]}
              onPress={(event) => event.stopPropagation()}
            >
              <Text variant="titleMedium" style={styles.sheetTitle}>
                {label}
              </Text>
              <DateTimePicker
                value={draft}
                mode="date"
                display="spinner"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={(_event: DateTimePickerEvent, selected?: Date) => {
                  if (selected) {
                    setDraft(selected);
                  }
                }}
                style={styles.iosPicker}
              />
              <View style={styles.sheetActions}>
                <Button onPress={() => setIosOpen(false)}>Cancel</Button>
                <Button
                  mode="contained"
                  onPress={() => {
                    onChange(toDateOnlyString(draft));
                    setIosOpen(false);
                  }}
                >
                  Done
                </Button>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

function safeParse(value: string): Date {
  try {
    return parseDateOnlyString(value);
  } catch {
    return new Date();
  }
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: 'transparent',
  },
  outline: {
    borderRadius: radii.md,
  },
  webField: {
    gap: spacing.xs,
  },
  webLabel: {
    marginLeft: spacing.xs,
  },
  clearButton: {
    alignSelf: 'flex-start',
    marginTop: -spacing.xs,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  sheetTitle: {
    marginBottom: spacing.sm,
  },
  iosPicker: {
    alignSelf: 'center',
  },
  sheetActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
