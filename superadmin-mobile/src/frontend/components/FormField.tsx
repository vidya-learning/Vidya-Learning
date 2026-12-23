import React from 'react';
import {
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputInstance,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';

interface FormFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  error?: string | null;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  returnKeyType?: 'next' | 'go' | 'done';
  onSubmitEditing?: () => void;
  inputRef?: React.MutableRefObject<TextInputInstance | null>;
  right?: React.ReactNode;
  optional?: boolean;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  error,
  secureTextEntry,
  keyboardType,
  autoCapitalize = 'sentences',
  returnKeyType,
  onSubmitEditing,
  inputRef,
  right,
  optional,
}) => (
  <View className="mb-4">
    <View className="flex-row items-center justify-between mb-1.5">
      <Text className="font-manrope-semibold text-xs text-textPrimary">
        {label}
        {optional ? <Text className="text-textMuted"> (optional)</Text> : null}
      </Text>
      {error ? (
        <Text className="font-manrope-bold text-[11px] text-red-600">{error}</Text>
      ) : null}
    </View>
    <View
      className={`flex-row items-center h-12 px-3.5 rounded-xl border bg-[#F9FAFB] ${
        error ? 'border-red-500 bg-red-50/20' : 'border-border'
      }`}
    >
      <MaterialIcons name={icon} size={20} color={error ? '#DC2626' : Colors.textSecondary} />
      <TextInput
        accessibilityLabel={label}
        ref={inputRef}
        className="flex-1 ml-2.5 font-manrope-medium text-sm text-textPrimary"
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        secureTextEntry={secureTextEntry}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        value={value}
        onChangeText={onChangeText}
      />
      {right}
    </View>
  </View>
);

export default FormField;
