import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';

interface BackButtonProps {
  onPress: () => void;
  accessibilityLabel?: string;
  tone?: 'tinted' | 'plain';
}

/**
 * Circular arrow back control shared by staff screens. Keeps the back action
 * unmistakable (a full arrow inside a tappable button) instead of a text link.
 */
export const BackButton: React.FC<BackButtonProps> = ({
  onPress,
  accessibilityLabel = 'Go back',
  tone = 'tinted',
}) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    style={({ pressed }) => [
      styles.pressable,
      { opacity: pressed ? 0.82 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] },
    ]}
  >
    <View style={[styles.button, tone === 'tinted' ? styles.tinted : styles.plain]}>
      <MaterialIcons name="arrow-back" size={22} color={Colors.primary} />
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  pressable: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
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

export default BackButton;
