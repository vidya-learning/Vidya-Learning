import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { FormField } from '../components/FormField';
import { getSuperAdminErrorMessage, superAdminOrgsApi } from '../../backend/api/superAdminClient';
import { BOARD_OPTIONS, type BoardCode, type CreateOrganisationResponse } from '../../backend/types/organisation';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'SuperAdminCreateOrganisation'>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FormState = {
  schoolName: string;
  principalName: string;
  schoolCode: string;
  board: BoardCode;
  district: string;
  state: string;
  mandal: string;
  address: string;
  pincode: string;
  contactEmail: string;
  contactPhone: string;
};

const initial: FormState = {
  schoolName: '',
  principalName: '',
  schoolCode: '',
  board: 'CBSE',
  district: '',
  state: '',
  mandal: '',
  address: '',
  pincode: '',
  contactEmail: '',
  contactPhone: '',
};

export const SuperAdminCreateOrganisationScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const principalRef = useRef<TextInputInstance | null>(null);
  const codeRef = useRef<TextInputInstance | null>(null);
  const districtRef = useRef<TextInputInstance | null>(null);
  const stateRef = useRef<TextInputInstance | null>(null);
  const mandalRef = useRef<TextInputInstance | null>(null);
  const addressRef = useRef<TextInputInstance | null>(null);
  const pincodeRef = useRef<TextInputInstance | null>(null);
  const emailRef = useRef<TextInputInstance | null>(null);
  const phoneRef = useRef<TextInputInstance | null>(null);

  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateOrganisationResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (key: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setErrorMessage(null);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.schoolName.trim().length < 2) next.schoolName = 'School name is required.';
    if (form.schoolName.trim().length > 8) next.schoolName = 'School name must be 8 characters or less (used in the login ID).';
    if (form.principalName.trim().length < 2) next.principalName = 'Principal name is required.';
    if (form.district.trim().length < 2) next.district = 'District is required.';
    if (form.state.trim().length < 2) next.state = 'State is required.';
    if (form.schoolCode.trim() && form.schoolCode.trim().length < 4) next.schoolCode = 'Use at least 4 characters.';
    if (form.pincode.trim() && !/^[0-9]{6}$/.test(form.pincode.trim())) next.pincode = 'Enter a 6-digit pincode.';
    if (form.contactEmail.trim() && !EMAIL_REGEX.test(form.contactEmail.trim())) next.contactEmail = 'Enter a valid email.';
    if (form.contactPhone.trim() && !/^[+()\d\s-]{6,20}$/.test(form.contactPhone.trim())) next.contactPhone = 'Enter a valid phone number.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (loading) return;
    if (!validate()) {
      setErrorMessage('Please fix the highlighted fields.');
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    setCreated(null);
    try {
      const res = await superAdminOrgsApi.create({
        schoolName: form.schoolName.trim(),
        principalName: form.principalName.trim(),
        schoolCode: form.schoolCode.trim() || undefined,
        board: form.board,
        district: form.district.trim(),
        state: form.state.trim(),
        mandal: form.mandal.trim() || undefined,
        address: form.address.trim() || undefined,
        pincode: form.pincode.trim() || undefined,
        contactEmail: form.contactEmail.trim() || undefined,
        contactPhone: form.contactPhone.trim() || undefined,
      });
      setCreated(res);
      setForm(initial);
    } catch (err) {
      setErrorMessage(getSuperAdminErrorMessage(err, 'Could not create organisation.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 28),
          paddingHorizontal: 20,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center mb-5">
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-xl border border-border bg-surfaceSoft items-center justify-center mr-3"
          >
            <MaterialIcons name="arrow-back" size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="font-manrope-extrabold text-xl text-textPrimary">Create Organisation</Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">
              Register a school on the Vidya platform.
            </Text>
          </View>
        </View>

        <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-3 mb-4">
          <View className="flex-row items-center gap-2">
            <MaterialIcons name="info-outline" size={16} color={Colors.primary} />
            <Text className="font-manrope-semibold text-[11px] text-textPrimary flex-1">
              This creates the organisation record only. The principal&apos;s login is handed over separately.
            </Text>
          </View>
        </View>

        {created ? (
          <View className="mb-4 p-4 rounded-2xl bg-green-50 border border-green-200">
            <View className="flex-row items-center gap-2 mb-2">
              <MaterialIcons name="check-circle" size={20} color="#15803D" />
              <Text className="font-manrope-bold text-sm text-green-800">Organisation created</Text>
            </View>
            <Text className="font-manrope-medium text-xs text-green-800 mb-2">
              {created.organisation.schoolName} ({created.organisation.orgCode}) • {created.organisation.board}
            </Text>
            <View className="bg-white/80 rounded-xl border border-green-200 px-3 py-2">
              <Text className="font-manrope-semibold text-[10px] text-green-700 uppercase tracking-widest mb-1">
                Principal login (share with organisation lead)
              </Text>
              <Text className="font-manrope-bold text-xs text-textPrimary">User ID: {created.principalAccount.email}</Text>
              <Text className="font-manrope-bold text-xs text-textPrimary mt-1">Temporary password: {created.principalAccount.temporaryPassword}</Text>
            </View>
            <Text className="font-manrope-medium text-[11px] text-green-700 mt-2">
              Ask the principal to sign in and change the password after first login.
            </Text>
          </View>
        ) : null}

        {errorMessage ? (
          <View className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2.5">
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text className="font-manrope-medium text-xs text-red-700 flex-1">{errorMessage}</Text>
          </View>
        ) : null}

        <Text className="font-manrope-bold text-sm text-textPrimary mb-3">Organisation details</Text>

        <FormField label="Organisation / School Name" value={form.schoolName} onChangeText={set('schoolName')} placeholder="Max 8 chars (e.g. zpghs)" icon="business" autoCapitalize="words" returnKeyType="next" error={errors.schoolName} onSubmitEditing={() => principalRef.current?.focus()} />
        <Text className="font-manrope-medium text-[11px] text-textMuted -mt-2 mb-3">
          Used for principal login ID: principal@&lt;school&gt;.org (max 8 chars).
        </Text>
        <FormField label="Principal Name" value={form.principalName} onChangeText={set('principalName')} placeholder="Principal full name" icon="person-outline" autoCapitalize="words" returnKeyType="next" error={errors.principalName} inputRef={principalRef} onSubmitEditing={() => codeRef.current?.focus()} />
        <FormField label="School Code" value={form.schoolCode} onChangeText={set('schoolCode')} placeholder="UDISE / school code (auto if blank)" icon="badge" autoCapitalize="characters" returnKeyType="next" error={errors.schoolCode} inputRef={codeRef} onSubmitEditing={() => districtRef.current?.focus()} optional />

        <Text className="font-manrope-semibold text-xs text-textPrimary mb-2">Board / Affiliation</Text>
        <View className="flex-row flex-wrap mb-4" style={{ gap: 8 }}>
          {BOARD_OPTIONS.map((option) => {
            const selected = form.board === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setForm((prev) => ({ ...prev, board: option.value }))}
                className={`px-3 py-2 rounded-lg border ${selected ? 'bg-palePeach border-primary' : 'bg-white border-border'}`}
              >
                <Text className={`font-manrope-semibold text-[11px] ${selected ? 'text-primary' : 'text-textSecondary'}`}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text className="font-manrope-bold text-sm text-textPrimary mb-3 mt-1">Address</Text>
        <FormField label="District" value={form.district} onChangeText={set('district')} placeholder="District" icon="location-city" autoCapitalize="words" returnKeyType="next" error={errors.district} inputRef={districtRef} onSubmitEditing={() => stateRef.current?.focus()} />
        <FormField label="State" value={form.state} onChangeText={set('state')} placeholder="State" icon="map" autoCapitalize="words" returnKeyType="next" error={errors.state} inputRef={stateRef} onSubmitEditing={() => mandalRef.current?.focus()} />
        <FormField label="Mandal / Block" value={form.mandal} onChangeText={set('mandal')} placeholder="Mandal or block" icon="apartment" autoCapitalize="words" returnKeyType="next" inputRef={mandalRef} onSubmitEditing={() => addressRef.current?.focus()} optional />
        <FormField label="School Address" value={form.address} onChangeText={set('address')} placeholder="Street / area" icon="place" autoCapitalize="words" returnKeyType="next" inputRef={addressRef} onSubmitEditing={() => pincodeRef.current?.focus()} optional />
        <FormField label="Pincode" value={form.pincode} onChangeText={set('pincode')} placeholder="6-digit pincode" icon="pin-drop" keyboardType="number-pad" returnKeyType="next" error={errors.pincode} inputRef={pincodeRef} onSubmitEditing={() => emailRef.current?.focus()} optional />

        <Text className="font-manrope-bold text-sm text-textPrimary mb-3 mt-1">Contact (optional)</Text>
        <FormField label="Contact Email" value={form.contactEmail} onChangeText={set('contactEmail')} placeholder="school@example.com" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" returnKeyType="next" error={errors.contactEmail} inputRef={emailRef} onSubmitEditing={() => phoneRef.current?.focus()} optional />
        <FormField label="Contact Phone" value={form.contactPhone} onChangeText={set('contactPhone')} placeholder="Phone number" icon="phone" keyboardType="phone-pad" returnKeyType="done" error={errors.contactPhone} inputRef={phoneRef} onSubmitEditing={submit} optional />

        <TouchableOpacity
          accessibilityRole="button"
          className="h-12 rounded-xl bg-primaryDark items-center justify-center shadow-sm mt-2"
          onPress={submit}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <Text className="font-manrope-bold text-sm text-white">Create Organisation</Text>
          )}
        </TouchableOpacity>

        <Text className="font-manrope-medium text-[11px] text-textMuted text-center mt-3 leading-4">
          A unique organisation ID (ORGXXXXXX) is assigned automatically.
        </Text>
      </ScrollView>
    </View>
  );
};

export default SuperAdminCreateOrganisationScreen;
