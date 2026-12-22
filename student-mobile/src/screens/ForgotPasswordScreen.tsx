import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { resetStudentPassword, requestStudentPasswordReset } from '../services/authService';
import type { RootStackParamList } from '../types/navigation';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Navigation>();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const sendCode = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage('Enter the email address linked to your student account.');
      return;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const message = await requestStudentPasswordReset(trimmedEmail);
      setEmail(trimmedEmail);
      setSent(true);
      setSuccessMessage(message);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const submitReset = async () => {
    if (!/^\d{6}$/.test(otp)) {
      setErrorMessage('Enter the 6-digit code from your email.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('Your new password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('The passwords do not match.');
      return;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const message = await resetStudentPassword(email.trim().toLowerCase(), otp, newPassword);
      setSuccessMessage(message);
      setTimeout(() => navigation.goBack(), 1200);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-white"
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingHorizontal: 24,
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(insets.bottom, 24),
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-sm self-center my-auto">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="flex-row items-center mb-6 self-start"
            accessibilityRole="button"
            accessibilityLabel="Back to sign in"
          >
            <MaterialIcons name="arrow-back" size={20} color={Colors.primary} />
            <Text className="font-manrope-semibold text-sm text-primary ml-1">Back to sign in</Text>
          </TouchableOpacity>

          <View className="bg-white rounded-2xl border border-border/80 p-5 shadow-sm">
            <View className="mb-5">
              <Text className="font-manrope-bold text-xl text-textPrimary">
                {sent ? 'Create a new password' : 'Recover your account'}
              </Text>
              <Text className="font-manrope-medium text-xs text-textSecondary mt-1 leading-relaxed">
                {sent
                  ? 'Enter the code sent to your email and choose a new password.'
                  : 'We will send a one-time reset code to your student email.'}
              </Text>
            </View>

            {errorMessage && (
              <View className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2.5">
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text className="font-manrope-medium text-xs text-red-700 flex-1">{errorMessage}</Text>
              </View>
            )}
            {successMessage && (
              <View className="mb-4 p-3.5 rounded-xl bg-green-50 border border-green-200 flex-row items-center gap-2.5">
                <MaterialIcons name="check-circle-outline" size={20} color="#15803D" />
                <Text className="font-manrope-medium text-xs text-green-700 flex-1">{successMessage}</Text>
              </View>
            )}

            <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">Student Email</Text>
            <TextInput
              className="h-12 px-3.5 rounded-xl border border-border bg-[#F9FAFB] font-manrope-medium text-sm text-textPrimary mb-4"
              placeholder="student@example.com"
              placeholderTextColor={Colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!sent && !loading}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setErrorMessage(null);
              }}
            />

            {sent && (
              <>
                <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">Reset Code</Text>
                <TextInput
                  className="h-12 px-3.5 rounded-xl border border-border bg-[#F9FAFB] font-manrope-medium text-sm text-textPrimary mb-4 tracking-[4px]"
                  placeholder="000000"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otp}
                  onChangeText={(value) => {
                    setOtp(value.replace(/\D/g, ''));
                    setErrorMessage(null);
                  }}
                />

                <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">New Password</Text>
                <View className="h-12 px-3.5 rounded-xl border border-border bg-[#F9FAFB] flex-row items-center mb-4">
                  <TextInput
                    className="flex-1 font-manrope-medium text-sm text-textPrimary"
                    placeholder="At least 8 characters"
                    placeholderTextColor={Colors.textMuted}
                    secureTextEntry={!showPassword}
                    value={newPassword}
                    onChangeText={(value) => {
                      setNewPassword(value);
                      setErrorMessage(null);
                    }}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                    <MaterialIcons
                      name={showPassword ? 'visibility-off' : 'visibility'}
                      size={20}
                      color={Colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">Confirm Password</Text>
                <TextInput
                  className="h-12 px-3.5 rounded-xl border border-border bg-[#F9FAFB] font-manrope-medium text-sm text-textPrimary mb-5"
                  placeholder="Re-enter your password"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry={!showPassword}
                  value={confirmPassword}
                  onChangeText={(value) => {
                    setConfirmPassword(value);
                    setErrorMessage(null);
                  }}
                />
              </>
            )}

            <TouchableOpacity
              className="h-12 rounded-xl bg-primary items-center justify-center shadow-sm"
              onPress={sent ? submitReset : sendCode}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text className="font-manrope-bold text-sm text-white">
                  {sent ? 'Reset Password' : 'Send Reset Code'}
                </Text>
              )}
            </TouchableOpacity>

            {sent && (
              <TouchableOpacity onPress={sendCode} disabled={loading} className="items-center mt-4">
                <Text className="font-manrope-semibold text-xs text-primary">Send a new code</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
