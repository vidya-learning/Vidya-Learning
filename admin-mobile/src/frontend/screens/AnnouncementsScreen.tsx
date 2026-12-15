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
import { announcementsApi, getApiErrorMessage } from '../../backend/api/apiClient';
import { FormField } from '../components/FormField';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';
import type {
  Announcement,
  AnnouncementAudience,
  AnnouncementCategory,
} from '../../backend/types/academics';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Announcements'>;

const AUDIENCES: AnnouncementAudience[] = ['all', 'students', 'faculty'];
const CATEGORIES: AnnouncementCategory[] = [
  'general',
  'exam',
  'holiday',
  'fees',
  'attendance',
  'result',
];

const label = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

export const AnnouncementsScreen: React.FC<Props> = ({ navigation }) => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [category, setCategory] = useState<AnnouncementCategory>('general');
  const [pinned, setPinned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    try {
      setItems(await announcementsApi.list());
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    announcementsApi
      .list()
      .then((list) => {
        if (!active) return;
        setItems(list);
        setError('');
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
  }, []);

  const publish = async () => {
    setError('');
    setSuccess('');
    if (title.trim().length < 3 || body.trim().length < 3) {
      setError('Add a title and a message of at least 3 characters.');
      return;
    }
    setBusy(true);
    try {
      const result = await announcementsApi.create({
        title: title.trim(),
        body: body.trim(),
        audience,
        category,
        pinned,
      });
      setSuccess(
        `Published to ${result.notificationsSent} ${result.notificationsSent === 1 ? 'person' : 'people'}.`
      );
      setTitle('');
      setBody('');
      setPinned(false);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: Announcement) => {
    setError('');
    setSuccess('');
    try {
      await announcementsApi.remove(item.id);
      setSuccess('Announcement removed.');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <StaffFormLayout title="Announcements" onBack={() => navigation.goBack()}>
      <Text className="text-textSecondary mb-4">
        Send a notice to every student, one class audience, or the faculty. Recipients get it
        instantly in their notifications inbox.
      </Text>

      <FormMessage text={error} />
      <FormMessage text={success} success />

      <FormField label="Title" value={title} onChangeText={setTitle} icon="campaign" />
      <View className="mb-4">
        <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">Message</Text>
        <TextInput
          className="rounded-xl border border-border bg-[#F9FAFB] p-3 font-manrope-medium text-sm text-textPrimary"
          style={{ minHeight: 110, textAlignVertical: 'top' }}
          multiline
          value={body}
          onChangeText={setBody}
          placeholder="Write the full announcement…"
          placeholderTextColor="#94A3B8"
        />
      </View>

      <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">Audience</Text>
      <View className="flex-row flex-wrap mb-4" style={{ gap: 8 }}>
        {AUDIENCES.map((value) => (
          <TouchableOpacity
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: audience === value }}
            onPress={() => setAudience(value)}
            className={`px-3 py-2 rounded-lg border ${audience === value ? 'bg-palePeach border-primary' : 'border-border'}`}
          >
            <Text className="font-manrope-medium text-xs text-textPrimary">{label(value)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">Category</Text>
      <View className="flex-row flex-wrap mb-4" style={{ gap: 8 }}>
        {CATEGORIES.map((value) => (
          <TouchableOpacity
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: category === value }}
            onPress={() => setCategory(value)}
            className={`px-3 py-2 rounded-lg border ${category === value ? 'bg-palePeach border-primary' : 'border-border'}`}
          >
            <Text className="font-manrope-medium text-xs text-textPrimary">{label(value)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityState={{ checked: pinned }}
        onPress={() => setPinned((value) => !value)}
        className="flex-row items-center mb-4"
      >
        <View
          className={`w-5 h-5 rounded border mr-2 items-center justify-center ${pinned ? 'bg-primary border-primary' : 'border-border'}`}
        >
          {pinned ? <Text className="text-white text-[10px] font-manrope-extrabold">✓</Text> : null}
        </View>
        <Text className="font-manrope-medium text-xs text-textPrimary">Pin to top</Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void publish()}
        className="h-12 rounded-xl bg-primary items-center justify-center mb-7"
      >
        {busy ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text className="font-manrope-bold text-white">Publish announcement</Text>
        )}
      </TouchableOpacity>

      <Text className="font-manrope-extrabold text-base text-textPrimary mb-3">
        Published ({items.length})
      </Text>
      {loading ? (
        <ActivityIndicator />
      ) : items.length === 0 ? (
        <Text className="text-textSecondary text-sm">No announcements yet.</Text>
      ) : (
        <ScrollView style={{ maxHeight: 520 }} nestedScrollEnabled>
          {items.map((item) => (
            <View key={item.id} className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-3">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="font-manrope-bold text-sm text-textPrimary flex-1">
                  {item.pinned ? '📌 ' : ''}
                  {item.title}
                </Text>
                <View className="bg-palePeach rounded-lg px-2 py-0.5">
                  <Text className="font-manrope-bold text-[10px] text-primary">
                    {label(item.category)}
                  </Text>
                </View>
              </View>
              <Text className="font-manrope-medium text-xs text-textSecondary mt-1.5 leading-4">
                {item.body}
              </Text>
              <Text className="font-manrope-medium text-[10px] text-textMuted mt-2">
                {label(item.audience)} · {new Date(item.createdAt).toLocaleString()}
                {item.authorName ? ` · ${item.authorName}` : ''}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => void remove(item)}
                className="self-start mt-2"
              >
                <Text className="font-manrope-bold text-[11px] text-red-600">Delete</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </StaffFormLayout>
  );
};

export default AnnouncementsScreen;
