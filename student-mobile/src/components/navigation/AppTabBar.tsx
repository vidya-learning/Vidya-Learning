import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '../../constants/colors';
import { MAIN_TABS, getMainTabMeta } from '../../navigation/routes';

/**
 * Persistent bottom navigation rendered by the Tab.Navigator so it stays fixed
 * while screens push and animate above the content area.
 */
export const AppTabBar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <View
      className="flex-row items-stretch bg-white border-t border-border"
      style={[styles.bar, { paddingBottom: bottomInset }]}
      accessibilityRole="tablist"
    >
      {state.routes.map((route, index) => {
        const meta = getMainTabMeta(route.name) ?? MAIN_TABS[index];
        if (!meta) return null;
        const isFocused = state.index === index;

        const handlePress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (event.defaultPrevented) return;
          if (!isFocused) {
            navigation.navigate(route.name, route.params);
          }
          // When already focused, the nested native stack listens for tabPress
          // and pops itself back to the root screen.
        };

        const handleLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        return (
          <Pressable
            key={route.key}
            onPress={handlePress}
            onLongPress={handleLongPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={meta.accessibilityLabel}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.72 : 1 }]}
          >
            <View
              style={[
                styles.iconPill,
                isFocused ? styles.iconPillActive : undefined,
              ]}
            >
              <MaterialIcons
                name={meta.icon as keyof typeof MaterialIcons.glyphMap}
                size={22}
                color={isFocused ? Colors.primary : Colors.textMuted}
              />
            </View>
            <Text
              className={`font-manrope-bold text-[10px] mt-1 tracking-wide ${
                isFocused ? 'text-primary' : 'text-textMuted'
              }`}
            >
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    paddingTop: 7,
    paddingHorizontal: 8,
    shadowColor: '#3a2d29',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 14,
    zIndex: 20,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  iconPill: {
    width: 46,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: Colors.palePeach,
  },
});
