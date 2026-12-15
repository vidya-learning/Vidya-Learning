import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StaffFormLayout, FormMessage } from '../components/StaffFormLayout';
import { FormField } from '../components/FormField';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import { managementClient, type Assignment, type ManagedAccount, type Options, type SecurityEvent } from '../../backend/api/managementClient';
import { getApiErrorMessage } from '../../backend/api/apiClient';
import { superAdminOrgsApi } from '../../backend/api/superAdminClient';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Management'>;
type Mode = 'accounts' | 'assignments' | 'settings' | 'events';
const emptyOptions: Options = { classes: [], subjects: [], teachers: [] };

const Choice = ({ label, selected, onPress, disabled = false }: {
  label: string; selected?: boolean; onPress: () => void; disabled?: boolean;
}) => (
  <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress}
    className={`rounded-lg border p-3 mr-2 mb-2 ${selected ? 'bg-palePeach border-primary' : 'bg-white border-border'}`}>
    <Text className="text-xs text-primary font-manrope-bold">{label}</Text>
  </TouchableOpacity>
);

export const ManagementScreen: React.FC<Props> = ({ navigation, route }) => {
  const { isAuthenticated: platform } = useSuperAdminAuth();
  const client = useMemo(() => managementClient(platform), [platform]);
  const [mode, setMode] = useState<Mode>(route.params?.mode ?? 'accounts');
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);
  const [schoolId, setSchoolId] = useState('');
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [role, setRole] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [search, setSearch] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [outcome, setOutcome] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [editing, setEditing] = useState<ManagedAccount | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const schoolScope = !platform || Boolean(schoolId);
  const scoped = mode === 'accounts' || mode === 'assignments';

  useEffect(() => {
    if (!platform) return;
    let active = true;
    superAdminOrgsApi.list().then(res => {
      if (active) setSchools(res.organisations.map(s => ({ id: s.id, name: s.schoolName })));
    }).catch(err => { if (active) setError(getApiErrorMessage(err)); });
    return () => { active = false; };
  }, [platform]);

  useEffect(() => {
    if (!schoolScope) return;
    let active = true;
    client.options(schoolId || undefined).then(res => {
      if (active) setOptions(res);
    }).catch(err => { if (active) setError(getApiErrorMessage(err)); });
    return () => { active = false; };
  }, [client, schoolId, schoolScope]);

  const fetchData = useCallback(async () => {
    if ((mode === 'accounts' || mode === 'assignments') && !schoolScope) return null;
    if (mode === 'accounts') return { mode, data: await client.accounts({
      schoolId: schoolId || undefined, role: role || undefined,
      classId: classFilter || undefined, search: searchFilter || undefined, page,
    }) } as const;
    if (mode === 'assignments') return { mode, data: await client.assignments(schoolId || undefined) } as const;
    if (mode === 'settings') return { mode, data: await client.settings() } as const;
    return { mode, data: await client.events(page, outcome || undefined) } as const;
  }, [client, mode, schoolScope, schoolId, role, classFilter, searchFilter, page, outcome]);

  const apply = useCallback((result: Awaited<ReturnType<typeof fetchData>>) => {
    if (!result) return;
    if (result.mode === 'accounts') { setAccounts(result.data.items); setTotal(result.data.total); }
    if (result.mode === 'assignments') setAssignments(result.data);
    if (result.mode === 'events') { setEvents(result.data.items); setTotal(result.data.total); }
    if (result.mode === 'settings') setEnabled(result.data.organisationSignupEnabled);
  }, []);

  useEffect(() => {
    let active = true;
    // Start through the promise callback so state reflects external request progress.
    Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError('');
      try {
        const result = await fetchData();
        if (active) apply(result);
      } catch (err) { if (active) setError(getApiErrorMessage(err)); }
      finally { if (active) setLoading(false); }
    });
    return () => { active = false; };
  }, [fetchData, apply]);

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true); setError(''); setSuccess('');
    try {
      await action();
      setPassword('');
      setEditing(null);
      apply(await fetchData());
      setSuccess(message);
    } catch (err) { setError(getApiErrorMessage(err)); }
    finally { setBusy(false); }
  };

  return (
    <StaffFormLayout title={platform ? 'Platform Management' : 'School Management'} onBack={() => navigation.goBack()}>
      <View className="flex-row flex-wrap">
        {(['accounts', 'assignments', ...(platform ? ['settings', 'events'] : [])] as Mode[]).map(item => (
          <Choice key={item} label={item.toUpperCase()} selected={mode === item} disabled={busy}
            onPress={() => { setMode(item); setPage(1); setEditing(null); setPassword(''); setSuccess(''); }} />
        ))}
      </View>
      <FormMessage text={error} />
      <FormMessage text={success} success />
      {platform && scoped ? (
        <View className="mb-4">
          <Text className="font-manrope-bold mb-2">Select organisation</Text>
          <View className="flex-row flex-wrap">
            {schools.map(school => <Choice key={school.id} label={school.name} selected={schoolId === school.id} disabled={busy}
              onPress={() => {
                setSchoolId(school.id); setPage(1); setEditing(null); setAccounts([]); setAssignments([]);
                setOptions(emptyOptions); setTeacherId(''); setClassId(''); setSubjectId(''); setPassword('');
              }} />)}
          </View>
        </View>
      ) : null}
      {loading || busy ? <ActivityIndicator /> : null}
      {scoped && !schoolScope ? <Text>Select an organisation to manage its accounts and assignments.</Text> : null}
      {mode === 'accounts' && schoolScope ? (
        <View>
          <Text className="text-textSecondary mb-3">Browse students across every class and manage faculty accounts.</Text>
          <FormField label="Search by name or email" value={search} onChangeText={setSearch} icon="search" />
          <Choice label="Search" disabled={busy} onPress={() => { setPage(1); setSearchFilter(search.trim()); }} />
          <View className="flex-row flex-wrap">
            {['', 'STUDENT', 'TEACHER'].map(value => <Choice key={value} label={value || 'All roles'} selected={role === value}
              onPress={() => { setRole(value); setPage(1); }} />)}
          </View>
          <View className="flex-row flex-wrap">
            <Choice label="All classes" selected={!classFilter} onPress={() => { setClassFilter(''); setPage(1); }} />
            {options.classes.map(cls => <Choice key={cls.id} label={cls.title} selected={classFilter === cls.id}
              onPress={() => { setClassFilter(cls.id); setPage(1); }} />)}
          </View>
          <Text className="mb-3">{total} accounts</Text>
          {!loading && accounts.length === 0 ? <Text>No accounts match these filters.</Text> : null}
          {accounts.map(account => (
            <View key={account.id} className="border border-border rounded-xl p-4 mb-3">
              <Text className="font-manrope-bold">{account.name} · {account.isActive ? 'Active' : 'Inactive'}</Text>
              <Text className="text-textSecondary">{account.email}</Text>
              <Text className="text-textSecondary mb-2">{account.role} · {account.className || 'Faculty'} {account.section || ''}</Text>
              <View className="flex-row flex-wrap">
                <Choice label="Edit / reset password" disabled={busy} onPress={() => { setEditing({ ...account }); setPassword(''); }} />
                <Choice label={account.isActive ? 'Deactivate' : 'Reactivate'} disabled={busy}
                  onPress={() => void run(() => client.update(account.id, { isActive: !account.isActive }), 'Account status updated; existing sessions revoked.')} />
              </View>
              {editing?.id === account.id ? (
                <View>
                  <FormField label="Name" value={editing.name} onChangeText={name => setEditing({ ...editing, name })} icon="person" />
                  <FormField label="Email" value={editing.email} onChangeText={email => setEditing({ ...editing, email })} icon="email" />
                  {editing.role === 'STUDENT' ? (
                    <View>
                      <Text>Class placement</Text>
                      <View className="flex-row flex-wrap">
                        {options.classes.map(cls => <Choice key={cls.id} label={cls.title} selected={editing.classId === cls.id}
                          onPress={() => setEditing({ ...editing, classId: cls.id })} />)}
                      </View>
                      <FormField label="Section" value={editing.section || ''} onChangeText={section => setEditing({ ...editing, section })} icon="groups" />
                    </View>
                  ) : null}
                  <Choice label="Save account" disabled={busy} onPress={() => void run(() => client.update(editing.id, {
                    name: editing.name, email: editing.email,
                    ...(editing.role === 'STUDENT' ? { classId: editing.classId || undefined, section: editing.section || '' } : {}),
                  }), 'Account updated.')} />
                  <FormField label="New password (8–72 characters, upper/lowercase and number)" value={password} onChangeText={setPassword} secureTextEntry icon="lock" />
                  <Choice label="Reset password & revoke sessions" disabled={busy || !password}
                    onPress={() => void run(() => client.reset(editing.id, password), 'Password reset; previous sessions revoked.')} />
                  <Choice label="Cancel" onPress={() => { setEditing(null); setPassword(''); }} />
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {mode === 'assignments' && schoolScope ? (
        <View>
          <Text className="text-textSecondary mb-3">Assign a teacher to each class and subject they teach. Attendance and teaching tools use these assignments.</Text>
          <Text className="font-manrope-bold">Teacher</Text>
          <View className="flex-row flex-wrap">{options.teachers.map(t => <Choice key={t.id} label={t.name} selected={teacherId === t.id} onPress={() => setTeacherId(t.id)} />)}</View>
          <Text className="font-manrope-bold">Class</Text>
          <View className="flex-row flex-wrap">{options.classes.map(c => <Choice key={c.id} label={c.title} selected={classId === c.id}
            onPress={() => { setClassId(c.id); setSubjectId(''); }} />)}</View>
          <Text className="font-manrope-bold">Subject</Text>
          <View className="flex-row flex-wrap">{options.subjects.filter(s => s.classId === classId).map(s => <Choice key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(s.id)} />)}</View>
          <Choice label="Assign faculty" disabled={busy || !teacherId || !classId || !subjectId}
            onPress={() => void run(() => client.assign({ schoolId: schoolId || undefined, teacherId, classId, subjectId }), 'Faculty assignment saved.')} />
          {assignments.length === 0 && !loading ? <Text>No assignments yet.</Text> : null}
          {assignments.map(a => <View key={a.id} className="border border-border rounded-xl p-4 mb-3">
            <Text className="font-manrope-bold">{a.teacherName}</Text>
            <Text className="mb-2">{a.className} · {a.subjectName}</Text>
            <Choice label="Remove assignment" disabled={busy} onPress={() => void run(() => client.unassign(a.id), 'Assignment removed.')} />
          </View>)}
        </View>
      ) : null}
      {mode === 'settings' && platform ? <View>
        <Text className="font-manrope-bold mb-2">Organisation self-signup</Text>
        <Text className="text-textSecondary mb-3">Controls whether principals can register their own school. Super Admin organisation provisioning remains available.</Text>
        <Choice label={enabled ? 'Enabled — tap to disable' : 'Disabled — tap to enable'} selected={enabled} disabled={busy || loading} onPress={() => setEnabled(!enabled)} />
        <Choice label="Save application settings" disabled={busy || loading} onPress={() => void run(() => client.saveSettings(enabled), 'Settings saved.')} />
      </View> : null}
      {mode === 'events' && platform ? <View>
        <Text className="text-textSecondary mb-3">Authentication, account changes and API failures recorded since event logging was enabled. Credentials and request bodies are excluded.</Text>
        <View className="flex-row flex-wrap">{['', 'success', 'failure'].map(value => <Choice key={value} label={value || 'All events'} selected={outcome === value}
          onPress={() => { setOutcome(value); setPage(1); }} />)}</View>
        <Choice label="Refresh events" disabled={loading} onPress={() => void run(async () => undefined, 'Events refreshed.')} />
        {!loading && events.length === 0 ? <Text>No events match this filter.</Text> : null}
        {events.map(event => <View key={event.id} className="border border-border rounded-xl p-3 mb-2">
          <Text className="font-manrope-bold">{event.outcome.toUpperCase()} · {event.status_code}</Text>
          <Text>{event.action}</Text>
          <Text className="text-textSecondary">{event.resource}</Text>
          <Text className="text-textSecondary">{event.actorName || event.actor_role || 'Unauthenticated request'} · {new Date(event.created_at).toLocaleString()}</Text>
        </View>)}
      </View> : null}
      {(mode === 'accounts' && schoolScope) || mode === 'events' ? <View className="flex-row flex-wrap mt-3">
        <Choice label="Previous" disabled={page <= 1 || loading || busy} onPress={() => setPage(page - 1)} />
        <Text className="p-3">Page {page} / {Math.max(1, Math.ceil(total / 50))}</Text>
        <Choice label="Next" disabled={page * 50 >= total || loading || busy} onPress={() => setPage(page + 1)} />
      </View> : null}
    </StaffFormLayout>
  );
};
