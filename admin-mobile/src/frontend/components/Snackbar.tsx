import React from 'react';
import { Text, View } from 'react-native';

export const Snackbar: React.FC<{ message: string }> = ({ message }) => (
  <View
    className="absolute left-4 right-4 bottom-[82px] rounded-2xl bg-textPrimary px-4 py-3 shadow-lg"
    accessibilityRole="alert"
    accessibilityLiveRegion="polite"
  >
    <Text className="font-manrope-bold text-xs text-white">{message}</Text>
  </View>
);
