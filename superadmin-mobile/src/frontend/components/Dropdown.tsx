import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';

export type DropdownOption = { label: string; value: string };

export type DropdownKey = 'role' | 'class' | 'section' | 'editClass';

type Props = {
  label: string;
  options: DropdownOption[];
  value: string;
  open: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
  compact?: boolean;
};

export const Dropdown: React.FC<Props> = ({ label, options, value, open, onToggle, onSelect, compact = false }) => {
  const selected = options.find((option) => option.value === value) ?? options[0];

  return (
    <View
      className={compact ? '' : 'mb-3'}
      style={{ zIndex: open ? 50 : 1, elevation: open ? 50 : 0, position: 'relative' }}
    >
      <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest mb-1.5" numberOfLines={1}>
        {label}
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        activeOpacity={0.85}
        className={`h-11 rounded-xl border bg-white flex-row items-center px-3 ${open ? 'border-primary' : 'border-border'}`}
      >
        <Text className="font-manrope-semibold text-xs text-textPrimary flex-1" numberOfLines={1}>
          {selected?.label ?? 'Select'}
        </Text>
        <MaterialIcons
          name={open ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
          size={20}
          color={Colors.textSecondary}
        />
      </TouchableOpacity>
      {open ? (
        <View
          className="rounded-xl border border-border bg-white overflow-hidden"
          style={{
            position: 'absolute',
            top: 58,
            left: 0,
            right: 0,
            maxHeight: 220,
            zIndex: 60,
            elevation: 60,
            shadowColor: '#000',
            shadowOpacity: 0.08,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 4 },
          }}
        >
          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator={false}>
            {options.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <TouchableOpacity
                  key={option.value || `option-${index}`}
                  accessibilityRole="button"
                  onPress={() => onSelect(option.value)}
                  className={`px-3 py-2.5 flex-row items-center justify-between ${index > 0 ? 'border-t border-border' : ''} ${isSelected ? 'bg-palePeach' : 'bg-white'}`}
                >
                  <Text
                    className={`font-manrope-semibold text-xs ${isSelected ? 'text-primary' : 'text-textPrimary'}`}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                  {isSelected ? <MaterialIcons name="check" size={16} color={Colors.primary} /> : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
};

export default Dropdown;
