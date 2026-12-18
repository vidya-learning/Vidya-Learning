import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../../constants/colors';

interface BackButtonProps {
  onPress: () => void;
  accessibilityLabel?: string;
  size?: 'md' | 'sm';
  tone?: 'tinted' | 'plain';
}

/**
 * Clear, touch-friendly arrow back control used by headers and secondary screens.
 * Renders a bold arrow inside a circular tinted button so it never reads as a
 * thin line or divider.
 */
export const BackButton: React.FC<BackButtonProps> = ({
  onPress,
  accessibilityLabel = 'Go back',
  size = 'md',
  tone = 'tinted',
}) => {
  const dimension = size === 'sm' ? 36 : 40;
  const iconSize = size === 'sm' ? 20 : 22;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={({ pressed }) => [
        styles.pressable,
        { width: dimension, height: dimension, opacity: pressed ? 0.85 : 1 },
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.button,
          { width: dimension, height: dimension, borderRadius: dimension / 2 },
          tone === 'tinted' ? styles.tinted : styles.plain,
        ]}
      >
        <MaterialIcons name="arrow-back" size={iconSize} color={Colors.primary} />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  pressable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.94 }],
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tinted: {
    backgroundColor: Colors.palePeach,
    borderWidth: 1,
    borderColor: '#f2ded3',
    shadowColor: Colors.shadowCard,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  plain: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});
