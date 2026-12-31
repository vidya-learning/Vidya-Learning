import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '../constants/colors';
import type { SuperAdminTabName } from '../navigation/types';

type Props = {
  activeTab: SuperAdminTabName;
  onSelect: (tab: SuperAdminTabName) => void;
};

const TABS: { key: SuperAdminTabName; label: string; icon: keyof typeof MaterialIcons.glyphMap }[] = [
  { key: 'Home', label: 'Home', icon: 'home' },
  { key: 'Organisations', label: 'Organisations', icon: 'business' },
  { key: 'Accounts', label: 'Accounts', icon: 'manage-accounts' },
  { key: 'AppSettings', label: 'App settings', icon: 'settings' },
];

export const SuperAdminBottomNav: React.FC<Props> = ({ activeTab, onSelect }) => {
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 18 : 8);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Keep bottom navigation fixed to the app layout; hide it while typing so it
  // doesn't float above the keyboard.
  if (keyboardVisible) return null;

  return (
    <View
      className="bg-white/95 border-t border-border pt-2 flex-row items-center justify-around"
      style={{ paddingBottom: bottomInset, height: 62 + bottomInset }}
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const color = isActive ? Colors.primary : '#99877f';
        return (
          <TouchableOpacity
            key={tab.key}
            accessibilityRole="button"
            accessibilityLabel={`${tab.label} tab`}
            accessibilityState={{ selected: isActive }}
            className="flex-1 items-center justify-center py-0.5"
            activeOpacity={0.7}
            delayPressIn={Platform.OS === 'web' ? undefined : 0}
            onPress={() => {
              if (!isActive) onSelect(tab.key);
            }}
          >
            <View
              className={`w-11 h-7 rounded-full items-center justify-center ${isActive ? 'bg-palePeach' : ''}`}
            >
              <MaterialIcons name={tab.icon} size={20} color={color} />
            </View>
            <Text
              className={`font-manrope-bold text-[10px] mt-0.5 ${isActive ? 'text-primary' : 'text-[#99877f]'}`}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export default SuperAdminBottomNav;
