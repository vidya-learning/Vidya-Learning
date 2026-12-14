import React, { useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import type { RootStackParamList } from '../navigation/types';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

const PLATFORM_ACTIONS: { icon: IconName; label: string; caption: string }[] = [
  { icon: 'business', label: 'Organisations', caption: 'Schools on the platform' },
  { icon: 'add-business', label: 'Create Organisation', caption: 'Provision a school + principal' },
  { icon: 'settings', label: 'App Settings', caption: 'Platform configuration' },
  { icon: 'security', label: 'Security Events', caption: 'Logins, locks & anomalies' },
  { icon: 'receipt-long', label: 'Audit Log', caption: 'Who did what, and when' },
  { icon: 'campaign', label: 'Platform Notices', caption: 'Broadcast to organisations' },
];

/**
 * Landing screen for the single platform operator. Organisation-level work
 * (faculty, students, results) belongs to each school's principal, never here.
 */
export const SuperAdminHomeScreen: React.FC<
  NativeStackScreenProps<RootStackParamList, 'SuperAdminHome'>
> = () => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useSuperAdminAuth();
  const [notice, setNotice] = useState<string | null>(null);

  const initials = (user?.name || 'S')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 20),
          paddingBottom: Math.max(insets.bottom, 28),
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between mb-5">
          <View className="flex-1 pr-3">
            <Text className="font-manrope-extrabold text-[10px] text-primary tracking-widest uppercase">
              Super Admin Console
            </Text>
            <Text className="font-manrope-extrabold text-2xl text-textPrimary mt-1">
              {user?.name ? `Hello, ${user.name.split(' ')[0]}` : 'Welcome'}
            </Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">
              {user?.designation || 'Platform Super Administrator'}
            </Text>
          </View>
          <View className="w-12 h-12 rounded-2xl bg-primaryDark items-center justify-center shadow-sm">
            <Text className="font-manrope-extrabold text-sm text-white">
              {initials || 'S'}
            </Text>
          </View>
        </View>

        {/* Platform control card */}
        <View className="rounded-2xl bg-primaryDark p-5 mb-5 shadow-sm">
          <View className="flex-row items-center gap-2 mb-1">
            <MaterialIcons name="admin-panel-settings" size={18} color={Colors.primaryLight} />
            <Text className="font-manrope-semibold text-[10px] text-primaryLight tracking-widest uppercase">
              Platform Control
            </Text>
          </View>
          <Text className="font-manrope-extrabold text-xl text-white">
            Every organisation, one console
          </Text>
          <Text className="font-manrope-medium text-[11px] text-primaryLight/90 mt-2 leading-4">
            Create schools, hand their credentials to principals, and keep the
            platform healthy. School activity stays with each organisation.
          </Text>
          <View className="flex-row flex-wrap mt-3" style={{ gap: 8 }}>
            {['Organisations', 'App settings', 'Security & audit'].map((item) => (
              <View key={item} className="bg-white/10 rounded-lg px-2.5 py-1">
                <Text className="font-manrope-medium text-[10px] text-primaryLight">
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Platform stats */}
        <View className="flex-row mb-5" style={{ gap: 10 }}>
          {[
            { label: 'Organisations', value: '—' },
            { label: 'Platform users', value: '—' },
            { label: 'Security alerts', value: '0' },
          ].map((stat) => (
            <View
              key={stat.label}
              className="flex-1 rounded-2xl border border-border bg-surfaceSoft px-3 py-4 items-center"
            >
              <Text className="font-manrope-extrabold text-xl text-primary">
                {stat.value}
              </Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5 text-center">
                {stat.label}
              </Text>
            </View>
          ))}
        </View>

        {notice ? (
          <View className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex-row items-center gap-2.5">
            <MaterialIcons name="info-outline" size={20} color="#B45309" />
            <Text className="font-manrope-medium text-xs text-amber-800 flex-1">
              {notice}
            </Text>
          </View>
        ) : null}

        <View className="flex-row items-center justify-between mb-3">
          <Text className="font-manrope-bold text-base text-textPrimary">
            Platform Management
          </Text>
        </View>

        <View className="flex-row flex-wrap mb-6" style={{ gap: 10 }}>
          {PLATFORM_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.label}
              accessibilityRole="button"
              onPress={() =>
                setNotice(`${action.label} arrives in the next milestone.`)
              }
              activeOpacity={0.85}
              className="rounded-2xl border border-border bg-white px-4 py-4"
              style={{ width: '48%', flexGrow: 1 }}
            >
              <View className="w-10 h-10 rounded-xl bg-palePeach items-center justify-center mb-2.5">
                <MaterialIcons name={action.icon} size={20} color={Colors.primary} />
              </View>
              <Text className="font-manrope-bold text-sm text-textPrimary">
                {action.label}
              </Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5 leading-4">
                {action.caption}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Separation of duties */}
        <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-4 mb-4">
          <View className="flex-row items-center gap-2 mb-1.5">
            <MaterialIcons name="swap-horiz" size={16} color={Colors.primary} />
            <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest">
              How handover works
            </Text>
          </View>
          <Text className="font-manrope-medium text-[11px] text-textSecondary leading-4">
            Each new organisation gets a principal login. The principal owns the
            school accounts, classes, results and announcements. The Super Admin
            stays out of those activities.
          </Text>
        </View>

        {/* Session */}
        <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-4">
          <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest mb-2">
            Signed in as
          </Text>
          <Text className="font-manrope-bold text-sm text-textPrimary">
            {user?.email}
          </Text>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
            Super Administrator · Platform owner
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void logout()}
            activeOpacity={0.8}
            className="mt-3 h-10 rounded-xl border border-borderSecondary bg-white items-center justify-center flex-row"
          >
            <MaterialIcons name="logout" size={16} color={Colors.textSecondary} />
            <Text className="font-manrope-bold text-xs text-textSecondary ml-1.5">
              Sign Out
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

export default SuperAdminHomeScreen;
