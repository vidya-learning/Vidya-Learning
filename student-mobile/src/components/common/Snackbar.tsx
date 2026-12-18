import React from 'react';
import { Pressable, Text, View } from 'react-native';

interface SnackbarProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const Snackbar: React.FC<SnackbarProps> = ({
  message,
  actionLabel,
  onAction,
}) => (
  <View
    className="absolute left-4 right-4 bottom-5 rounded-2xl bg-textPrimary px-4 py-3 flex-row items-center justify-between shadow-lg"
    accessibilityRole="alert"
    accessibilityLiveRegion="polite"
  >
    <Text className="font-manrope-bold text-xs text-white flex-1">{message}</Text>
    {actionLabel && onAction ? (
      <Pressable
        onPress={onAction}
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        hitSlop={8}
      >
        <Text className="font-manrope-extrabold text-xs text-primaryLight">
          {actionLabel}
        </Text>
      </Pressable>
    ) : null}
  </View>
);
