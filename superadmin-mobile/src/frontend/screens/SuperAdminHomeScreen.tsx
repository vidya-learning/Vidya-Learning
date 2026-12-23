import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import { getSuperAdminErrorMessage, superAdminOrgsApi } from '../../backend/api/superAdminClient';
import type { OrgStatsResponse } from '../../backend/types/organisation';
import type { RootStackParamList } from '../navigation/types';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];
type Props = NativeStackScreenProps<RootStackParamList, 'SuperAdminHome'>;

const PLATFORM_ACTIONS: { icon: IconName; label: string; caption: string; route?: keyof RootStackParamList; mode?: 'accounts' | 'settings' | 'events' }[] = [
  { icon: 'add-business', label: 'Create Organisation', caption: 'Provision a school + principal', route: 'SuperAdminCreateOrganisation' },
  { icon: 'business', label: 'Organisations', caption: 'Search, modify, deactivate schools', route: 'SuperAdminOrganisations' },
  { icon: 'settings', label: 'App Settings', caption: 'Platform configuration', route: 'PlatformManagement', mode: 'settings' },
  { icon: 'security', label: 'Security Events', caption: 'Authentication & API outcomes', route: 'PlatformManagement', mode: 'events' },
  { icon: 'manage-accounts', label: 'Accounts', caption: 'Filter by organisation & manage', route: 'PlatformManagement', mode: 'accounts' },
  { icon: 'campaign', label: 'Platform Notices', caption: 'Broadcast to organisations' },
];

export const SuperAdminHomeScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useSuperAdminAuth();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [orgCount, setOrgCount] = useState(0);
  const [stats, setStats] = useState<OrgStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [orgRes, statsRes] = await Promise.all([superAdminOrgsApi.list(), superAdminOrgsApi.stats()]);
      setOrgCount(orgRes.organisations.length);
      setStats(statsRes);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not load platform data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const initials = (user?.name || 'S').split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={Colors.primary} />}
        contentContainerStyle={{ paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 28), paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between mb-5">
          <View className="flex-1 pr-3">
            <Text className="font-manrope-extrabold text-[10px] text-primary tracking-widest uppercase">Super Admin Console</Text>
            <Text className="font-manrope-extrabold text-2xl text-textPrimary mt-1">{user?.name ? `Hello, ${user.name.split(' ')[0]}` : 'Welcome'}</Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">{user?.designation || 'Platform Super Administrator'}</Text>
          </View>
          <View className="w-12 h-12 rounded-2xl bg-primaryDark items-center justify-center shadow-sm">
            <Text className="font-manrope-extrabold text-sm text-white">{initials || 'S'}</Text>
          </View>
        </View>

        <View className="rounded-2xl bg-primaryDark p-5 mb-5 shadow-sm">
          <View className="flex-row items-center gap-2 mb-1">
            <MaterialIcons name="admin-panel-settings" size={18} color={Colors.primaryLight} />
            <Text className="font-manrope-semibold text-[10px] text-primaryLight tracking-widest uppercase">Platform Control</Text>
          </View>
          <Text className="font-manrope-extrabold text-xl text-white">Every organisation, one console</Text>
          <Text className="font-manrope-medium text-[11px] text-primaryLight/90 mt-2 leading-4">
            Create schools, hand their credentials to principals, and keep the platform healthy. School activity stays with each organisation.
          </Text>
        </View>

        <View className="flex-row mb-5" style={{ gap: 10 }}>
          {[
            { label: 'Organisations', value: String(stats?.organisations ?? orgCount ?? 0) },
            { label: 'Platform users', value: String(stats?.users ?? 0) },
            { label: 'Security alerts', value: String(stats?.failedEvents ?? 0) },
          ].map((stat) => (
            <View key={stat.label} className="flex-1 rounded-2xl border border-border bg-surfaceSoft px-3 py-4 items-center">
              <Text className="font-manrope-extrabold text-xl text-primary">{stat.value}</Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5 text-center">{stat.label}</Text>
            </View>
          ))}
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

        <Text className="font-manrope-bold text-base text-textPrimary mb-3">Platform Management</Text>
        <View className="flex-row flex-wrap mb-6" style={{ gap: 10 }}>
          {PLATFORM_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.label}
              accessibilityRole="button"
              onPress={() => {
                setNotice(null);
                if (action.route === 'PlatformManagement') navigation.navigate('PlatformManagement', { mode: action.mode });
                else if (action.route) navigation.navigate(action.route as never);
                else setNotice(`${action.label} arrives in the next milestone.`);
              }}
              activeOpacity={0.85}
              className="rounded-2xl border border-border bg-white px-4 py-4"
              style={{ width: '48%', flexGrow: 1 }}
            >
              <View className="w-10 h-10 rounded-xl bg-palePeach items-center justify-center mb-2.5">
                <MaterialIcons name={action.icon} size={20} color={Colors.primary} />
              </View>
              <Text className="font-manrope-bold text-sm text-textPrimary">{action.label}</Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5 leading-4">{action.caption}</Text>
            </TouchableOpacity>
          ))}
        </View>

                <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-4 mb-4">
          <View className="flex-row items-center gap-2 mb-1.5">
            <MaterialIcons name="swap-horiz" size={16} color={Colors.primary} />
            <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest">How handover works</Text>
          </View>
          <Text className="font-manrope-medium text-[11px] text-textSecondary leading-4">
            Each new organisation gets a principal login on its own organisation domain. The principal owns school accounts, classes, results and announcements. The Super Admin stays out of those activities.
          </Text>
        </View>

        <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-4">
          <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest mb-2">Signed in as</Text>
          <Text className="font-manrope-bold text-sm text-textPrimary">{user?.email}</Text>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">Super Administrator • Platform owner</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void logout()}
            activeOpacity={0.8}
            className="mt-3 h-10 rounded-xl border border-borderSecondary bg-white items-center justify-center flex-row"
          >
            <MaterialIcons name="logout" size={16} color={Colors.textSecondary} />
            <Text className="font-manrope-bold text-xs text-textSecondary ml-1.5">Sign Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

export default SuperAdminHomeScreen;
