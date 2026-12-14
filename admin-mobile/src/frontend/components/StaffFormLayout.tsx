import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function StaffFormLayout({ title, onBack, children }: {
  title: string; onBack: () => void; children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{
        padding: 24, paddingTop: Math.max(insets.top, 24), paddingBottom: Math.max(insets.bottom, 24),
      }}>
        <TouchableOpacity accessibilityRole="button" onPress={onBack} className="mb-4 py-2">
          <Text className="text-primary font-manrope-bold">Back to dashboard</Text>
        </TouchableOpacity>
        <Text className="text-2xl font-manrope-extrabold text-textPrimary mb-5">{title}</Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function FormMessage({ text, success = false }: { text: string; success?: boolean }) {
  if (!text) return null;
  return <View className="rounded-xl bg-surfaceSoft p-3 mb-4">
    <Text accessibilityRole="alert" style={{ color: success ? '#166534' : '#B91C1C' }}>{text}</Text>
  </View>;
}
