import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { BackButton } from '../components/BackButton';
import { getSuperAdminErrorMessage, superAdminOrgsApi } from '../../backend/api/superAdminClient';
import type { Organisation } from '../../backend/types/organisation';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'SuperAdminOrganisations'>;

export const SuperAdminOrganisationsScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyOrgId, setBusyOrgId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await superAdminOrgsApi.list();
      setOrganisations(res.organisations);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not load organisations.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 3500); return () => clearTimeout(t); }, [notice]);

  const toggleActive = async (org: Organisation) => {
    if (busyOrgId) return;
    const nextActive = !org.isActive;
    setBusyOrgId(org.id);
    setNotice(null);
    setError(null);
    try {
      await superAdminOrgsApi.setActive(org.id, nextActive);
      setOrganisations((prev) => prev.map((o) => (o.id === org.id ? { ...o, isActive: nextActive } : o)));
      setNotice(nextActive
        ? `${org.schoolName} activated. Accounts can access the organisation again.`
        : `${org.schoolName} deactivated. All accounts under this organisation will be blocked from access.`);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not update organisation status.'));
    } finally {
      setBusyOrgId(null);
    }
  };

  const q = query.trim().toLowerCase();
  const filtered = organisations.filter((org) => {
    if (!q) return true;
    return [org.schoolName, org.orgCode, org.orgDomain, org.district, org.state, org.principalName, org.schoolCode]
      .filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
  });

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={Colors.primary} />}
        contentContainerStyle={{ paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 28), paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row items-center mb-5" style={{ gap: 12 }}>
          <BackButton onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('SuperAdminHome'))} accessibilityLabel="Back" />
          <View className="flex-1">
            <Text className="font-manrope-extrabold text-xl text-textPrimary">Organisations</Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">Search and manage schools on the platform.</Text>
          </View>
        </View>

        <View className="flex-row items-center border border-border rounded-xl px-3 h-11 bg-surfaceSoft mb-4">
          <MaterialIcons name="search" size={18} color={Colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by school name, code, domain, district..."
            placeholderTextColor={Colors.textMuted}
            className="flex-1 ml-2 font-manrope-medium text-sm text-textPrimary"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query ? (
            <TouchableOpacity accessibilityRole="button" onPress={() => setQuery('')}>
              <MaterialIcons name="close" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {error ? (
          <View className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2.5">
            <MaterialIcons name="error-outline" size={20} color="#DC2626" />
            <Text className="font-manrope-medium text-xs text-red-700 flex-1">{error}</Text>
          </View>
        ) : null}
        {notice ? (
          <View className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex-row items-center gap-2.5">
            <MaterialIcons name="info-outline" size={20} color="#B45309" />
            <Text className="font-manrope-medium text-xs text-amber-800 flex-1">{notice}</Text>
          </View>
        ) : null}

        <Text className="font-manrope-medium text-[11px] text-textMuted mb-3">{filtered.length} of {organisations.length} organisations</Text>

        {filtered.length === 0 ? (
          <View className="rounded-2xl border border-dashed border-borderSecondary bg-surfaceSoft px-4 py-8 items-center">
            <MaterialIcons name="domain-disabled" size={28} color={Colors.textMuted} />
            <Text className="font-manrope-semibold text-sm text-textPrimary mt-2">{organisations.length === 0 ? 'No organisations yet' : 'No matching organisations'}</Text>
            <Text className="font-manrope-medium text-[11px] text-textSecondary mt-1 text-center">
              {organisations.length === 0 ? 'Create a school from the home screen to get started.' : 'Try a different search term.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {filtered.map((org) => {
              const busy = busyOrgId === org.id;
              return (
                <View key={org.id} className="rounded-2xl border border-border bg-white px-4 py-3">
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="font-manrope-bold text-sm text-textPrimary" numberOfLines={1}>{org.schoolName}</Text>
                      <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5" numberOfLines={1}>
                        {org.principalName || 'Principal not set'} ? {org.board || 'Board not set'}
                      </Text>
                    </View>
                    <View className="items-end">
                      <View className="bg-palePeach px-2 py-0.5 rounded-full">
                        <Text className="font-manrope-bold text-[10px] text-primary">{org.orgCode}</Text>
                      </View>
                      <View className={`mt-1 px-2 py-0.5 rounded-full ${org.isActive ? 'bg-green-50' : 'bg-red-50'}`}>
                        <Text className={`font-manrope-semibold text-[10px] ${org.isActive ? 'text-green-700' : 'text-red-700'}`}>
                          {org.isActive ? 'Active' : 'Deactivated'}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Text className="font-manrope-medium text-[11px] text-textMuted mt-1">{org.district}{org.state ? `, ${org.state}` : ''} ? Code: {org.schoolCode}</Text>
                  <Text className="font-manrope-medium text-[11px] text-textMuted mt-0.5">Domain: {org.orgDomain || '? (legacy)'} ? Login: {org.orgDomain ? `principal@${org.orgDomain}` : '?'}</Text>

                  <View className="flex-row mt-3" style={{ gap: 8 }}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => navigation.navigate('SuperAdminEditOrganisation', { organisationId: org.id })}
                      className="flex-1 h-9 rounded-lg border border-primary/30 bg-palePeach/40 items-center justify-center flex-row"
                      activeOpacity={0.85}
                      disabled={busy}
                    >
                      <MaterialIcons name="edit" size={15} color={Colors.primary} />
                      <Text className="font-manrope-bold text-[11px] text-primary ml-1.5">Modify</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => void toggleActive(org)}
                      className={`flex-1 h-9 rounded-lg border items-center justify-center flex-row ${org.isActive ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}`}
                      activeOpacity={0.85}
                      disabled={busy}
                    >
                      <MaterialIcons name={org.isActive ? 'block' : 'check-circle'} size={15} color={org.isActive ? '#B91C1C' : '#15803D'} />
                      <Text className={`font-manrope-bold text-[11px] ml-1.5 ${org.isActive ? 'text-red-700' : 'text-green-700'}`}>
                        {busy ? 'Please wait?' : org.isActive ? 'Deactivate' : 'Activate'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

export default SuperAdminOrganisationsScreen;
