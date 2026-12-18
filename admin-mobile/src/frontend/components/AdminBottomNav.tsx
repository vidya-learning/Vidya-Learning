import React from 'react';
import { Platform, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import type { RootStackParamList } from '../navigation/types';

type AdminNavTab = 'Home' | 'Workspace' | 'Profile';

interface AdminBottomNavProps {
  activeTab: AdminNavTab;
  isTeacher: boolean;
  navigation: NativeStackNavigationProp<RootStackParamList>;
}

/**
 * Staff navigation follows the student's warm, compact navigation language,
 * while the middle destination changes to match the signed-in role.
 */
export const AdminBottomNav: React.FC<AdminBottomNavProps> = ({
  activeTab,
  isTeacher,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 18 : 8);
  const workspaceRoute = isTeacher ? 'Activities' : 'Management';
  const tabs: {
    key: AdminNavTab;
    label: string;
    icon: keyof typeof MaterialIcons.glyphMap;
    route: keyof RootStackParamList;
  }[] = [
    { key: 'Home', label: 'Home', icon: 'home', route: 'Home' },
    {
      key: 'Workspace',
      label: isTeacher ? 'Teach' : 'Manage',
      icon: isTeacher ? 'school' : 'admin-panel-settings',
      route: workspaceRoute,
    },
    { key: 'Profile', label: 'Profile', icon: 'person', route: 'EditProfile' },
  ];

  return (
    <View
      className="bg-white/95 border-t border-border pt-2 flex-row items-center justify-around shadow-lg"
      style={{ paddingBottom: bottomInset, height: 62 + bottomInset }}
    >
      {tabs.map((tab) => {
        const selected = activeTab === tab.key;
        const color = selected ? Colors.primary : '#99877f';
        return (
          <TouchableOpacity
            key={tab.key}
            className="flex-1 items-center justify-center py-0.5"
            activeOpacity={0.7}
            delayPressIn={Platform.OS === 'web' ? undefined : 0}
            accessibilityRole="button"
            accessibilityLabel={`${tab.label} tab`}
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) navigation.navigate(tab.route as never);
            }}
          >
            <View
              className={`w-11 h-7 rounded-full items-center justify-center ${
                selected ? 'bg-palePeach' : ''
              }`}
            >
              <MaterialIcons name={tab.icon} size={21} color={color} />
            </View>
            <Text
              className={`font-manrope-bold text-[10px] mt-0.5 ${
                selected ? 'text-primary' : 'text-[#99877f]'
              }`}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export const TeacherCreateActivityButton: React.FC<{
  navigation: NativeStackNavigationProp<RootStackParamList>;
}> = ({ navigation }) => (
  <TouchableOpacity
    className="absolute right-5 bottom-[84px] rounded-2xl bg-primary px-4 py-3 flex-row items-center shadow-lg"
    onPress={() => navigation.navigate('Activities')}
    accessibilityRole="button"
    accessibilityLabel="Create activity"
    activeOpacity={0.85}
  >
    <MaterialIcons name="add" size={19} color={Colors.white} />
    <Text className="font-manrope-extrabold text-xs text-white ml-1">Create activity</Text>
  </TouchableOpacity>
);
