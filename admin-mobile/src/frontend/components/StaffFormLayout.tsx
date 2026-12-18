import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from './BackButton';

export function StaffFormLayout({ title, onBack, children }: {
  title: string; onBack: () => void; children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{
        padding: 24, paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 24),
      }} showsVerticalScrollIndicator={false}>
        <View className="flex-row items-center mb-5" style={{ gap: 12 }}>
          <BackButton onPress={onBack} accessibilityLabel="Back to dashboard" />
          <View className="flex-1">
            <Text className="font-manrope-extrabold text-[10px] text-primary tracking-widest uppercase">
              Dashboard
            </Text>
            <Text className="font-manrope-extrabold text-2xl text-textPrimary">{title}</Text>
          </View>
        </View>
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
