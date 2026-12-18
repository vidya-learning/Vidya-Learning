import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { BrandMark } from '../components/BrandMark';
import { FormField } from '../components/FormField';
import { BackButton } from '../components/BackButton';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Signup'>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldKey =
  | 'name'
  | 'email'
  | 'password'
  | 'phone'
  | 'schoolName'
  | 'schoolCode'
  | 'district'
  | 'mandal'
  | 'address';

export const AdminSignupScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { signup } = useAdminAuth();

  const [values, setValues] = useState<Record<FieldKey, string>>({
    name: '',
    email: '',
    password: '',
    phone: '',
    schoolName: '',
    schoolCode: '',
    district: '',
    mandal: '',
    address: '',
  });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const setValue = (key: FieldKey) => (text: string) => {
    setValues((prev) => ({ ...prev, [key]: text }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (errorMessage) setErrorMessage(null);
  };

  const validate = (): boolean => {
    const next: Partial<Record<FieldKey, string>> = {};

    if (values.name.trim().length < 2) next.name = 'Enter your full name.';
    if (!values.email.trim()) next.email = 'Email is required.';
    else if (!EMAIL_REGEX.test(values.email.trim())) next.email = 'Enter a valid email.';
    if (values.password.length < 8) next.password = 'Use at least 8 characters.';
    if (values.phone.trim() && values.phone.trim().length < 6) {
      next.phone = 'Enter a valid phone number.';
    }
    if (values.schoolName.trim().length < 2) next.schoolName = 'School name is required.';
    if (values.schoolCode.trim() && values.schoolCode.trim().length < 4) {
      next.schoolCode = 'Use at least 4 characters.';
    }
    if (values.district.trim().length < 2) next.district = 'District is required.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSignup = async () => {
    if (loading) return;
    if (!validate()) {
      setErrorMessage('Please complete the required fields to create your account.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      await signup({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: values.phone.trim() || undefined,
        schoolName: values.schoolName.trim(),
        schoolCode: values.schoolCode.trim() || undefined,
        district: values.district.trim(),
        mandal: values.mandal.trim() || undefined,
        address: values.address.trim() || undefined,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not create the account. Please try again.'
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
          paddingHorizontal: 24,
          paddingTop: Math.max(insets.top, 20),
          paddingBottom: Math.max(insets.bottom, 28),
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-sm self-center">
          <View className="self-start mb-3">
            <BackButton
              onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Login'))}
              accessibilityLabel="Back to sign in"
            />
          </View>
          <BrandMark badge="Organisation Signup" />

          <View className="bg-white rounded-2xl border border-border/80 p-5 shadow-sm">
            <View className="mb-4">
              <Text className="font-manrope-bold text-xl text-textPrimary">
                Create Admin Account
              </Text>
              <Text className="font-manrope-medium text-xs text-textSecondary mt-1 leading-relaxed">
                Register your school or organisation. This creates the admin
                workspace for your institution.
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

            <Text className="font-manrope-extrabold text-[10px] text-textMuted tracking-widest uppercase mb-3">
              Your details
            </Text>

            <FormField
              label="Full Name"
              value={values.name}
              onChangeText={setValue('name')}
              placeholder="e.g. S. Ramesh Kumar"
              icon="person-outline"
              autoCapitalize="words"
              error={errors.name}
            />

            <FormField
              label="Admin Email"
              value={values.email}
              onChangeText={setValue('email')}
              placeholder="admin@school.edu.in"
              icon="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
              error={errors.email}
            />

            <FormField
              label="Password"
              value={values.password}
              onChangeText={setValue('password')}
              placeholder="At least 8 characters"
              icon="lock-outline"
              autoCapitalize="none"
              secureTextEntry={!showPassword}
              error={errors.password}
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

            <FormField
              label="Phone"
              value={values.phone}
              onChangeText={setValue('phone')}
              placeholder="10-digit mobile number"
              icon="phone"
              keyboardType="phone-pad"
              error={errors.phone}
              optional
            />

            <View className="flex-row items-center gap-2 mt-1 mb-3">
              <View className="h-px flex-1 bg-border" />
              <Text className="font-manrope-extrabold text-[10px] text-textMuted tracking-widest uppercase">
                Organisation details
              </Text>
              <View className="h-px flex-1 bg-border" />
            </View>

            <FormField
              label="School / Organisation Name"
              value={values.schoolName}
              onChangeText={setValue('schoolName')}
              placeholder="e.g. ZPHS Gajuwaka"
              icon="school"
              autoCapitalize="words"
              error={errors.schoolName}
            />

            <FormField
              label="School Code / UDISE"
              value={values.schoolCode}
              onChangeText={setValue('schoolCode')}
              placeholder="e.g. 28010100101"
              icon="badge"
              autoCapitalize="characters"
              error={errors.schoolCode}
              optional
            />

            <FormField
              label="District"
              value={values.district}
              onChangeText={setValue('district')}
              placeholder="e.g. Visakhapatnam"
              icon="location-city"
              autoCapitalize="words"
              error={errors.district}
            />

            <FormField
              label="Mandal"
              value={values.mandal}
              onChangeText={setValue('mandal')}
              placeholder="e.g. Gajuwaka"
              icon="map"
              autoCapitalize="words"
              optional
            />

            <FormField
              label="Address"
              value={values.address}
              onChangeText={setValue('address')}
              placeholder="Street, village / town"
              icon="home-work"
              autoCapitalize="sentences"
              optional
            />

            <TouchableOpacity
              className="h-12 rounded-xl bg-primary items-center justify-center shadow-sm mt-1"
              onPress={handleSignup}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text className="font-manrope-bold text-sm text-white">
                  Create Admin Account
                </Text>
              )}
            </TouchableOpacity>

            <View className="flex-row items-center justify-center mt-5 pt-4 border-t border-border/70">
              <Text className="font-manrope-medium text-xs text-textSecondary">
                Already have an account?
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Login')}
                activeOpacity={0.7}
                className="ml-1"
              >
                <Text className="font-manrope-bold text-xs text-primary">Sign in</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View className="mt-5 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <Text className="font-manrope-medium text-[11px] text-textSecondary text-center leading-4">
              You will be the Admin / Principal for this organisation. Faculty and
              student accounts are added from your dashboard in the next step.
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
