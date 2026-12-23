import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../../constants/colors';
import { useAuth } from '../../hooks/useAuth';

interface SiblingSwitcherModalProps {
  visible: boolean;
  onClose: () => void;
}

const PHONE_FRAME_WIDTH = 430;

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
};

export const SiblingSwitcherModal: React.FC<SiblingSwitcherModalProps> = ({
  visible,
  onClose,
}) => {
  const { siblings, switchingSibling, switchSibling, linkSibling, unlinkSibling } = useAuth();
  const [showAddForm, setShowAddForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    setError(null);
    setShowAddForm(false);
    setEmail('');
    setPassword('');
    onClose();
  };

  const handleSwitch = async (studentId: string, isCurrent: boolean) => {
    if (isCurrent) {
      handleClose();
      return;
    }
    setError(null);
    setBusyId(studentId);
    try {
      await switchSibling(studentId);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not switch child');
    } finally {
      setBusyId(null);
    }
  };

  const handleLink = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Enter your child's student email and password.");
      return;
    }
    setError(null);
    setBusyId('add');
    try {
      await linkSibling(trimmedEmail, password);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link child account');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (studentId: string) => {
    setError(null);
    setBusyId(`remove-${studentId}`);
    try {
      await unlinkSibling(studentId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove child');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 justify-end items-center bg-black/50"
      >
        <View
          className="bg-white rounded-t-3xl p-5 border-t border-x border-border w-full"
          style={{ maxWidth: PHONE_FRAME_WIDTH, maxHeight: '85%' }}
        >
          <View className="w-12 h-1.5 bg-gray-200 rounded-full self-center mb-4" />

          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-1 pr-3">
              <Text className="font-manrope-extrabold text-xl text-textPrimary">
                {showAddForm ? 'Add Another Child' : 'Switch Child'}
              </Text>
              <Text className="font-manrope-medium text-xs text-textSecondary mt-0.5">
                {showAddForm
                  ? 'Verify their student email and password once.'
                  : 'Tap a child to switch their lessons, attendance and results.'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Close child switcher"
              className="w-9 h-9 rounded-full bg-surfaceSoft items-center justify-center border border-border"
            >
              <MaterialIcons name="close" size={18} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {error ? (
            <View className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 my-2">
              <Text className="font-manrope-medium text-xs text-red-700">{error}</Text>
            </View>
          ) : null}

          {showAddForm ? (
            <View className="mt-3 rounded-2xl border border-border bg-surfaceSoft p-4 gap-3">
              <TextInput
                className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-manrope-medium text-sm text-textPrimary"
                value={email}
                onChangeText={setEmail}
                placeholder="Child's email (e.g. diya.student@vidya.test)"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TextInput
                className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-manrope-medium text-sm text-textPrimary"
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor="#94A3B8"
                secureTextEntry
              />
              <View className="flex-row gap-2.5 pt-1">
                <TouchableOpacity
                  onPress={() => {
                    setShowAddForm(false);
                    setError(null);
                  }}
                  disabled={Boolean(busyId)}
                  className="flex-1 h-10 rounded-xl border border-border bg-white items-center justify-center"
                >
                  <Text className="font-manrope-bold text-xs text-textSecondary">Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void handleLink()}
                  disabled={Boolean(busyId)}
                  className="flex-1 h-10 rounded-xl bg-primary items-center justify-center"
                >
                  {busyId === 'add' ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text className="font-manrope-bold text-xs text-white">Link & Switch</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <ScrollView className="mt-3" showsVerticalScrollIndicator={false}>
              <View className="gap-2.5 pb-2">
                {siblings.map((child) => {
                  const isBusy = busyId === child.id || (switchingSibling && busyId === child.id);
                  const subtitleParts = [
                    child.className || (child.grade ? `Class ${child.grade}` : null),
                    child.section ? `Sec ${child.section}` : null,
                    child.schoolName,
                  ].filter(Boolean);

                  return (
                    <View
                      key={child.id}
                      className={`rounded-2xl border p-3.5 flex-row items-center gap-3 ${
                        child.isCurrent
                          ? 'bg-palePeach border-primary'
                          : 'bg-white border-border'
                      }`}
                    >
                      <TouchableOpacity
                        className="flex-1 flex-row items-center gap-3"
                        onPress={() => void handleSwitch(child.id, child.isCurrent)}
                        disabled={Boolean(busyId)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                      >
                        <View
                          className={`w-11 h-11 rounded-full items-center justify-center ${
                            child.isCurrent ? 'bg-primary' : 'bg-surfaceSoft border border-border'
                          }`}
                        >
                          <Text
                            className={`font-manrope-extrabold text-sm ${
                              child.isCurrent ? 'text-white' : 'text-primary'
                            }`}
                          >
                            {getInitials(child.name)}
                          </Text>
                        </View>
                        <View className="flex-1">
                          <Text className="font-manrope-bold text-sm text-textPrimary" numberOfLines={1}>
                            {child.name}
                          </Text>
                          <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5" numberOfLines={1}>
                            {subtitleParts.join(' · ') || child.email}
                          </Text>
                        </View>
                        {isBusy ? (
                          <ActivityIndicator size="small" color={Colors.primary} />
                        ) : child.isCurrent ? (
                          <View className="rounded-full bg-primary px-2.5 py-1">
                            <Text className="font-manrope-bold text-[10px] text-white">Active</Text>
                          </View>
                        ) : (
                          <View className="rounded-full bg-surfaceSoft border border-border px-2.5 py-1">
                            <Text className="font-manrope-bold text-[10px] text-primary">Switch</Text>
                          </View>
                        )}
                      </TouchableOpacity>

                      {!child.isCurrent ? (
                        <TouchableOpacity
                          onPress={() => void handleRemove(child.id)}
                          disabled={Boolean(busyId)}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${child.name}`}
                          className="p-1.5"
                        >
                          <MaterialIcons name="close" size={16} color={Colors.textMuted} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={() => setShowAddForm(true)}
                activeOpacity={0.85}
                className="mt-3 h-11 rounded-2xl border border-dashed border-primary bg-palePeach/50 flex-row items-center justify-center gap-2"
              >
                <MaterialIcons name="person-add" size={18} color={Colors.primary} />
                <Text className="font-manrope-bold text-xs text-primary">
                  Add Another Child
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
