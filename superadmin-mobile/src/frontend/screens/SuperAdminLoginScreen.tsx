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
import { BackButton } from '../components/BackButton';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'SuperAdminLogin'>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Platform-owner sign in. This is intentionally separate from the school
 * admin/faculty portal: the super admin sits above organisations and never
 * takes part in school activity.
 */
export const SuperAdminLoginScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { login } = useSuperAdminAuth();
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
      setErrorMessage('Please enter the super admin credentials.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      await login({ email: email.trim(), password });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Invalid super admin email or password'
      );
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
          <View className="self-start mb-3">
            <BackButton
              onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('SuperAdminLogin'))}
              accessibilityLabel="Back to organisation sign in"
            />
          </View>
          <BrandMark badge="Super Admin Console" />

          <View className="bg-white rounded-2xl border border-border/80 p-5 shadow-sm">
            <View className="flex-row items-start gap-3 mb-4">
              <View className="w-11 h-11 rounded-xl bg-primaryDark items-center justify-center">
                <MaterialIcons name="admin-panel-settings" size={22} color={Colors.white} />
              </View>
              <View className="flex-1">
                <Text className="font-manrope-bold text-xl text-textPrimary">
                  Platform Sign In
                </Text>
                <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5 leading-relaxed">
                  Restricted to the platform owner. Manage organisations, app
                  settings and security events.
                </Text>
              </View>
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
              label="Super Admin Email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(null);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="superadmin@vidya.app"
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
              placeholder="Enter the platform password"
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

            <View className="flex-row items-center gap-2 mb-5">
              <MaterialIcons name="shield" size={14} color={Colors.textMuted} />
              <Text className="font-manrope-medium text-[11px] text-textMuted flex-1">
                Single-operator account. Credentials are configured by the platform
                owner.
              </Text>
            </View>

            <TouchableOpacity
              className="h-12 rounded-xl bg-primaryDark items-center justify-center shadow-sm"
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text className="font-manrope-bold text-sm text-white">
                  Enter Platform Console
                </Text>
              )}
            </TouchableOpacity>

            <View className="flex-row items-center justify-center mt-5 pt-4 border-t border-border/70">
              <Text className="font-manrope-medium text-xs text-textSecondary">
                School admin or faculty?
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('SuperAdminLogin')}
                activeOpacity={0.7}
                className="ml-1"
              >
                <Text className="font-manrope-bold text-xs text-primary">
                  Organisation sign in
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View className="mt-5 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <Text className="font-manrope-medium text-[11px] text-textSecondary text-center leading-4">
              The Super Admin never participates in school activity. Each
              organisation receives its own credentials, handed to its principal,
              who runs students, faculty and results.
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default SuperAdminLoginScreen;
