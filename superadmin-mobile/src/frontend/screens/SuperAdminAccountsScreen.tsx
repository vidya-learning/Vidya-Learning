import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Colors from '../constants/colors';
import { Dropdown, type DropdownOption } from '../components/Dropdown';
import { FormField } from '../components/FormField';
import { managementClient, type ManagedAccount, type Options } from '../../backend/api/managementClient';
import { getSuperAdminErrorMessage, superAdminOrgsApi } from '../../backend/api/superAdminClient';
import type { Organisation } from '../../backend/types/organisation';
import type { SuperAdminTabScreenProps } from '../navigation/types';

const emptyOptions: Options = { classes: [], subjects: [], teachers: [], sections: [] };
const PAGE_SIZE = 50;

const SmallButton = ({ label, onPress, disabled = false, tone = 'default' }: {
  label: string; onPress: () => void; disabled?: boolean; tone?: 'default' | 'danger' | 'primary';
}) => {
  const styles = tone === 'primary'
    ? 'bg-primary border-primary'
    : tone === 'danger'
      ? 'bg-red-50 border-red-200'
      : 'bg-white border-border';
  const textStyle = tone === 'primary'
    ? 'text-white'
    : tone === 'danger'
      ? 'text-red-700'
      : 'text-primary';
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`h-8 rounded-lg border px-3 items-center justify-center ${styles}`}
      activeOpacity={0.8}
    >
      <Text className={`font-manrope-bold text-[11px] ${textStyle}`}>{label}</Text>
    </TouchableOpacity>
  );
};

export const SuperAdminAccountsScreen: React.FC<SuperAdminTabScreenProps> = () => {
  const insets = useSafeAreaInsets();
  const client = useMemo(() => managementClient(true), []);
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [orgQuery, setOrgQuery] = useState('');
  const [showAllOrgs, setShowAllOrgs] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState({ total: 0, students: 0, teachers: 0 });
  const [role, setRole] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [openDropdown, setOpenDropdown] = useState<'role' | 'class' | 'section' | 'editClass' | null>(null);
  const [search, setSearch] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [editing, setEditing] = useState<ManagedAccount | null>(null);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadOrganisations = useCallback(async () => {
    try {
      const res = await superAdminOrgsApi.list();
      setOrganisations(res.organisations);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not load organisations.'));
    }
  }, []);

  useFocusEffect(useCallback(() => { void loadOrganisations(); }, [loadOrganisations]));

  const selectedOrg = organisations.find((org) => org.id === selectedOrgId) ?? null;
  const q = orgQuery.trim().toLowerCase();
  const filteredOrgs = organisations.filter((org) =>
    !q || [org.schoolName, org.orgCode, org.orgDomain, org.schoolCode, org.district]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(q))
  );
  const visibleOrgs = showAllOrgs ? filteredOrgs : filteredOrgs.slice(0, 6);

  const loadOptions = useCallback(async () => {
    if (!selectedOrgId) return;
    try {
      setOptions(await client.options(selectedOrgId));
    } catch {
      // Options are optional (class/section filters); keep the accounts view usable.
      setOptions(emptyOptions);
    }
  }, [client, selectedOrgId]);

  useEffect(() => {
    const timer = setTimeout(() => { void loadOptions(); }, 0);
    return () => clearTimeout(timer);
  }, [loadOptions]);

  const loadAccounts = useCallback(async () => {
    if (!selectedOrgId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await client.accounts({
        schoolId: selectedOrgId,
        role: role || undefined,
        classId: classFilter || undefined,
        section: sectionFilter || undefined,
        search: searchFilter || undefined,
        page,
      });
      setAccounts(res.items);
      setTotal(res.total);
      setStats(res.stats ?? { total: res.total, students: 0, teachers: 0 });
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not load accounts.'));
    } finally {
      setLoading(false);
    }
  }, [client, selectedOrgId, role, classFilter, sectionFilter, searchFilter, page]);

  useEffect(() => {
    const timer = setTimeout(() => { void loadAccounts(); }, 0);
    return () => clearTimeout(timer);
  }, [loadAccounts]);

  const refresh = async () => Promise.all([loadOrganisations(), loadOptions(), loadAccounts()]);

  const selectOrg = (id: string) => {
    setSelectedOrgId(id);
    setRole('');
    setClassFilter('');
    setSectionFilter('');
    setOpenDropdown(null);
    setSearch('');
    setSearchFilter('');
    setPage(1);
    setEditing(null);
    setPassword('');
    setSuccess(null);
    setError(null);
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await action();
      setEditing(null);
      setPassword('');
      await loadAccounts();
      setSuccess(message);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const roleOptions: DropdownOption[] = [
    { label: 'All roles', value: '' },
    { label: 'Students', value: 'STUDENT' },
    { label: 'Faculty', value: 'TEACHER' },
  ];
  const classOptions: DropdownOption[] = [
    { label: 'All classes', value: '' },
    ...options.classes.map((cls) => ({ label: cls.title, value: cls.id })),
  ];
  const sectionNames = classFilter
    ? options.sections.filter((sec) => sec.classId === classFilter).map((sec) => sec.name)
    : options.sections.map((sec) => sec.name).filter((name, index, arr) => arr.indexOf(name) === index);
  const sectionOptions: DropdownOption[] = [
    { label: 'All sections', value: '' },
    ...sectionNames.map((name) => ({ label: `Section ${name}`, value: name })),
  ];

  return (
    <ScrollView
      className="flex-1 bg-white"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refresh()} tintColor={Colors.primary} />}
      contentContainerStyle={{ paddingTop: 14, paddingBottom: Math.max(insets.bottom, 20) + 16, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {error ? (
        <View className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2">
          <MaterialIcons name="error-outline" size={18} color="#DC2626" />
          <Text className="font-manrope-medium text-xs text-red-700 flex-1">{error}</Text>
        </View>
      ) : null}
      {success ? (
        <View className="mb-3 p-3 rounded-xl bg-successBg border border-green-200 flex-row items-center gap-2">
          <MaterialIcons name="check-circle-outline" size={18} color={Colors.success} />
          <Text className="font-manrope-medium text-xs text-green-800 flex-1">{success}</Text>
        </View>
      ) : null}

      <Text className="font-manrope-extrabold text-sm text-textPrimary mb-1">Find an organisation</Text>
      <Text className="font-manrope-medium text-[11px] text-textSecondary mb-3">
        Search by school name, org code or domain, then select one to inspect its accounts.
      </Text>
      <View className="flex-row items-center border border-border rounded-xl px-3 h-11 bg-surfaceSoft mb-3">
        <MaterialIcons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          value={orgQuery}
          onChangeText={setOrgQuery}
          placeholder="Search organisation"
          placeholderTextColor={Colors.textMuted}
          className="flex-1 ml-2 font-manrope-medium text-sm text-textPrimary"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {orgQuery ? (
          <TouchableOpacity accessibilityRole="button" onPress={() => setOrgQuery('')}>
            <MaterialIcons name="close" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {!selectedOrg ? (
        <View style={{ gap: 8 }}>
          {visibleOrgs.map((org) => (
            <TouchableOpacity
              key={org.id}
              accessibilityRole="button"
              onPress={() => selectOrg(org.id)}
              className="rounded-xl border border-border bg-white px-4 py-3"
              activeOpacity={0.85}
            >
              <View className="flex-row items-center justify-between">
                <Text className="font-manrope-bold text-sm text-textPrimary flex-1 pr-2" numberOfLines={1}>
                  {org.schoolName}
                </Text>
                <MaterialIcons name="chevron-right" size={18} color={Colors.primary} />
              </View>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                {org.orgCode} - {org.orgDomain || 'legacy domain'}
              </Text>
            </TouchableOpacity>
          ))}
          {filteredOrgs.length === 0 ? (
            <View className="rounded-xl border border-dashed border-borderSecondary bg-surfaceSoft p-5 items-center">
              <Text className="font-manrope-medium text-xs text-textSecondary">
                {organisations.length === 0 ? 'No organisations on the platform yet.' : 'No organisations match your search.'}
              </Text>
            </View>
          ) : null}
          {filteredOrgs.length > 6 ? (
            <TouchableOpacity accessibilityRole="button" onPress={() => setShowAllOrgs(!showAllOrgs)} className="py-2 items-center">
              <Text className="font-manrope-bold text-xs text-primary">
                {showAllOrgs ? 'Show fewer' : `Show all ${filteredOrgs.length} organisations`}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <View>
          <View className="rounded-2xl border border-primary/30 bg-palePeach/50 px-4 py-3 mb-4 flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="font-manrope-extrabold text-sm text-textPrimary" numberOfLines={1}>
                {selectedOrg.schoolName}
              </Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                {selectedOrg.orgCode} - {selectedOrg.orgDomain || 'legacy domain'}
              </Text>
            </View>
            <SmallButton label="Change" onPress={() => { setSelectedOrgId(''); setOpenDropdown(null); setEditing(null); }} />
          </View>

          <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-4">
            <Text className="font-manrope-bold text-xs text-textPrimary mb-3">Account stats</Text>
            <View className="flex-row" style={{ gap: 8 }}>
              {[
                { label: 'Total accounts', value: stats.total },
                { label: 'Students', value: stats.students },
                { label: 'Faculty', value: stats.teachers },
              ].map((stat) => (
                <View key={stat.label} className="flex-1 rounded-xl bg-white border border-border px-2 py-3 items-center">
                  <Text className="font-manrope-extrabold text-lg text-primary">{stat.value}</Text>
                  <Text className="font-manrope-medium text-[10px] text-textSecondary mt-0.5 text-center">
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>
            <Text className="font-manrope-medium text-[10px] text-textMuted mt-2">
              Stats reflect current filters.
            </Text>
          </View>

          <Text className="font-manrope-extrabold text-sm text-textPrimary mb-2">Filters</Text>
          <View className="flex-row mb-4" style={{ gap: 8, zIndex: 50, elevation: 50 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Dropdown
                label="Role"
                options={roleOptions}
                value={role}
                compact
                open={openDropdown === 'role'}
                onToggle={() => setOpenDropdown(openDropdown === 'role' ? null : 'role')}
                onSelect={(value) => { setRole(value); setOpenDropdown(null); setPage(1); }}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Dropdown
                label="Class"
                options={classOptions}
                value={classFilter}
                compact
                open={openDropdown === 'class'}
                onToggle={() => setOpenDropdown(openDropdown === 'class' ? null : 'class')}
                onSelect={(value) => { setClassFilter(value); setSectionFilter(''); setOpenDropdown(null); setPage(1); }}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Dropdown
                label="Section"
                options={sectionOptions}
                value={sectionFilter}
                compact
                open={openDropdown === 'section'}
                onToggle={() => setOpenDropdown(openDropdown === 'section' ? null : 'section')}
                onSelect={(value) => { setSectionFilter(value); setOpenDropdown(null); setPage(1); }}
              />
            </View>
          </View>

          <FormField label="Search account (name or email)" value={search} onChangeText={setSearch} icon="search" />
          <View className="flex-row mb-4" style={{ gap: 8 }}>
            <SmallButton
              label="Search"
              tone="primary"
              disabled={busy}
              onPress={() => { setPage(1); setSearchFilter(search.trim()); }}
            />
            <SmallButton
              label="Clear"
              disabled={busy}
              onPress={() => { setSearch(''); setSearchFilter(''); setPage(1); }}
            />
          </View>

          {loading ? <ActivityIndicator color={Colors.primary} className="mb-3" /> : null}
          <Text className="font-manrope-semibold text-xs text-textSecondary mb-3">
            {total} account{total === 1 ? '' : 's'} found
          </Text>
          {!loading && accounts.length === 0 ? (
            <View className="rounded-xl border border-dashed border-borderSecondary bg-surfaceSoft p-5 items-center mb-3">
              <Text className="font-manrope-medium text-xs text-textSecondary">No accounts match these filters.</Text>
            </View>
          ) : null}
          {accounts.map((account) => (
            <View key={account.id} className="rounded-xl border border-border bg-white p-3.5 mb-3">
              <View className="flex-row items-center justify-between">
                <Text className="font-manrope-bold text-sm text-textPrimary flex-1 pr-2" numberOfLines={1}>
                  {account.name}
                </Text>
                <View className={`px-2 py-0.5 rounded-full ${account.isActive ? 'bg-green-50' : 'bg-red-50'}`}>
                  <Text className={`font-manrope-semibold text-[10px] ${account.isActive ? 'text-green-700' : 'text-red-700'}`}>
                    {account.isActive ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">{account.email}</Text>
              <Text className="font-manrope-medium text-[11px] text-textMuted mt-0.5">
                {account.role} - {account.className || 'Faculty'}{account.section ? ` - Section ${account.section}` : ''}
              </Text>
              <View className="flex-row flex-wrap mt-2.5" style={{ gap: 8 }}>
                <SmallButton
                  label="Edit / reset password"
                  disabled={busy}
                  onPress={() => { setEditing({ ...account }); setPassword(''); }}
                />
                <SmallButton
                  label={account.isActive ? 'Deactivate' : 'Reactivate'}
                  tone="danger"
                  disabled={busy}
                  onPress={() => void run(
                    () => client.update(account.id, { isActive: !account.isActive }),
                    'Account status updated; existing sessions revoked.'
                  )}
                />
              </View>
              {editing?.id === account.id ? (
                <View className="mt-3 pt-3 border-t border-border">
                  <FormField label="Name" value={editing.name} onChangeText={(name) => setEditing({ ...editing, name })} icon="person" />
                  <FormField label="Email" value={editing.email} onChangeText={(email) => setEditing({ ...editing, email })} icon="email" />
                  {editing.role === 'STUDENT' ? (
                    <View>
                      <Dropdown
                        label="Class placement"
                        options={classOptions}
                        value={editing.classId || ''}
                        open={openDropdown === 'editClass'}
                        onToggle={() => setOpenDropdown(openDropdown === 'editClass' ? null : 'editClass')}
                        onSelect={(value) => { setEditing({ ...editing, classId: value || null }); setOpenDropdown(null); }}
                      />
                      <FormField
                        label="Section"
                        value={editing.section || ''}
                        onChangeText={(section) => setEditing({ ...editing, section })}
                        icon="groups"
                      />
                    </View>
                  ) : null}
                  <View className="flex-row flex-wrap mb-2" style={{ gap: 8 }}>
                    <SmallButton
                      label="Save account"
                      tone="primary"
                      disabled={busy}
                      onPress={() => void run(() => client.update(editing.id, {
                        name: editing.name,
                        email: editing.email,
                        ...(editing.role === 'STUDENT' ? { classId: editing.classId || undefined, section: editing.section || '' } : {}),
                      }), 'Account updated.')}
                    />
                    <SmallButton label="Cancel" onPress={() => { setEditing(null); setPassword(''); }} />
                  </View>
                  <FormField
                    label="New password (8-72 chars, upper/lowercase and number)"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    icon="lock"
                  />
                  <SmallButton
                    label="Reset password & revoke sessions"
                    tone="danger"
                    disabled={busy || !password}
                    onPress={() => void run(() => client.reset(editing.id, password), 'Password reset; previous sessions revoked.')}
                  />
                </View>
              ) : null}
            </View>
          ))}

          {total > PAGE_SIZE ? (
            <View className="flex-row items-center justify-between mt-1 mb-2">
              <SmallButton label="Previous" disabled={page <= 1 || loading || busy} onPress={() => setPage(page - 1)} />
              <Text className="font-manrope-semibold text-xs text-textSecondary">
                Page {page} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}
              </Text>
              <SmallButton
                label="Next"
                disabled={page * PAGE_SIZE >= total || loading || busy}
                onPress={() => setPage(page + 1)}
              />
            </View>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
};

export default SuperAdminAccountsScreen;
