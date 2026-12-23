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
import { BackButton } from '../components/BackButton';
import { getSuperAdminErrorMessage, superAdminOrgsApi } from '../../backend/api/superAdminClient';
import { BOARD_OPTIONS, type BoardCode, type CreateOrganisationResponse } from '../../backend/types/organisation';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'SuperAdminCreateOrganisation'>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FormState = {
  schoolName: string;
  shortName: string;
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

const initial: FormState = {
  schoolName: '',
  shortName: '',
  principalName: '',
  schoolCode: '',
  board: 'CBSE',
  customBoard: '',
  district: '',
  state: '',
  mandal: '',
  address: '',
  pincode: '',
  contactEmail: '',
  contactPhone: '',
};

const normalizeShortName = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);

export const SuperAdminCreateOrganisationScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const shortNameRef = useRef<TextInputInstance | null>(null);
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

  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateOrganisationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<{ available: boolean; reason?: string | null; orgDomain?: string; principalEmail?: string } | null>(null);
  const [shortNameEdited, setShortNameEdited] = useState(false);
  const suggestSeq = useRef(0);
  const checkSeq = useRef(0);
  const suggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = (key: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setErrorMessage(null);
  };

  const runAvailabilityCheck = (candidate: string) => {
    if (checkTimer.current) clearTimeout(checkTimer.current);
    const normalized = normalizeShortName(candidate);
    if (normalized.length < 2) {
      setAvailability(null);
      return;
    }
    const seq = ++checkSeq.current;
    checkTimer.current = setTimeout(async () => {
      setChecking(true);
      try {
        const res = await superAdminOrgsApi.suggestShortName(form.schoolName.trim() || 'school', normalized);
        if (seq !== checkSeq.current) return;
        if (res.shortName === normalized) {
          setAvailability({ available: res.available, reason: res.reason, orgDomain: res.orgDomain, principalEmail: res.principalEmail });
        } else {
          setAvailability({ available: false, reason: `Not available. Suggestion: ${res.orgDomain}`, orgDomain: `${normalized}.org`, principalEmail: `principal@${normalized}.org` });
        }
      } catch {
        if (seq === checkSeq.current) setAvailability(null);
      } finally {
        if (seq === checkSeq.current) setChecking(false);
      }
    }, 350);
  };

  const onSchoolNameChange = (value: string) => {
    set('schoolName')(value);
    if (shortNameEdited) return;
    if (suggestTimer.current) clearTimeout(suggestTimer.current);
    const name = value.trim();
    if (name.length < 2) {
      setForm((prev) => (prev.shortName ? { ...prev, shortName: '' } : prev));
      setAvailability(null);
      return;
    }
    const seq = ++suggestSeq.current;
    suggestTimer.current = setTimeout(async () => {
      setSuggesting(true);
      try {
        const res = await superAdminOrgsApi.suggestShortName(name);
        if (seq !== suggestSeq.current) return;
        setForm((prev) => (shortNameEdited ? prev : { ...prev, shortName: res.shortName }));
        if (!shortNameEdited) {
          setAvailability({ available: res.available, reason: res.reason, orgDomain: res.orgDomain, principalEmail: res.principalEmail });
        }
      } catch {
        // ignore suggestion failure; user can type manually
      } finally {
        if (seq === suggestSeq.current) setSuggesting(false);
      }
    }, 350);
  };

  const onShortNameChange = (value: string) => {
    const normalized = normalizeShortName(value);
    setShortNameEdited(true);
    set('shortName')(normalized);
    runAvailabilityCheck(normalized);
  };

  const shortName = normalizeShortName(form.shortName);
  const orgDomainPreview = shortName ? `${shortName}.org` : '<name>.org';
  const principalEmailPreview = shortName ? `principal@${shortName}.org` : 'principal@<name>.org';

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.schoolName.trim().length < 2) next.schoolName = 'School name is required.';
    if (!shortName) next.shortName = 'Organisation domain name is required.';
    else if (shortName.length < 2 || shortName.length > 8 || !/^[a-z][a-z0-9]*$/.test(shortName)) {
      next.shortName = 'Use 2-8 chars: letters/numbers, start with a letter.';
    } else if (availability && availability.available === false && availability.orgDomain === `${shortName}.org`) {
      next.shortName = availability.reason || 'This organisation domain is already taken.';
    }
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
        shortName,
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
      setCreated(res);
      setForm(initial);
      setShortNameEdited(false);
      setAvailability(null);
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
        <View className="flex-row items-center mb-5" style={{ gap: 12 }}>
          <BackButton
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('SuperAdminHome'))}
            accessibilityLabel="Back to platform console"
          />
          <View className="flex-1">
            <Text className="font-manrope-extrabold text-xl text-textPrimary">Create Organisation</Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">
              Register a school and create the principal login.
            </Text>
          </View>
        </View>

        <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-3 mb-4">
          <View className="flex-row items-center gap-2">
            <MaterialIcons name="info-outline" size={16} color={Colors.primary} />
            <Text className="font-manrope-semibold text-[11px] text-textPrimary flex-1">
              This creates the organisation and a principal login. The organisation domain is fixed after creation.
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
            <Text className="font-manrope-medium text-xs text-green-800 mb-2">
              Organisation domain (fixed): {created.organisation.orgDomain}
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

        <Text className="font-manrope-bold text-xs text-textMuted uppercase tracking-widest mb-3">Organisation</Text>
        <FormField
          label="School name"
          value={form.schoolName}
          onChangeText={onSchoolNameChange}
          placeholder="e.g. Zilla Parishad High School"
          icon="domain"
          error={errors.schoolName}
          returnKeyType="next"
          onSubmitEditing={() => shortNameRef.current?.focus()}
        />

        <View className="mb-4">
          <FormField
            label="Organisation domain name"
            value={form.shortName}
            onChangeText={onShortNameChange}
            placeholder="e.g. zphs1234"
            icon="alternate-email"
            autoCapitalize="none"
            error={errors.shortName}
            returnKeyType="next"
            onSubmitEditing={() => principalRef.current?.focus()}
            inputRef={shortNameRef}
          />
          <View className="rounded-xl border border-border bg-surfaceSoft px-3 py-2 -mt-2">
            <View className="flex-row items-center justify-between">
              <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest">
                Organisation domain (fixed after creation)
              </Text>
              {suggesting || checking ? <ActivityIndicator size="small" color={Colors.primary} /> : null}
            </View>
            <Text className="font-manrope-bold text-xs text-primary mt-1">{orgDomainPreview}</Text>
            <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
              Principal login: {principalEmailPreview}
            </Text>
            {availability ? (
              <Text className={`font-manrope-semibold text-[11px] mt-1 ${availability.available ? 'text-green-700' : 'text-red-700'}`}>
                {availability.available ? 'Available' : (availability.reason || 'Not available')}
              </Text>
            ) : (
              <Text className="font-manrope-medium text-[11px] text-textMuted mt-1">
                Auto-suggested from school name initials + number. You can edit before creating.
              </Text>
            )}
          </View>
        </View>

        <FormField
          label="Principal name"
          value={form.principalName}
          onChangeText={set('principalName')}
          placeholder="Full name"
          icon="person-outline"
          error={errors.principalName}
          returnKeyType="next"
          onSubmitEditing={() => codeRef.current?.focus()}
          inputRef={principalRef}
        />
        <FormField
          label="School code"
          value={form.schoolCode}
          onChangeText={set('schoolCode')}
          placeholder="Unique school code / UDISE"
          icon="badge"
          autoCapitalize="characters"
          error={errors.schoolCode}
          returnKeyType="next"
          onSubmitEditing={() => districtRef.current?.focus()}
          inputRef={codeRef}
        />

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
                  setForm((prev) => ({ ...prev, board: opt.value }));
                  setErrors((prev) => ({ ...prev, board: undefined, customBoard: undefined }));
                }}
                className={`px-3 py-2 rounded-lg border ${selected ? 'bg-palePeach border-primary' : 'bg-white border-border'}`}
                activeOpacity={0.85}
              >
                <Text className={`font-manrope-semibold text-[11px] ${selected ? 'text-primary' : 'text-textSecondary'}`}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {form.board === 'OTHER' ? (
          <FormField
            label="Board name"
            value={form.customBoard}
            onChangeText={set('customBoard')}
            placeholder="Enter board name"
            icon="school"
            error={errors.customBoard}
            returnKeyType="next"
            onSubmitEditing={() => districtRef.current?.focus()}
            inputRef={customBoardRef}
          />
        ) : (
          <View className="mb-2" />
        )}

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
          disabled={loading}
          activeOpacity={0.85}
          className={`h-12 rounded-xl items-center justify-center flex-row ${loading ? 'bg-primary/50' : 'bg-primary'}`}
        >
          {loading ? <ActivityIndicator size="small" color={Colors.white} /> : (
            <>
              <MaterialIcons name="add-business" size={18} color={Colors.white} />
              <Text className="font-manrope-bold text-sm text-white ml-2">Create Organisation</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

export default SuperAdminCreateOrganisationScreen;
