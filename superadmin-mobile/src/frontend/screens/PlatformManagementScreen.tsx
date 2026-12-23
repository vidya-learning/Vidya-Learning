import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StaffFormLayout, FormMessage } from '../components/StaffFormLayout';
import { FormField } from '../components/FormField';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import { managementClient, type Assignment, type ManagedAccount, type Options, type SecurityEvent } from '../../backend/api/managementClient';
import { getSuperAdminErrorMessage } from '../../backend/api/superAdminClient';
import { superAdminOrgsApi } from '../../backend/api/superAdminClient';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'PlatformManagement'>;
type Mode = 'accounts' | 'assignments' | 'curriculum' | 'school' | 'settings' | 'events';
const emptyOptions: Options = { classes: [], subjects: [], teachers: [], sections: [] };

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
  const [accountStats, setAccountStats] = useState({ total: 0, students: 0, teachers: 0 });
  const [role, setRole] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [search, setSearch] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [orgSearch, setOrgSearch] = useState('');
  const [outcome, setOutcome] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [editing, setEditing] = useState<ManagedAccount | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [classGrade, setClassGrade] = useState('');
  const [classTitle, setClassTitle] = useState('');
  const [sectionName, setSectionName] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [subjectDescription, setSubjectDescription] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [board, setBoard] = useState('');
  const [district, setDistrict] = useState('');
  const [mandal, setMandal] = useState('');
  const [address, setAddress] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const schoolScope = !platform || Boolean(schoolId);
  const scoped = mode === 'accounts' || mode === 'assignments';

  useEffect(() => {
    if (platform || mode !== 'school') return;
    let active = true;
    client.school().then(profile => {
      if (!active) return;
      setSchoolName(profile.name ?? ''); setSchoolCode(profile.udiseCode ?? ''); setBoard(profile.board ?? '');
      setDistrict(profile.district ?? ''); setMandal(profile.mandal ?? ''); setAddress(profile.address ?? '');
      setStateName(profile.state ?? ''); setPincode(profile.pincode ?? ''); setContactEmail(profile.contactEmail ?? '');
      setContactPhone(profile.contactPhone ?? '');
    }).catch(err => { if (active) setError(getSuperAdminErrorMessage(err)); });
    return () => { active = false; };
  }, [client, mode, platform]);

  useEffect(() => {
    if (!platform) return;
    let active = true;
    superAdminOrgsApi.list().then(res => {
      if (active) setSchools(res.organisations.map(s => ({ id: s.id, name: s.schoolName })));
    }).catch(err => { if (active) setError(getSuperAdminErrorMessage(err)); });
    return () => { active = false; };
  }, [platform]);

  useEffect(() => {
    if (!schoolScope) return;
    let active = true;
    client.options(schoolId || undefined).then(res => {
      if (active) setOptions(res);
    }).catch(err => { if (active) setError(getSuperAdminErrorMessage(err)); });
    return () => { active = false; };
  }, [client, schoolId, schoolScope]);

  const fetchData = useCallback(async () => {
    if ((mode === 'accounts' || mode === 'assignments') && !schoolScope) return null;
    if (mode === 'accounts') return { mode, data: await client.accounts({
      schoolId: schoolId || undefined, role: role || undefined,
      classId: classFilter || undefined, section: sectionFilter || undefined, search: searchFilter || undefined, page,
    }) } as const;
    if (mode === 'assignments') return { mode, data: await client.assignments(schoolId || undefined) } as const;
    if (mode === 'curriculum') return { mode, data: await client.options(schoolId || undefined) } as const;
    if (mode === 'school') return { mode, data: await client.school() } as const;
    if (mode === 'settings') return { mode, data: await client.settings() } as const;
    return { mode, data: await client.events(page, outcome || undefined) } as const;
    }, [client, mode, schoolScope, schoolId, role, classFilter, sectionFilter, searchFilter, page, outcome]);

  const apply = useCallback((result: Awaited<ReturnType<typeof fetchData>>) => {
    if (!result) return;
    if (result.mode === 'accounts') { setAccounts(result.data.items); setTotal(result.data.total); setAccountStats(result.data.stats ?? { total: result.data.total, students: 0, teachers: 0 }); }
    if (result.mode === 'assignments') setAssignments(result.data);
    if (result.mode === 'curriculum') setOptions(result.data);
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
      } catch (err) { if (active) setError(getSuperAdminErrorMessage(err)); }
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
    } catch (err) { setError(getSuperAdminErrorMessage(err)); }
    finally { setBusy(false); }
  };

  return (
    <StaffFormLayout title={platform ? 'Platform Management' : 'School Management'} onBack={() => navigation.goBack()}>
      <View className="flex-row flex-wrap">
        {([...(platform ? ['accounts', 'settings', 'events'] : ['accounts', 'assignments', 'curriculum', 'school'])] as Mode[]).map(item => (
          <Choice key={item} label={item.toUpperCase()} selected={mode === item} disabled={busy}
            onPress={() => { setMode(item); setPage(1); setEditing(null); setPassword(''); setSuccess(''); }} />
        ))}
      </View>
      <FormMessage text={error} />
      <FormMessage text={success} success />
      {platform && scoped ? (
        <View className="mb-4">
          <Text className="font-manrope-bold mb-2">Organisation</Text>
          <Text className="text-textSecondary mb-2">Search and select an organisation to view its accounts.</Text>
          <FormField label="Search organisation" value={orgSearch} onChangeText={setOrgSearch} icon="search" placeholder="Type school name" />
          <View className="flex-row flex-wrap">
            {schools.filter(s => !orgSearch.trim() || s.name.toLowerCase().includes(orgSearch.trim().toLowerCase())).slice(0, 8).map(school => (
              <Choice key={school.id} label={school.name} selected={schoolId === school.id} disabled={busy}
                onPress={() => {
                  setSchoolId(school.id); setPage(1); setEditing(null); setAccounts([]); setAssignments([]);
                  setOptions(emptyOptions); setTeacherId(''); setClassId(''); setSubjectId(''); setPassword('');
                  setSearch(''); setSearchFilter(''); setRole(''); setClassFilter(''); setSectionFilter('');
                }} />
            ))}
          </View>
          {schoolId ? <Text className="text-textSecondary mt-1">Selected: {schools.find(s => s.id === schoolId)?.name || 'Organisation'}</Text> : null}
        </View>
      ) : null}
      {loading || busy ? <ActivityIndicator /> : null}
      {scoped && !schoolScope ? <Text>Select an organisation to view its accounts.</Text> : null}
      {mode === 'accounts' && schoolScope ? (
        <View>
          <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-4">
            <Text className="font-manrope-bold text-textPrimary mb-1">Account stats</Text>
            <Text className="text-textSecondary mb-3">{platform ? (schools.find(s => s.id === schoolId)?.name || 'Selected organisation') : 'Your organisation'}</Text>
            <View className="flex-row" style={{ gap: 10 }}>
              {[
                { label: 'Total accounts', value: String(accountStats.total) },
                { label: 'Students', value: String(accountStats.students) },
                { label: 'Faculty', value: String(accountStats.teachers) },
              ].map(stat => (
                <View key={stat.label} className="flex-1 rounded-xl bg-white border border-border px-3 py-3 items-center">
                  <Text className="font-manrope-extrabold text-lg text-primary">{stat.value}</Text>
                  <Text className="font-manrope-medium text-[10px] text-textSecondary mt-0.5 text-center">{stat.label}</Text>
                </View>
              ))}
            </View>
            <Text className="font-manrope-medium text-[10px] text-textMuted mt-2">Stats reflect current filters.</Text>
          </View>

          <Text className="font-manrope-bold text-textPrimary mb-2">Filters</Text>
          <Text className="font-manrope-semibold text-[11px] text-textMuted mb-1 uppercase tracking-widest">Role</Text>
          <View className="flex-row flex-wrap mb-2">
            {[{ label: 'All roles', value: '' }, { label: 'Students', value: 'STUDENT' }, { label: 'Teachers', value: 'TEACHER' }].map(item => (
              <Choice key={item.label} label={item.label} selected={role === item.value} onPress={() => { setRole(item.value); setPage(1); }} />
            ))}
          </View>

          <Text className="font-manrope-semibold text-[11px] text-textMuted mb-1 uppercase tracking-widest">Class</Text>
          <View className="flex-row flex-wrap mb-2">
            <Choice label="All classes" selected={!classFilter} onPress={() => { setClassFilter(''); setSectionFilter(''); setPage(1); }} />
            {options.classes.map(cls => <Choice key={cls.id} label={cls.title} selected={classFilter === cls.id}
              onPress={() => { setClassFilter(cls.id); setSectionFilter(''); setPage(1); }} />)}
          </View>

          <Text className="font-manrope-semibold text-[11px] text-textMuted mb-1 uppercase tracking-widest">Section</Text>
          <View className="flex-row flex-wrap mb-3">
            <Choice label="All sections" selected={!sectionFilter} onPress={() => { setSectionFilter(''); setPage(1); }} />
            {(classFilter ? options.sections.filter(sec => sec.classId === classFilter) : options.sections.filter((sec, i, arr) => arr.findIndex(x => x.name === sec.name) === i)).map(sec => (
              <Choice key={sec.id} label={`Section ${sec.name}`} selected={sectionFilter === sec.name}
                onPress={() => { setSectionFilter(sec.name); setPage(1); }} />
            ))}
          </View>

          <FormField label="Search account (name or email)" value={search} onChangeText={setSearch} icon="search" />
          <View className="flex-row flex-wrap mb-2">
            <Choice label="Search" disabled={busy} onPress={() => { setPage(1); setSearchFilter(search.trim()); }} />
            <Choice label="Clear" disabled={busy} onPress={() => { setSearch(''); setSearchFilter(''); setPage(1); }} />
          </View>

          <Text className="mb-3 font-manrope-semibold text-textSecondary">{total} account{total === 1 ? '' : 's'} found</Text>
          {!loading && accounts.length === 0 ? <View className="border border-dashed border-border rounded-xl p-4 items-center"><Text className="text-textSecondary">No accounts match these filters.</Text></View> : null}
          {accounts.map(account => (
            <View key={account.id} className="border border-border rounded-xl p-4 mb-3">
              <Text className="font-manrope-bold">{account.name} ? {account.isActive ? 'Active' : 'Inactive'}</Text>
              <Text className="text-textSecondary">{account.email}</Text>
              <Text className="text-textSecondary mb-2">{account.role} ? {account.className || 'Faculty'} {account.section || ''}</Text>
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
                  <FormField label="New password (8-72 characters, upper/lowercase and number)" value={password} onChangeText={setPassword} secureTextEntry icon="lock" />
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
            <Text className="mb-2">{a.className} Â· {a.subjectName}</Text>
            <Choice label="Remove assignment" disabled={busy} onPress={() => void run(() => client.unassign(a.id), 'Assignment removed.')} />
          </View>)}
        </View>
      ) : null}
      {mode === 'curriculum' && !platform ? <View>
        <Text className="text-textSecondary mb-4">Manage the classes, sections and subjects used by your school. Existing platform curriculum remains available.</Text>
        <Text className="font-manrope-bold mb-2">Add class</Text>
        <FormField label="Grade (1â€“20)" value={classGrade} onChangeText={setClassGrade} icon="numbers" keyboardType="number-pad" />
        <FormField label="Class title" value={classTitle} onChangeText={setClassTitle} icon="class" />
        <Choice label="Create class" disabled={busy || !classGrade || !classTitle} onPress={() => void run(() => client.createClass({
          grade: Number(classGrade), title: classTitle.trim(), subtitle: `Grade ${classGrade}`,
        }), 'Class created.')} />
        <Text className="font-manrope-bold mt-4 mb-2">Sections</Text>
        <Text className="font-manrope-bold">Class</Text>
        <View className="flex-row flex-wrap">{options.classes.map(c => <Choice key={c.id} label={c.title} selected={classId === c.id}
          onPress={() => { setClassId(c.id); setSubjectId(''); }} />)}</View>
        <FormField label="Section name" value={sectionName} onChangeText={setSectionName} icon="groups" />
        <Choice label="Add section" disabled={busy || !classId || !sectionName} onPress={() => void run(() => client.createSection({ classId, name: sectionName.trim() }), 'Section added.')} />
        {options.sections.filter(section => section.classId === classId).map(section => <View key={section.id} className="border border-border rounded-xl p-3 mb-2 flex-row items-center justify-between">
          <Text className="font-manrope-bold">Section {section.name}</Text>
          <Choice label="Remove" disabled={busy} onPress={() => void run(() => client.deleteSection(section.id), 'Section removed.')} />
        </View>)}
        <Text className="font-manrope-bold mt-4 mb-2">Subjects</Text>
        <FormField label="Subject name" value={subjectName} onChangeText={setSubjectName} icon="menu-book" />
        <FormField label="Description (optional)" value={subjectDescription} onChangeText={setSubjectDescription} icon="description" optional />
        <Choice label="Add subject" disabled={busy || !classId || !subjectName} onPress={() => void run(() => client.createSubject({ classId, name: subjectName.trim(), description: subjectDescription.trim() || undefined }), 'Subject added.')} />
        {options.subjects.filter(subject => subject.classId === classId).map(subject => <View key={subject.id} className="border border-border rounded-xl p-3 mb-2 flex-row items-center justify-between">
          <Text className="font-manrope-bold flex-1">{subject.name}</Text>
          <Choice label="Remove" disabled={busy} onPress={() => void run(() => client.deleteSubject(subject.id), 'Subject removed.')} />
        </View>)}
        <Text className="font-manrope-bold mt-4 mb-2">School classes</Text>
        {options.classes.map(c => <View key={c.id} className="border border-border rounded-xl p-3 mb-2 flex-row items-center justify-between">
          <Text className="font-manrope-bold flex-1">{c.title}</Text>
          <Choice label="Remove" disabled={busy} onPress={() => void run(() => client.deleteClass(c.id), 'Class removed.')} />
        </View>)}
      </View> : null}
      {mode === 'school' && !platform ? <View>
        <Text className="text-textSecondary mb-4">Update the organisation details shown to staff and students.</Text>
        <FormField label="School name" value={schoolName} onChangeText={setSchoolName} icon="domain" />
        <FormField label="School code / UDISE" value={schoolCode} onChangeText={setSchoolCode} icon="badge" />
        <FormField label="Board" value={board} onChangeText={setBoard} icon="account-balance" optional />
        <FormField label="District" value={district} onChangeText={setDistrict} icon="location-city" />
        <FormField label="Mandal" value={mandal} onChangeText={setMandal} icon="place" optional />
        <FormField label="Address" value={address} onChangeText={setAddress} icon="home" optional />
        <FormField label="State" value={stateName} onChangeText={setStateName} icon="map" optional />
        <FormField label="Pincode" value={pincode} onChangeText={setPincode} icon="pin-drop" optional />
        <FormField label="Contact email" value={contactEmail} onChangeText={setContactEmail} icon="email" keyboardType="email-address" optional />
        <FormField label="Contact phone" value={contactPhone} onChangeText={setContactPhone} icon="phone" keyboardType="phone-pad" optional />
        <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => void run(() => client.updateSchool({
          name: schoolName.trim(), udiseCode: schoolCode.trim(), board: board.trim() || undefined,
          district: district.trim(), mandal: mandal.trim() || undefined, address: address.trim() || undefined,
          state: stateName.trim() || undefined, pincode: pincode.trim() || undefined,
          contactEmail: contactEmail.trim() || undefined, contactPhone: contactPhone.trim() || undefined,
        }), 'School profile updated.')} className="h-12 rounded-xl bg-primary items-center justify-center mb-3">
          {busy ? <ActivityIndicator color="white" /> : <Text className="font-manrope-bold text-white">Save School Profile</Text>}
        </TouchableOpacity>
      </View> : null}
      {mode === 'settings' && platform ? <View>
        <Text className="font-manrope-bold mb-2">Organisation self-signup</Text>
        <Text className="text-textSecondary mb-3">Controls whether principals can register their own school. Super Admin organisation provisioning remains available.</Text>
        <Choice label={enabled ? 'Enabled â€” tap to disable' : 'Disabled â€” tap to enable'} selected={enabled} disabled={busy || loading} onPress={() => setEnabled(!enabled)} />
        <Choice label="Save application settings" disabled={busy || loading} onPress={() => void run(() => client.saveSettings(enabled), 'Settings saved.')} />
      </View> : null}
      {mode === 'events' && platform ? <View>
        <Text className="text-textSecondary mb-3">Authentication, account changes and API failures recorded since event logging was enabled. Credentials and request bodies are excluded.</Text>
        <View className="flex-row flex-wrap">{['', 'success', 'failure'].map(value => <Choice key={value} label={value || 'All events'} selected={outcome === value}
          onPress={() => { setOutcome(value); setPage(1); }} />)}</View>
        <Choice label="Refresh events" disabled={loading} onPress={() => void run(async () => undefined, 'Events refreshed.')} />
        {!loading && events.length === 0 ? <Text>No events match this filter.</Text> : null}
        {events.map(event => <View key={event.id} className="border border-border rounded-xl p-3 mb-2">
          <Text className="font-manrope-bold">{event.outcome.toUpperCase()} Â· {event.status_code}</Text>
          <Text>{event.action}</Text>
          <Text className="text-textSecondary">{event.resource}</Text>
          <Text className="text-textSecondary">{event.actorName || event.actor_role || 'Unauthenticated request'} Â· {new Date(event.created_at).toLocaleString()}</Text>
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


export const PlatformManagementScreen = ManagementScreen;
