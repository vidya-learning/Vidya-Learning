import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  type TextInputInstance,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { BrandMark } from '../components/BrandMark';
import { FormField } from '../components/FormField';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AdminLoginScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { login } = useAdminAuth();
  const passwordRef = useRef<TextInputInstance | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    let valid = true;
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setEmailError('Email is required.');
      valid = false;
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError('Enter a valid email address.');
      valid = false;
    } else {
      setEmailError(null);
    }

    if (!password) {
      setPasswordError('Password is required.');
      valid = false;
    } else {
      setPasswordError(null);
    }

    return valid;
  };

  const handleLogin = async () => {
    if (loading) return;
    if (!validate()) {
      setErrorMessage('Please enter your staff email address and password.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      await login({ email: email.trim(), password });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid email or password');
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
          <BrandMark badge="Principal & Teacher Portal · AP SCERT" />

          <View className="bg-white rounded-2xl border border-border/80 p-5 shadow-sm">
            <View className="mb-4">
              <Text className="font-manrope-bold text-xl text-textPrimary">Sign In</Text>
              <Text className="font-manrope-medium text-xs text-textSecondary mt-1 leading-relaxed">
                Access your organisation dashboard to manage students, faculty and
                academic activity.
              </Text>
            </View>

            {errorMessage ? (
              <View className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2.5">
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text className="font-manrope-medium text-xs text-red-700 flex-1">
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <FormField
              label="Staff Email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(null);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="admin@school.edu.in"
              icon="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
              returnKeyType="next"
              error={emailError}
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <FormField
              label="Password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(null);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Enter your password"
              icon="lock-outline"
              autoCapitalize="none"
              secureTextEntry={!showPassword}
              returnKeyType="go"
              error={passwordError}
              inputRef={passwordRef}
              onSubmitEditing={handleLogin}
              right={
                <TouchableOpacity
                  onPress={() => setShowPassword((visible) => !visible)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <MaterialIcons
                    name={showPassword ? 'visibility-off' : 'visibility'}
                    size={20}
                    color={Colors.textSecondary}
                  />
                </TouchableOpacity>
              }
            />

            <View className="items-end mb-5">
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() =>
                  setErrorMessage(
                    'Please contact your super administrator to reset your password.'
                  )
                }
              >
                <Text className="font-manrope-semibold text-xs text-primary">
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              className="h-12 rounded-xl bg-primary items-center justify-center shadow-sm"
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text className="font-manrope-bold text-sm text-white">Sign In</Text>
              )}
            </TouchableOpacity>

            <View className="flex-row items-center justify-center mt-5 pt-4 border-t border-border/70">
              <Text className="font-manrope-medium text-xs text-textSecondary">
                New school or organisation?
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Signup')}
                activeOpacity={0.7}
                className="ml-1"
              >
                <Text className="font-manrope-bold text-xs text-primary">Create account</Text>
              </TouchableOpacity>
            </View>

            <View className="flex-row items-center justify-center mt-3">
              <MaterialIcons name="shield" size={13} color={Colors.textMuted} />
              <TouchableOpacity
                onPress={() => navigation.navigate('SuperAdminLogin')}
                activeOpacity={0.7}
                className="ml-1"
              >
                <Text className="font-manrope-semibold text-[11px] text-textMuted">
                  Super Admin console
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View className="mt-5 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <Text className="font-manrope-medium text-[11px] text-textSecondary text-center leading-4">
              Admin accounts manage their school. Faculty and student accounts are
              created from the admin dashboard.
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
