import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { doubtsApi, getApiErrorMessage } from '../../backend/api/apiClient';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';
import type { FacultyDoubt } from '../../backend/types/academics';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Doubts'>;

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'escalated', label: 'Escalated' },
  { value: 'answered', label: 'Answered' },
  { value: 'resolved', label: 'Resolved' },
] as const;

const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  escalated: 'Escalated',
  answered: 'Answered',
  resolved: 'Resolved',
};

export const DoubtsScreen: React.FC<Props> = ({ navigation }) => {
  const [items, setItems] = useState<FacultyDoubt[]>([]);
  const [filter, setFilter] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [openFormId, setOpenFormId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async (status = filter) => {
    try {
      setItems(await doubtsApi.list(status || undefined));
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    doubtsApi
      .list(filter || undefined)
      .then((list) => {
        if (active) {
          setItems(list);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  const answer = async (doubt: FacultyDoubt, resolve: boolean) => {
    const text = (drafts[doubt.id] || '').trim();
    setError('');
    setSuccess('');
    if (text.length < 2) {
      setError('Write a short answer before sending.');
      return;
    }
    setBusyId(doubt.id);
    try {
      await doubtsApi.answer(doubt.id, text, resolve);
      setSuccess(
        resolve
          ? `Reply sent to ${doubt.studentName || 'the student'} and marked resolved.`
          : `Reply sent to ${doubt.studentName || 'the student'}.`
      );
      setDrafts((prev) => ({ ...prev, [doubt.id]: '' }));
      setOpenFormId(null);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <StaffFormLayout title="Student Doubts" onBack={() => navigation.goBack()}>
      <Text className="text-textSecondary mb-4">
        Review doubts from students in your organisation. Answers appear instantly in their
        learning hub and notifications.
      </Text>

      <FormMessage text={error} />
      <FormMessage text={success} success />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
        <View className="flex-row" style={{ gap: 8 }}>
          {FILTERS.map((item) => (
            <TouchableOpacity
              key={item.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: filter === item.value }}
              onPress={() => {
                setLoading(true);
                setFilter(item.value);
              }}
              className={`px-3 py-2 rounded-lg border ${filter === item.value ? 'bg-palePeach border-primary' : 'border-border'}`}
            >
              <Text className="font-manrope-medium text-xs text-textPrimary">{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {loading ? <ActivityIndicator /> : null}
      {!loading && items.length === 0 ? (
        <Text className="text-textSecondary text-sm">No doubts in this queue.</Text>
      ) : null}

      {items.map((doubt) => (
        <View key={doubt.id} className="rounded-2xl border border-border bg-white p-4 mb-3">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text className="font-manrope-bold text-sm text-textPrimary">{doubt.question}</Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                {doubt.studentName || 'Student'}
                {doubt.subjectName ? ` · ${doubt.subjectName}` : ''}
              </Text>
            </View>
            <View className="bg-palePeach rounded-lg px-2 py-0.5">
              <Text className="font-manrope-bold text-[10px] text-primary">
                {STATUS_LABEL[doubt.status] || doubt.status}
              </Text>
            </View>
          </View>

          {doubt.details ? (
            <Text className="font-manrope-medium text-xs text-textSecondary mt-2 leading-4">
              {doubt.details}
            </Text>
          ) : null}

          {doubt.teacherNote ? (
            <View className="rounded-xl bg-surfaceSoft p-3 mt-3">
              <Text className="font-manrope-bold text-[10px] text-textMuted uppercase">Your reply</Text>
              <Text className="font-manrope-medium text-xs text-textPrimary mt-1">
                {doubt.teacherNote}
              </Text>
            </View>
          ) : null}

          {openFormId === doubt.id ? (
            <View className="mt-3">
              <TextInput
                className="rounded-xl border border-border bg-[#F9FAFB] p-3 font-manrope-medium text-sm text-textPrimary"
                style={{ minHeight: 90, textAlignVertical: 'top' }}
                multiline
                value={drafts[doubt.id] || ''}
                onChangeText={(text) => setDrafts((prev) => ({ ...prev, [doubt.id]: text }))}
                placeholder="Explain the answer step by step…"
                placeholderTextColor="#94A3B8"
              />
              <View className="flex-row mt-2" style={{ gap: 8 }}>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={busyId === doubt.id}
                  onPress={() => void answer(doubt, false)}
                  className="flex-1 h-10 rounded-xl bg-primary items-center justify-center"
                >
                  {busyId === doubt.id ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text className="font-manrope-bold text-white text-xs">Send reply</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={busyId === doubt.id}
                  onPress={() => void answer(doubt, true)}
                  className="flex-1 h-10 rounded-xl border border-primary items-center justify-center"
                >
                  <Text className="font-manrope-bold text-primary text-xs">Resolve</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                setOpenFormId(doubt.id);
                setError('');
                setSuccess('');
              }}
              className="self-start mt-3"
            >
              <Text className="font-manrope-bold text-[11px] text-primary">
                {doubt.teacherNote ? 'Update reply' : 'Answer doubt'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </StaffFormLayout>
  );
};

export default DoubtsScreen;
