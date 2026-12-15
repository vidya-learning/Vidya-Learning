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
  const [shortNameEdited, setShortNameEdited] = useState(false);
  const suggestSeq = useRef(0);
  const suggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = (key: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setErrorMessage(null);
  };

  // Recommend an available short name from the school name (checks DB). User can still edit it.
  const onSchoolNameChange = (value: string) => {
    set('schoolName')(value);
    if (shortNameEdited) return;

    if (suggestTimer.current) clearTimeout(suggestTimer.current);
    const name = value.trim();
    if (name.length < 2) {
      setForm((prev) => (prev.shortName ? { ...prev, shortName: '' } : prev));
      return;
    }

    const seq = ++suggestSeq.current;
    suggestTimer.current = setTimeout(async () => {
      setSuggesting(true);
      try {
        const res = await superAdminOrgsApi.suggestShortName(name);
        if (seq !== suggestSeq.current) return;
        setForm((prev) => (shortNameEdited ? prev : { ...prev, shortName: res.shortName }));
      } catch {
        // ignore suggestion failure; user can type manually
      } finally {
        if (seq === suggestSeq.current) setSuggesting(false);
      }
    }, 350);
  };

  const onShortNameChange = (value: string) => {
    setShortNameEdited(true);
    set('shortName')(normalizeShortName(value));
  };

  const shortName = normalizeShortName(form.shortName);
  const principalEmailPreview = shortName ? `principal@${shortName}.org` : 'principal@<shortname>.org';

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.schoolName.trim().length < 2) next.schoolName = 'School name is required.';
    if (!shortName) next.shortName = 'Short name is required.';
    else if (shortName.length < 2 || shortName.length > 8 || !/^[a-z0-9]+$/.test(shortName)) {
      next.shortName = 'Use 2-8 characters: letters and numbers only.';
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
              Register a school and create the principal login.
            </Text>
          </View>
        </View>

        <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-3 mb-4">
          <View className="flex-row items-center gap-2">
            <MaterialIcons name="info-outline" size={16} color={Colors.primary} />
            <Text className="font-manrope-semibold text-[11px] text-textPrimary flex-1">
              This creates the organisation and a principal login. Share the generated credentials with the organisation lead.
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

        <FormField label="Organisation / School Name" value={form.schoolName} onChangeText={onSchoolNameChange} placeholder="e.g. Zilla Parishad High School" icon="business" autoCapitalize="words" returnKeyType="next" error={errors.schoolName} onSubmitEditing={() => shortNameRef.current?.focus()} />

        <FormField
          label="School short name (for login ID)"
          value={form.shortName}
          onChangeText={onShortNameChange}
          placeholder="e.g. zpghs (max 8 chars)"
          icon="alternate-email"
          autoCapitalize="none"
          returnKeyType="next"
          error={errors.shortName}
          inputRef={shortNameRef}
          onSubmitEditing={() => principalRef.current?.focus()}
        />
        <View className="rounded-xl border border-border bg-surfaceSoft px-3 py-2 -mt-2 mb-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest">Principal login ID preview</Text>
            {suggesting ? <ActivityIndicator size="small" color={Colors.primary} /> : null}
          </View>
          <Text className="font-manrope-bold text-sm text-textPrimary mt-1">{principalEmailPreview}</Text>
          <Text className="font-manrope-medium text-[11px] text-textMuted mt-1">
            You can edit only the short name (2-8 letters/numbers). We suggest an available one based on the school name.
          </Text>
        </View>

        <FormField label="Principal Name" value={form.principalName} onChangeText={set('principalName')} placeholder="Principal full name" icon="person-outline" autoCapitalize="words" returnKeyType="next" error={errors.principalName} inputRef={principalRef} onSubmitEditing={() => codeRef.current?.focus()} />
        <FormField label="School Code" value={form.schoolCode} onChangeText={set('schoolCode')} placeholder="UDISE / school code" icon="badge" autoCapitalize="characters" returnKeyType="next" error={errors.schoolCode} inputRef={codeRef} onSubmitEditing={() => (form.board === 'OTHER' ? customBoardRef.current?.focus() : districtRef.current?.focus())} />

        <Text className="font-manrope-semibold text-xs text-textPrimary mb-2">Board / Affiliation</Text>
        <View className="flex-row flex-wrap mb-2" style={{ gap: 8 }}>
          {BOARD_OPTIONS.map((option) => {
            const selected = form.board === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => {
                  setForm((prev) => ({ ...prev, board: option.value, customBoard: option.value === 'OTHER' ? prev.customBoard : '' }));
                  setErrors((prev) => ({ ...prev, customBoard: undefined }));
                }}
                className={`px-3 py-2 rounded-lg border ${selected ? 'bg-palePeach border-primary' : 'bg-white border-border'}`}
              >
                <Text className={`font-manrope-semibold text-[11px] ${selected ? 'text-primary' : 'text-textSecondary'}`}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {form.board === 'OTHER' ? (
          <FormField label="Board name" value={form.customBoard} onChangeText={set('customBoard')} placeholder="Enter board / affiliation name" icon="school" autoCapitalize="words" returnKeyType="next" error={errors.customBoard} inputRef={customBoardRef} onSubmitEditing={() => districtRef.current?.focus()} />
        ) : (
          <View className="mb-2" />
        )}

        <Text className="font-manrope-bold text-sm text-textPrimary mb-3 mt-1">Address</Text>
        <FormField label="District" value={form.district} onChangeText={set('district')} placeholder="District" icon="location-city" autoCapitalize="words" returnKeyType="next" error={errors.district} inputRef={districtRef} onSubmitEditing={() => stateRef.current?.focus()} />
        <FormField label="State" value={form.state} onChangeText={set('state')} placeholder="State" icon="map" autoCapitalize="words" returnKeyType="next" error={errors.state} inputRef={stateRef} onSubmitEditing={() => mandalRef.current?.focus()} />
        <FormField label="Mandal / Block" value={form.mandal} onChangeText={set('mandal')} placeholder="Mandal or block" icon="apartment" autoCapitalize="words" returnKeyType="next" error={errors.mandal} inputRef={mandalRef} onSubmitEditing={() => addressRef.current?.focus()} />
        <FormField label="School Address" value={form.address} onChangeText={set('address')} placeholder="Street / area" icon="place" autoCapitalize="words" returnKeyType="next" error={errors.address} inputRef={addressRef} onSubmitEditing={() => pincodeRef.current?.focus()} />
        <FormField label="Pincode" value={form.pincode} onChangeText={set('pincode')} placeholder="6-digit pincode" icon="pin-drop" keyboardType="number-pad" returnKeyType="next" error={errors.pincode} inputRef={pincodeRef} onSubmitEditing={() => emailRef.current?.focus()} />

        <Text className="font-manrope-bold text-sm text-textPrimary mb-3 mt-1">Contact</Text>
        <FormField label="Contact Email" value={form.contactEmail} onChangeText={set('contactEmail')} placeholder="school@example.com" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" returnKeyType="next" error={errors.contactEmail} inputRef={emailRef} onSubmitEditing={() => phoneRef.current?.focus()} />
        <FormField label="Contact Phone" value={form.contactPhone} onChangeText={set('contactPhone')} placeholder="Phone number" icon="phone" keyboardType="phone-pad" returnKeyType="done" error={errors.contactPhone} inputRef={phoneRef} onSubmitEditing={submit} />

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
