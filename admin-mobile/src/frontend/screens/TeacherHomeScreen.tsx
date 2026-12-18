import React from 'react';
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import type { RootStackParamList } from '../navigation/types';
import { OfflineBanner } from '../components/OfflineBanner';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;
type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

const TEACHING_TOOLS: {
  icon: IconName;
  title: string;
  description: string;
  route?: 'Attendance' | 'Announcements' | 'Doubts' | 'Activities' | 'Materials';
}[] = [
  { icon: 'event-available', title: 'Attendance', description: 'Mark morning & afternoon attendance', route: 'Attendance' },
  { icon: 'campaign', title: 'Announcements', description: 'Share notices with your classes', route: 'Announcements' },
  { icon: 'forum', title: 'Student Doubts', description: 'Respond to student questions', route: 'Doubts' },
  { icon: 'assignment', title: 'Class Activities', description: 'Create quizzes, tests & activities', route: 'Activities' },
  { icon: 'menu-book', title: 'Study Materials', description: 'Upload and update class PDFs', route: 'Materials' },
  { icon: 'groups', title: 'My Classes', description: 'View your assigned classes' },
  { icon: 'bar-chart', title: 'Student Progress', description: 'Review learning progress' },
];

const MetricCard: React.FC<{ icon: IconName; label: string }> = ({ icon, label }) => (
  <View
    className="flex-1 rounded-2xl border border-border bg-surfaceSoft px-3 py-4"
    style={{ minWidth: '46%' }}
  >
    <View className="w-9 h-9 rounded-xl bg-palePeach items-center justify-center mb-3">
      <MaterialIcons name={icon} size={19} color={Colors.primary} />
    </View>
    <Text className="font-manrope-extrabold text-2xl text-textPrimary">—</Text>
    <Text className="font-manrope-medium text-xs text-textSecondary mt-1">{label}</Text>
    <Text className="font-manrope-medium text-[10px] text-textMuted mt-1">Not connected yet</Text>
  </View>
);

export const TeacherHomeScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAdminAuth();

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'Teacher';
  const initials = (user?.name || 'T')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'T';
  const school = user?.school;

  return (
    <View className="flex-1 bg-white">
      <OfflineBanner />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 18),
          paddingBottom: Math.max(insets.bottom, 28),
          paddingHorizontal: 20,
        }}
      >
        <View className="flex-row items-center justify-between mb-6">
          <View className="flex-1 pr-3">
            <Text className="font-manrope-bold text-[10px] text-primary tracking-widest uppercase">
              VIDYA LEARNING · TEACHER PORTAL
            </Text>
            <Text className="font-manrope-extrabold text-2xl text-textPrimary mt-2">
              Hello, {firstName}!
            </Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-1">
              Your teaching workspace
            </Text>
          </View>
          <View className="w-12 h-12 rounded-2xl bg-primary items-center justify-center">
            <Text className="font-manrope-extrabold text-sm text-white">{initials}</Text>
          </View>
        </View>

        <View className="rounded-2xl bg-primaryDark p-5 mb-6">
          <View className="flex-row items-center mb-2">
            <MaterialIcons name="school" size={17} color={Colors.primaryLight} />
            <Text className="font-manrope-bold text-[10px] text-primaryLight tracking-widest uppercase ml-2">
              YOUR SCHOOL
            </Text>
          </View>
          <Text className="font-manrope-extrabold text-xl text-white">
            {school?.name || 'School not linked yet'}
          </Text>
          <Text className="font-manrope-medium text-xs text-primaryLight mt-2">
            {user?.designation || 'Teacher'}
            {school?.district ? ` · ${school.district}` : ''}
            {school?.mandal ? ` · ${school.mandal}` : ''}
          </Text>
          {school?.udiseCode ? (
            <View className="self-start rounded-lg bg-white/10 px-2.5 py-1 mt-3">
              <Text className="font-manrope-medium text-[10px] text-primaryLight">
                UDISE · {school.udiseCode}
              </Text>
            </View>
          ) : null}
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => navigation.navigate('Attendance')}
          activeOpacity={0.85}
          className="rounded-2xl border border-primary/30 bg-palePeach p-4 mb-6 flex-row items-center justify-between"
        >
          <View className="flex-row items-center flex-1 pr-3" style={{ gap: 12 }}>
            <View className="w-11 h-11 rounded-xl bg-white items-center justify-center">
              <MaterialIcons name="fact-check" size={22} color={Colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="font-manrope-bold text-sm text-textPrimary">Mark Class Attendance</Text>
              <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">
                Morning 1st period & afternoon 1st period
              </Text>
            </View>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={Colors.primary} />
        </TouchableOpacity>

        <View className="flex-row items-center justify-between mb-3">
          <Text className="font-manrope-bold text-base text-textPrimary">Your Overview</Text>
          <Text className="font-manrope-medium text-[10px] text-textMuted">Live data coming later</Text>
        </View>
        <View className="flex-row flex-wrap mb-6" style={{ gap: 10 }}>
          <MetricCard icon="groups" label="My Students" />
          <MetricCard icon="menu-book" label="My Classes" />
          <MetricCard icon="assignment" label="Assignments" />
          <MetricCard icon="event-available" label="Attendance" />
        </View>

        <View className="mb-3">
          <Text className="font-manrope-bold text-base text-textPrimary">Teaching Tools</Text>
          <Text className="font-manrope-medium text-xs text-textSecondary mt-1">
            Your everyday classroom tools in one place.
          </Text>
        </View>
        <View className="flex-row flex-wrap mb-6" style={{ gap: 10 }}>
          {TEACHING_TOOLS.map((tool) => (
            <TouchableOpacity
              key={tool.title}
              accessibilityRole="button"
              disabled={!tool.route}
              onPress={() => tool.route && navigation.navigate(tool.route)}
              activeOpacity={0.85}
              className="rounded-2xl border border-border bg-white p-4"
              style={{ width: '48%', flexGrow: 1, minHeight: 126 }}
            >
              <View className="w-10 h-10 rounded-xl bg-palePeach items-center justify-center mb-3">
                <MaterialIcons name={tool.icon} size={21} color={Colors.primary} />
              </View>
              <Text className="font-manrope-bold text-sm text-textPrimary">{tool.title}</Text>
              <Text className="font-manrope-medium text-[10px] text-textSecondary mt-1 leading-4">
                {tool.description}
              </Text>
              <View
                className={`self-start rounded-md px-2 py-1 mt-2 ${
                  tool.route ? 'bg-successBg' : 'bg-surfaceSoft'
                }`}
              >
                <Text
                  className={`font-manrope-bold text-[9px] ${
                    tool.route ? 'text-success' : 'text-textMuted'
                  }`}
                >
                  {tool.route ? 'OPEN' : 'COMING SOON'}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-5">
          <View className="flex-row items-center">
            <MaterialIcons name="lightbulb-outline" size={19} color={Colors.primary} />
            <Text className="font-manrope-bold text-sm text-textPrimary ml-2">Your teaching space</Text>
          </View>
          <Text className="font-manrope-medium text-xs text-textSecondary leading-5 mt-2">
            Publish activities and tests, answer doubts and upload study material — everything
            your class needs is now one tap away.
          </Text>
        </View>

        <View className="rounded-2xl border border-border bg-white p-4">
          <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest mb-2">
            ACCOUNT
          </Text>
          <Text className="font-manrope-bold text-sm text-textPrimary">{user?.name || 'Teacher'}</Text>
          <Text className="font-manrope-medium text-xs text-textSecondary mt-1">{user?.email}</Text>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mt-1">
            {user?.designation || 'Teacher'} · Teacher account
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => navigation.navigate('EditProfile')}
            activeOpacity={0.85}
            className="mt-4 h-11 rounded-xl bg-primary items-center justify-center"
          >
            <Text className="font-manrope-bold text-xs text-white">Edit Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void logout()}
            activeOpacity={0.85}
            className="mt-3 h-11 rounded-xl border border-borderSecondary bg-white items-center justify-center flex-row"
          >
            <MaterialIcons name="logout" size={16} color={Colors.textSecondary} />
            <Text className="font-manrope-bold text-xs text-textSecondary ml-2">Sign Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

export default TeacherHomeScreen;
