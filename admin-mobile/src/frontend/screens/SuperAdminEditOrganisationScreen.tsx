import React, { useEffect, useRef, useState } from 'react';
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
import { BackButton } from '../components/BackButton';
import { getSuperAdminErrorMessage, superAdminOrgsApi } from '../../backend/api/superAdminClient';
import { BOARD_OPTIONS, type BoardCode, type Organisation } from '../../backend/types/organisation';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'SuperAdminEditOrganisation'>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BOARD_SET = new Set<string>(BOARD_OPTIONS.map((o) => o.value));

type FormState = {
  schoolName: string;
  principalName: string;
  schoolCode: string;
  board: BoardCode;
  customBoard: string;
  district: string;
  state: string;
  mandal: string;
  address: string;
  pincode: string;
  contactEmail: string;
  contactPhone: string;
};

const toForm = (org: Organisation): FormState => {
  const rawBoard = (org.board || 'CBSE') as string;
  const known = BOARD_SET.has(rawBoard);
  return {
    schoolName: org.schoolName || '',
    principalName: org.principalName || '',
    schoolCode: org.schoolCode || '',
    board: (known ? rawBoard : 'OTHER') as BoardCode,
    customBoard: known ? '' : rawBoard,
    district: org.district || '',
    state: org.state || '',
    mandal: org.mandal || '',
    address: org.address || '',
    pincode: org.pincode || '',
    contactEmail: org.contactEmail || '',
    contactPhone: org.contactPhone || '',
  };
};

export const SuperAdminEditOrganisationScreen: React.FC<Props> = ({ navigation, route }) => {
  const { organisationId } = route.params;
  const insets = useSafeAreaInsets();
  const principalRef = useRef<TextInputInstance | null>(null);
  const codeRef = useRef<TextInputInstance | null>(null);
  const customBoardRef = useRef<TextInputInstance | null>(null);
  const districtRef = useRef<TextInputInstance | null>(null);
  const stateRef = useRef<TextInputInstance | null>(null);
  const mandalRef = useRef<TextInputInstance | null>(null);
  const addressRef = useRef<TextInputInstance | null>(null);
  const pincodeRef = useRef<TextInputInstance | null>(null);
  const emailRef = useRef<TextInputInstance | null>(null);
  const phoneRef = useRef<TextInputInstance | null>(null);

  const [org, setOrg] = useState<Organisation | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const res = await superAdminOrgsApi.getById(organisationId);
        if (!active) return;
        setOrg(res.organisation);
        setForm(toForm(res.organisation));
      } catch (err) {
        if (active) setErrorMessage(getSuperAdminErrorMessage(err, 'Could not load organisation.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [organisationId]);

  const set = (key: keyof FormState) => (value: string) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const validate = (): boolean => {
    if (!form) return false;
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.schoolName.trim().length < 2) next.schoolName = 'School name is required.';
    if (form.principalName.trim().length < 2) next.principalName = 'Principal name is required.';
    if (form.schoolCode.trim().length < 4) next.schoolCode = 'School code is required (min 4 chars).';
    if (form.board === 'OTHER' && form.customBoard.trim().length < 2) next.customBoard = 'Enter the board name.';
    if (form.district.trim().length < 2) next.district = 'District is required.';
    if (form.state.trim().length < 2) next.state = 'State is required.';
    if (form.mandal.trim().length < 2) next.mandal = 'Mandal / block is required.';
    if (form.address.trim().length < 5) next.address = 'School address is required.';
    if (!/^[0-9]{6}$/.test(form.pincode.trim())) next.pincode = 'Enter a 6-digit pincode.';
    if (!EMAIL_REGEX.test(form.contactEmail.trim())) next.contactEmail = 'Enter a valid email.';
    if (!/^[+()\d\s-]{6,20}$/.test(form.contactPhone.trim())) next.contactPhone = 'Enter a valid phone number.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (saving || !form) return;
    if (!validate()) {
      setErrorMessage('Please fix the highlighted fields.');
      return;
    }
    setSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await superAdminOrgsApi.update(organisationId, {
        schoolName: form.schoolName.trim(),
        principalName: form.principalName.trim(),
        schoolCode: form.schoolCode.trim(),
        board: form.board,
        customBoard: form.board === 'OTHER' ? form.customBoard.trim() : undefined,
        district: form.district.trim(),
        state: form.state.trim(),
        mandal: form.mandal.trim(),
        address: form.address.trim(),
        pincode: form.pincode.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
      });
      setOrg(res.organisation);
      setForm(toForm(res.organisation));
      setSuccessMessage('Organisation details updated.');
    } catch (err) {
      setErrorMessage(getSuperAdminErrorMessage(err, 'Could not update organisation.'));
    } finally {
      setSaving(false);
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
        <View className="flex-row items-center mb-5" style={{ gap: 12 }}>
          <BackButton
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('SuperAdminHome'))}
            accessibilityLabel="Back to platform console"
          />
          <View className="flex-1">
            <Text className="font-manrope-extrabold text-xl text-textPrimary">Modify Organisation</Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5" numberOfLines={1}>
              {org?.schoolName || 'Update organisation details.'}
            </Text>
          </View>
        </View>

        {loading ? (
          <View className="py-10 items-center justify-center">
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text className="font-manrope-medium text-xs text-textSecondary mt-2">Loading organisation…</Text>
          </View>
        ) : null}

        {!loading && errorMessage && !form ? (
          <View className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2.5">
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text className="font-manrope-medium text-xs text-red-700 flex-1">{errorMessage}</Text>
          </View>
        ) : null}

        {!loading && org && form ? (
          <>
            <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-3 mb-4">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-2">
                  <Text className="font-manrope-bold text-sm text-textPrimary" numberOfLines={2}>{org.schoolName}</Text>
                  <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                    Full school name (editable below). Organisation domain is fixed and cannot be changed.
                  </Text>
                </View>
                <View className="bg-palePeach px-2 py-0.5 rounded-full">
                  <Text className="font-manrope-bold text-[10px] text-primary">{org.orgCode}</Text>
                </View>
              </View>

              <View className="mt-3 rounded-xl bg-white border border-border px-3 py-2">
                <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest">Organisation domain (fixed)</Text>
                <Text className="font-manrope-bold text-xs text-primary mt-1">{org.orgDomain || 'Not configured (legacy organisation)'}</Text>
                <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                  Principal login: {org.orgDomain ? `principal@${org.orgDomain}` : '—'}
                </Text>
              </View>
            </View>

            {successMessage ? (
              <View className="mb-4 p-3.5 rounded-xl bg-green-50 border border-green-200 flex-row items-center gap-2.5">
                <MaterialIcons name="check-circle" size={20} color="#15803D" />
                <Text className="font-manrope-medium text-xs text-green-700 flex-1">{successMessage}</Text>
              </View>
            ) : null}
            {errorMessage ? (
              <View className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2.5">
                <MaterialIcons name="error-outline" size={20} color="#DC2626" />
                <Text className="font-manrope-medium text-xs text-red-700 flex-1">{errorMessage}</Text>
              </View>
            ) : null}

            <Text className="font-manrope-bold text-xs text-textMuted uppercase tracking-widest mb-3">Organisation</Text>
            <FormField label="School name (full name)" value={form.schoolName} onChangeText={set('schoolName')} placeholder="School name" icon="domain" error={errors.schoolName} returnKeyType="next" onSubmitEditing={() => principalRef.current?.focus()} />
            <FormField label="Principal name" value={form.principalName} onChangeText={set('principalName')} placeholder="Full name" icon="person-outline" error={errors.principalName} returnKeyType="next" onSubmitEditing={() => codeRef.current?.focus()} inputRef={principalRef} />
            <FormField label="School code" value={form.schoolCode} onChangeText={set('schoolCode')} placeholder="Unique school code / UDISE" icon="badge" autoCapitalize="characters" error={errors.schoolCode} returnKeyType="next" onSubmitEditing={() => districtRef.current?.focus()} inputRef={codeRef} />

            <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">Board</Text>
            <View className="flex-row flex-wrap mb-2" style={{ gap: 8 }}>
              {BOARD_OPTIONS.map((opt) => {
                const selected = form.board === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setForm((prev) => (prev ? { ...prev, board: opt.value } : prev));
                      setErrors((prev) => ({ ...prev, board: undefined, customBoard: undefined }));
                      setSuccessMessage(null);
                    }}
                    className={`px-3 py-2 rounded-lg border ${selected ? 'bg-palePeach border-primary' : 'bg-white border-border'}`}
                    activeOpacity={0.85}
                  >
                    <Text className={`font-manrope-semibold text-[11px] ${selected ? 'text-primary' : 'text-textSecondary'}`}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {form.board === 'OTHER' ? (
              <FormField label="Board name" value={form.customBoard} onChangeText={set('customBoard')} placeholder="Enter board name" icon="school" error={errors.customBoard} returnKeyType="next" onSubmitEditing={() => districtRef.current?.focus()} inputRef={customBoardRef} />
            ) : <View className="mb-2" />}

            <Text className="font-manrope-bold text-xs text-textMuted uppercase tracking-widest mb-3 mt-2">Location & Contact</Text>
            <FormField label="District" value={form.district} onChangeText={set('district')} placeholder="District" icon="location-city" error={errors.district} returnKeyType="next" onSubmitEditing={() => stateRef.current?.focus()} inputRef={districtRef} />
            <FormField label="State" value={form.state} onChangeText={set('state')} placeholder="State" icon="map" error={errors.state} returnKeyType="next" onSubmitEditing={() => mandalRef.current?.focus()} inputRef={stateRef} />
            <FormField label="Mandal / Block" value={form.mandal} onChangeText={set('mandal')} placeholder="Mandal or block" icon="account-balance" error={errors.mandal} returnKeyType="next" onSubmitEditing={() => addressRef.current?.focus()} inputRef={mandalRef} />
            <FormField label="School address" value={form.address} onChangeText={set('address')} placeholder="Full address" icon="place" error={errors.address} returnKeyType="next" onSubmitEditing={() => pincodeRef.current?.focus()} inputRef={addressRef} />
            <FormField label="Pincode" value={form.pincode} onChangeText={(v) => set('pincode')(v.replace(/[^0-9]/g, '').slice(0, 6))} placeholder="6-digit pincode" icon="pin-drop" keyboardType="number-pad" error={errors.pincode} returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} inputRef={pincodeRef} />
            <FormField label="Contact email" value={form.contactEmail} onChangeText={set('contactEmail')} placeholder="official@school.edu" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" error={errors.contactEmail} returnKeyType="next" onSubmitEditing={() => phoneRef.current?.focus()} inputRef={emailRef} />
            <FormField label="Contact phone" value={form.contactPhone} onChangeText={set('contactPhone')} placeholder="+91 ..." icon="call" keyboardType="phone-pad" error={errors.contactPhone} returnKeyType="done" onSubmitEditing={() => void submit()} inputRef={phoneRef} />

            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => void submit()}
              disabled={saving}
              activeOpacity={0.85}
              className={`h-12 rounded-xl items-center justify-center flex-row ${saving ? 'bg-primary/50' : 'bg-primary'}`}
            >
              {saving ? <ActivityIndicator size="small" color={Colors.white} /> : (
                <>
                  <MaterialIcons name="save" size={18} color={Colors.white} />
                  <Text className="font-manrope-bold text-sm text-white ml-2">Save Changes</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

export default SuperAdminEditOrganisationScreen;
