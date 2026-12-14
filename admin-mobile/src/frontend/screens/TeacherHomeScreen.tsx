import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '../constants/colors';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import type { RootStackParamList } from '../navigation/types';

export const TeacherHomeScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, logout } = useAdminAuth();

  const initials = (user?.name || 'T')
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
              Faculty Dashboard
            </Text>
            <Text className="font-manrope-extrabold text-2xl text-textPrimary mt-1">
              {user?.name ? `Hello, ${user.name.split(' ')[0]}` : 'Welcome'}
            </Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">
              Faculty · {user?.school?.name || 'AP SCERT School'}
            </Text>
          </View>
          <View className="w-12 h-12 rounded-2xl bg-primary items-center justify-center shadow-sm">
            <Text className="font-manrope-extrabold text-sm text-white">{initials || 'T'}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('Attendance')}
          activeOpacity={0.85}
          className="rounded-2xl bg-primaryDark p-5 mb-5 shadow-sm"
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <View className="flex-row items-center gap-2 mb-1">
                <MaterialIcons name="fact-check" size={18} color={Colors.primaryLight} />
                <Text className="font-manrope-semibold text-[10px] text-primaryLight tracking-widest uppercase">
                  Daily Roll Call
                </Text>
              </View>
              <Text className="font-manrope-extrabold text-xl text-white">
                Mark Class Attendance
              </Text>
              <Text className="font-manrope-medium text-xs text-primaryLight/90 mt-1">
                Morning 1st period & afternoon 1st period
              </Text>
            </View>
            <View className="w-11 h-11 rounded-xl bg-white/15 items-center justify-center">
              <MaterialIcons name="arrow-forward" size={20} color="#FFFFFF" />
            </View>
          </View>
        </TouchableOpacity>

        <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-5">
          <Text className="font-manrope-bold text-xs text-textPrimary mb-2">
            Attendance Rules
          </Text>
          <View style={{ gap: 6 }}>
            <Text className="font-manrope-medium text-xs text-textSecondary">
              • Both Morning & Afternoon present = Present (1 day)
            </Text>
            <Text className="font-manrope-medium text-xs text-textSecondary">
              • Either Morning or Afternoon present = Half Day (0.5 day)
            </Text>
            <Text className="font-manrope-medium text-xs text-textSecondary">
              • Neither present = Absent (0 day)
            </Text>
          </View>
        </View>

        <View className="rounded-2xl border border-border bg-surfaceSoft px-4 py-4">
          <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest mb-2">
            Signed in as
          </Text>
          <Text className="font-manrope-bold text-sm text-textPrimary">{user?.email}</Text>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
            Faculty / Teacher
          </Text>
          <TouchableOpacity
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

export default TeacherHomeScreen;
