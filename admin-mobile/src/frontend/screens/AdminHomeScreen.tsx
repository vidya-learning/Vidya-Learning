import React from 'react';
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '../constants/colors';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

const QUICK_ACTIONS: {
  icon: IconName;
  label: string;
  caption: string;
  role?: 'STUDENT' | 'TEACHER';
}[] = [
  { icon: 'person-add', label: 'Add Student', caption: 'Create student accounts', role: 'STUDENT' },
  { icon: 'groups', label: 'Add Teacher', caption: 'Onboard teaching staff', role: 'TEACHER' },
  { icon: 'assignment', label: 'Results', caption: 'Upload & publish marks' },
  { icon: 'campaign', label: 'Announcements', caption: 'Notify the school' },
];

export const AdminHomeScreen: React.FC<NativeStackScreenProps<RootStackParamList, 'Home'>> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAdminAuth();

  const school = user?.school;
  const initials = (user?.name || 'A')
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
        {/* Header */}
        <View className="flex-row items-center justify-between mb-5">
          <View className="flex-1 pr-3">
            <Text className="font-manrope-extrabold text-[10px] text-primary tracking-widest uppercase">
              {user?.role === 'TEACHER' ? 'Teacher Dashboard' : 'Admin Dashboard'}
            </Text>
            <Text className="font-manrope-extrabold text-2xl text-textPrimary mt-1">
              {user?.name ? `Hello, ${user.name.split(' ')[0]}` : 'Welcome'}
            </Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">
              {user?.designation || 'Admin'} · {school?.name || 'Your organisation'}
            </Text>
          </View>
          <View className="w-12 h-12 rounded-2xl bg-primary items-center justify-center shadow-sm">
            <Text className="font-manrope-extrabold text-sm text-white">{initials || 'A'}</Text>
          </View>
        </View>

        {/* Organisation card */}
        <View className="rounded-2xl bg-primaryDark p-5 mb-5 shadow-sm">
          <View className="flex-row items-center gap-2 mb-1">
            <MaterialIcons name="school" size={18} color={Colors.primaryLight} />
            <Text className="font-manrope-semibold text-[10px] text-primaryLight tracking-widest uppercase">
              Organisation
            </Text>
          </View>
          <Text className="font-manrope-extrabold text-xl text-white">
            {school?.name || 'No school linked yet'}
          </Text>
          <View className="flex-row flex-wrap mt-3" style={{ gap: 8 }}>
            {school?.udiseCode ? (
              <View className="bg-white/10 rounded-lg px-2.5 py-1">
                <Text className="font-manrope-medium text-[10px] text-primaryLight">
                  Code · {school.udiseCode}
                </Text>
              </View>
            ) : null}
            {school?.district ? (
              <View className="bg-white/10 rounded-lg px-2.5 py-1">
                <Text className="font-manrope-medium text-[10px] text-primaryLight">
                  {school.district}
                  {school.mandal ? ` · ${school.mandal}` : ''}
                </Text>
              </View>
            ) : null}
          </View>
          {school?.address ? (
            <Text className="font-manrope-medium text-[11px] text-primaryLight/90 mt-3 leading-4">
              {school.address}
            </Text>
          ) : null}
        </View>

        {/* Stats */}
        <View className="flex-row mb-5" style={{ gap: 10 }}>
          {[
            { label: 'Students', value: '—' },
            { label: 'Faculty', value: '—' },
            { label: 'Classes', value: '—' },
          ].map((stat) => (
            <View
              key={stat.label}
              className="flex-1 rounded-2xl border border-border bg-surfaceSoft px-3 py-4 items-center"
            >
              <Text className="font-manrope-extrabold text-xl text-primary">{stat.value}</Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                {stat.label}
              </Text>
            </View>
          ))}
        </View>

        {/* Quick actions */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="font-manrope-bold text-base text-textPrimary">Quick Actions</Text>
        </View>
        {user?.role === 'TEACHER' ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => navigation.navigate('Attendance')}
            activeOpacity={0.85}
            className="rounded-2xl border border-primary/30 bg-palePeach px-4 py-4 mb-3 flex-row items-center justify-between"
          >
            <View className="flex-row items-center flex-1 pr-3" style={{ gap: 12 }}>
              <View className="w-10 h-10 rounded-xl bg-white items-center justify-center">
                <MaterialIcons name="fact-check" size={20} color={Colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-manrope-bold text-sm text-textPrimary">Mark Attendance</Text>
                <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                  Upload morning & afternoon class attendance
                </Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={Colors.primary} />
          </TouchableOpacity>
        ) : null}
        <View className="flex-row flex-wrap mb-6" style={{ gap: 10 }}>
          {QUICK_ACTIONS.filter(action => !(user?.role === 'TEACHER' && action.role === 'TEACHER')).map((action) => (
            <TouchableOpacity
              key={action.label}
              accessibilityRole="button"
              disabled={!action.role || !school}
              onPress={() => action.role && navigation.navigate('AddAccount', { role: action.role })}
              className="rounded-2xl border border-border bg-white px-4 py-4"
              style={{ width: '48%', flexGrow: 1 }}
            >
              <View className="w-10 h-10 rounded-xl bg-palePeach items-center justify-center mb-2.5">
                <MaterialIcons name={action.icon} size={20} color={Colors.primary} />
              </View>
              <Text className="font-manrope-bold text-sm text-textPrimary">{action.label}</Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5 leading-4">
                {action.role ? action.caption : 'Coming soon'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Session */}
        <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-4">
          <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest mb-2">
            Signed in as
          </Text>
          <Text className="font-manrope-bold text-sm text-textPrimary">{user?.email}</Text>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
            {user?.role === 'TEACHER' ? 'Teacher' : user?.role === 'SUPER_ADMIN' ? 'Super Administrator' : 'Admin / Principal'}
          </Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('EditProfile')}
            className="mt-3 h-10 rounded-xl bg-primary items-center justify-center">
            <Text className="font-manrope-bold text-xs text-white">Edit Profile</Text>
          </TouchableOpacity>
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

export default AdminHomeScreen;
