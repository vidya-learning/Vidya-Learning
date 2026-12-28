import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import Colors from '../constants/colors';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import { managementClient, type PlatformOverview } from '../../backend/api/managementClient';
import { getSuperAdminErrorMessage } from '../../backend/api/superAdminClient';
import { TrendChart } from '../components/TrendChart';
import type { SuperAdminTabParamList, SuperAdminTabScreenProps } from '../navigation/types';

const formatTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

export const SuperAdminHomeScreen: React.FC<SuperAdminTabScreenProps> = () => {
  const insets = useSafeAreaInsets();
  const tabNavigation = useNavigation<BottomTabNavigationProp<SuperAdminTabParamList>>();
  const { user } = useSuperAdminAuth();
  const [overview, setOverview] = useState<PlatformOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOverview(await managementClient(true).overview());
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not load platform overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const stats = overview?.stats;
  const cards = [
    { label: 'Organisations', value: stats?.organisations ?? 0, icon: 'business' as const },
    { label: 'Active users', value: stats?.users ?? 0, icon: 'people' as const },
    { label: 'Students', value: stats?.students ?? 0, icon: 'school' as const },
    { label: 'Faculty', value: stats?.teachers ?? 0, icon: 'person' as const },
  ];

  return (
    <ScrollView
      className="flex-1 bg-white"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={Colors.primary} />}
      contentContainerStyle={{ paddingTop: 14, paddingBottom: Math.max(insets.bottom, 20) + 16, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="rounded-2xl bg-primaryDark p-4 mb-4">
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <MaterialIcons name="admin-panel-settings" size={17} color={Colors.primaryLight} />
          <Text className="font-manrope-semibold text-[10px] text-primaryLight uppercase tracking-widest">
            Platform Control
          </Text>
        </View>
        <Text className="font-manrope-extrabold text-lg text-white mt-1">
          {user?.name ? `Hello, ${user.name.split(' ')[0]}` : 'Welcome'}
        </Text>
        <Text className="font-manrope-medium text-[11px] text-primaryLight/90 mt-1 leading-4">
          Every organisation, one console. Track account growth and platform activity at a glance.
        </Text>
      </View>

      {error ? (
        <View className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2.5">
          <MaterialIcons name="error-outline" size={19} color="#DC2626" />
          <Text className="font-manrope-medium text-xs text-red-700 flex-1">{error}</Text>
        </View>
      ) : null}

      {loading && !overview ? <ActivityIndicator color={Colors.primary} className="mb-4" /> : null}

      <View className="flex-row flex-wrap mb-4" style={{ gap: 10 }}>
        {cards.map((card) => (
          <View
            key={card.label}
            className="rounded-2xl border border-border bg-surfaceSoft p-3.5 items-center"
            style={{ width: '48%', flexGrow: 1 }}
          >
            <MaterialIcons name={card.icon} size={19} color={Colors.primary} />
            <Text className="font-manrope-extrabold text-xl text-primary mt-1.5">{card.value}</Text>
            <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">{card.label}</Text>
          </View>
        ))}
      </View>

      <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-3 mb-4 flex-row items-center justify-between">
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <MaterialIcons name="security" size={18} color={Colors.error} />
          <Text className="font-manrope-semibold text-xs text-textPrimary">Security alerts</Text>
        </View>
        <Text className="font-manrope-extrabold text-sm text-error">{stats?.failedEvents ?? 0}</Text>
      </View>

      <Text className="font-manrope-extrabold text-sm text-textPrimary mb-2">Accounts created</Text>
      <TrendChart
        title="Last 7 days"
        subtitle="Daily student and faculty account creations"
        points={overview?.weekly ?? []}
      />
      <TrendChart
        title="Last 6 months"
        subtitle="Monthly account creation trend"
        points={overview?.monthly ?? []}
      />

      <View className="flex-row items-center justify-between mb-3">
        <Text className="font-manrope-extrabold text-sm text-textPrimary">History</Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => tabNavigation.navigate('AppSettings')}
          className="flex-row items-center"
        >
          <Text className="font-manrope-bold text-[11px] text-primary">View all logs</Text>
          <MaterialIcons name="chevron-right" size={16} color={Colors.primary} />
        </TouchableOpacity>
      </View>
      <View className="rounded-2xl border border-border bg-white p-4 mb-4">
        {!loading && (overview?.recentEvents.length ?? 0) === 0 ? (
          <Text className="font-manrope-medium text-xs text-textSecondary">No recent platform events.</Text>
        ) : null}
        {overview?.recentEvents.map((event, index) => (
          <View
            key={event.id}
            className={`flex-row items-start py-2.5 ${index > 0 ? 'border-t border-border' : ''}`}
            style={{ gap: 10 }}
          >
            <View
              className={`w-8 h-8 rounded-full items-center justify-center ${event.outcome === 'failure' ? 'bg-red-50' : 'bg-successBg'}`}
            >
              <MaterialIcons
                name={event.outcome === 'failure' ? 'error-outline' : 'check-circle-outline'}
                size={17}
                color={event.outcome === 'failure' ? Colors.error : Colors.success}
              />
            </View>
            <View className="flex-1">
              <Text className="font-manrope-bold text-xs text-textPrimary" numberOfLines={1}>
                {event.action}
              </Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5" numberOfLines={1}>
                {event.actorName || event.actor_role || 'Unauthenticated'} - {event.status_code}
              </Text>
              <Text className="font-manrope-medium text-[10px] text-textMuted mt-0.5">
                {formatTime(event.created_at)}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

export default SuperAdminHomeScreen;
