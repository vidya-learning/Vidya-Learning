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

type Props = NativeStackScreenProps<RootStackParamList, 'TeacherLogin'>;

export const TeacherLoginScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { login } = useAdminAuth();
  const passwordRef = useRef<TextInputInstance | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (loading) return;
    if (!email.trim() || !password) {
      setErrorMessage('Please enter your faculty email and password.');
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
          <BrandMark badge="Faculty Portal · AP SCERT" />

          <View className="bg-white rounded-2xl border border-border/80 p-5 shadow-sm">
            <View className="mb-4">
              <Text className="font-manrope-bold text-xl text-textPrimary">Faculty Sign In</Text>
              <Text className="font-manrope-medium text-xs text-textSecondary mt-1 leading-relaxed">
                Sign in to mark daily morning and afternoon class attendance.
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
              label="Faculty Email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="teacher@vidya.test"
              icon="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <FormField
              label="Password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Enter your password"
              icon="lock-outline"
              autoCapitalize="none"
              secureTextEntry={!showPassword}
              returnKeyType="go"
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

            <TouchableOpacity
              className="h-12 rounded-xl bg-primary items-center justify-center shadow-sm mt-1"
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text className="font-manrope-bold text-sm text-white">Sign In as Faculty</Text>
              )}
            </TouchableOpacity>

            <View className="flex-row items-center justify-center mt-5 pt-4 border-t border-border/70">
              <Text className="font-manrope-medium text-xs text-textSecondary">
                Principal or Admin?
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Login')}
                activeOpacity={0.7}
                className="ml-1"
              >
                <Text className="font-manrope-bold text-xs text-primary">Admin Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default TeacherLoginScreen;
