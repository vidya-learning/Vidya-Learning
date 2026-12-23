import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import { getApiErrorMessage, staffApi } from '../../backend/api/apiClient';
import { FormField } from '../components/FormField';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';
import type { CreateStudentInput } from '../../backend/types/auth';

type Props = NativeStackScreenProps<RootStackParamList, 'AddAccount'>;

const hasReservedKeyword = (v: string) => { const c = v.toLowerCase().replace(/[^a-z0-9]/g,''); return ['principal','admin'].some(k => c.includes(k)); };
const normalizeUsername = (value: string) => value.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 31);

export function AddAccountScreen({ route, navigation }: Props) {
  const { user } = useAdminAuth();
  const teacher = route.params.role === 'TEACHER';
  const orgDomain = (user?.school as any)?.orgDomain as string | null | undefined;
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [grade, setGrade] = useState('8');
  const [section, setSection] = useState('A');
  const [designation, setDesignation] = useState('Teacher');
  const [medium, setMedium] = useState<CreateStudentInput['medium']>('ENGLISH');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const allowed = !!user?.school && (!teacher || user.role !== 'TEACHER');

  const suggested = useMemo(() => {
    const base = normalizeUsername((name.split(/\s+/).filter(Boolean)[0] || ''));
    if (!base) return '';
    if (hasReservedKeyword(base)) return `${base}1`;
    return base;
  }, [name]);

  const effectiveUsername = normalizeUsername(usernameEdited ? username : (username || suggested));
  const emailPreview = effectiveUsername && orgDomain ? `${effectiveUsername}@${orgDomain}` : effectiveUsername ? `${effectiveUsername}@<org-domain>` : 'name@<org-domain>';

  const onNameChange = (v: string) => {
    setName(v);
    if (!usernameEdited) {
      const next = normalizeUsername((v.split(/\s+/).filter(Boolean)[0] || ''));
      setUsername(next);
    }
  };

  const onUsernameChange = (v: string) => {
    setUsernameEdited(true);
    setUsername(normalizeUsername(v));
  };

  const submit = async () => {
    if (submitting.current || !allowed) return;
    setError(''); setSuccess('');
    if (!orgDomain) {
      setError('This organisation does not have an organisation domain configured. Ask your platform administrator to set it up.');
      return;
    }
    if (name.trim().length < 2 || password.length < 8) {
      setError('Enter a name and a password of at least 8 characters.'); return;
    }
    if (!/^[a-z0-9][a-z0-9._-]{1,30}$/.test(effectiveUsername)) {
      setError('Enter a valid username (letters/numbers, dot, underscore, hyphen).'); return;
    }
    if (hasReservedKeyword(effectiveUsername)) {
      setError('This username is reserved (admin/principal not allowed). Choose a different name.'); return;
    }
    if (!teacher && (!/^(6|7|8|9|10)$/.test(grade) || !/^[A-Z]$/i.test(section.trim()))) {
      setError('Choose grade 6-10 and a section letter A-Z.'); return;
    }
    submitting.current = true; setBusy(true);
    try {
      const account = { name: name.trim(), username: effectiveUsername, password };
      const result = teacher
        ? await staffApi.createTeacher({ ...account, designation, phone })
        : await staffApi.createStudent({ ...account, grade: Number(grade), section: section.trim().toUpperCase(), medium, parentPhone: phone });
      setSuccess(`${result.user.name} (${result.user.email}) was created in ${user?.school?.name}. Share the password with them. They can now sign in to the ${teacher ? 'staff' : 'student'} portal.`);
      setName(''); setUsername(''); setUsernameEdited(false); setPassword(''); setPhone('');
    } catch (err) { setError(getApiErrorMessage(err)); }
    finally { submitting.current = false; setBusy(false); }
  };

  return <StaffFormLayout title={teacher ? 'Add Teacher' : 'Add Student'} onBack={() => navigation.goBack()}>
    <Text className="text-textSecondary mb-1">School: {user?.school?.name || 'No school linked'}</Text>
    <Text className="text-textSecondary mb-4">Organisation domain: {orgDomain || 'Not configured'}</Text>
    {!allowed ? <FormMessage text="Your account cannot create this account type. A linked school is required." /> : <>
      <FormMessage text={error} />
      <FormMessage text={success} success />

      <FormField label="Full Name" value={name} onChangeText={onNameChange} icon="person-outline" autoCapitalize="words" />
      <FormField label="Account username" value={effectiveUsername} onChangeText={onUsernameChange} icon="alternate-email" autoCapitalize="none" placeholder="e.g. ravi.k" />
      <View className="rounded-xl border border-border bg-surfaceSoft px-3 py-2 mb-4 -mt-2">
        <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest">Account login (organisation domain)</Text>
        <Text className="font-manrope-bold text-xs text-primary mt-1">{emailPreview}</Text>
        <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
          Username is the name before @. Do not use reserved names like admin/principal.
        </Text>
      </View>

      <FormField label="Initial Password" value={password} onChangeText={setPassword} icon="lock-outline" secureTextEntry autoCapitalize="none" placeholder="At least 8 characters" />
      {teacher ? <FormField label="Designation / Subject" value={designation} onChangeText={setDesignation} icon="work-outline" /> : <>
        <FormField label="Grade" value={grade} onChangeText={setGrade} icon="school" keyboardType="number-pad" placeholder="6-10" />
        <FormField label="Section" value={section} onChangeText={setSection} icon="class" autoCapitalize="characters" />
        <Text className="font-manrope-semibold text-textPrimary mb-2">Medium</Text>
        <View className="flex-row flex-wrap mb-4" style={{ gap: 8 }}>
          {(['ENGLISH', 'TELUGU', 'URDU'] as const).map(value =>
            <TouchableOpacity key={value} accessibilityRole="radio" accessibilityState={{ checked: medium === value }}
              onPress={() => setMedium(value)} className={`p-2 rounded-lg border ${medium === value ? 'bg-palePeach border-primary' : 'border-border'}`}>
              <Text>{value}</Text>
            </TouchableOpacity>)}
        </View>
      </>}
      <FormField label={teacher ? 'Phone' : 'Parent Phone'} value={phone} onChangeText={setPhone} icon="phone" keyboardType="phone-pad" optional />
      <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => void submit()}
        className="h-12 rounded-xl bg-primary items-center justify-center">
        {busy ? <ActivityIndicator color="white" /> : <Text className="font-manrope-bold text-white">{teacher ? 'Create Teacher' : 'Create Student'}</Text>}
      </TouchableOpacity>
      {user?.role !== 'TEACHER' ? (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => navigation.navigate('BulkImport', { role: teacher ? 'TEACHER' : 'STUDENT' })}
          className="mt-4 rounded-xl border border-border bg-surfaceSoft px-4 py-3"
        >
          <Text className="font-manrope-bold text-xs text-primary">
            Need to add many {teacher ? 'teachers' : 'students'} at once?
          </Text>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
            Upload a CSV or Excel (.xlsx) sheet instead →
          </Text>
        </TouchableOpacity>
      ) : null}
    </>}
  </StaffFormLayout>;
}


