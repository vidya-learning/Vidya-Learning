import React, { useRef, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import { useAppDispatch } from '../../backend/store';
import { updateAdminProfileThunk } from '../../backend/store/slices/adminAuthSlice';
import { FormField } from '../components/FormField';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';

type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;
export function EditProfileScreen({ navigation }: Props) {
  const { user } = useAdminAuth();
  const dispatch = useAppDispatch();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [designation, setDesignation] = useState(user?.designation ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const save = async () => {
    if (submitting.current) return;
    setError(''); setSuccess('');
    if (name.trim().length < 2 || designation.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a name, designation and valid email.'); return;
    }
    if ((email.trim().toLowerCase() !== user?.email || newPassword) && !currentPassword) {
      setError('Enter your current password to change your email or password.'); return;
    }
    submitting.current = true; setBusy(true);
    try {
      await dispatch(updateAdminProfileThunk({
        name: name.trim(), email: email.trim().toLowerCase(), phone, designation: designation.trim(),
        ...(currentPassword ? { currentPassword } : {}),
        ...(newPassword ? { newPassword } : {}),
      })).unwrap();
      setCurrentPassword(''); setNewPassword(''); setSuccess('Profile saved.');
    } catch (err) { setError(typeof err === 'string' ? err : 'Could not save profile.'); }
    finally { submitting.current = false; setBusy(false); }
  };
  return <StaffFormLayout title="Edit Profile" onBack={() => navigation.goBack()}>
    <Text className="text-textSecondary mb-4">{user?.school?.name} · {user?.role === 'TEACHER' ? 'Teacher' : 'Principal / Admin'}</Text>
    <FormMessage text={error} /><FormMessage text={success} success />
    <FormField label="Full Name" value={name} onChangeText={setName} icon="person-outline" autoCapitalize="words" />
    <FormField label="Email" value={email} onChangeText={setEmail} icon="mail-outline" autoCapitalize="none" keyboardType="email-address" />
    <FormField label="Phone" value={phone} onChangeText={setPhone} icon="phone" keyboardType="phone-pad" optional />
    <FormField label="Designation / Subject" value={designation} onChangeText={setDesignation} icon="work-outline" />
    <Text className="text-textSecondary mb-4">Your role and school are assigned by the organisation. Changing your password signs you out; sign in again with the new password.</Text>
    <FormField label="Current Password" value={currentPassword} onChangeText={setCurrentPassword} icon="lock-outline" autoCapitalize="none" secureTextEntry optional />
    <FormField label="New Password" value={newPassword} onChangeText={setNewPassword} icon="lock-outline" autoCapitalize="none" secureTextEntry optional />
    <TouchableOpacity accessibilityRole="button" onPress={() => void save()} disabled={busy} className="h-12 rounded-xl bg-primary items-center justify-center">
      {busy ? <ActivityIndicator color="white" /> : <Text className="font-manrope-bold text-white">Save Profile</Text>}
    </TouchableOpacity>
  </StaffFormLayout>;
}
