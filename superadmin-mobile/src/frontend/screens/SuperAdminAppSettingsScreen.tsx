import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Colors from '../constants/colors';
import {
  managementClient,
  type PlatformNotification,
  type SecurityEvent,
} from '../../backend/api/managementClient';
import { getSuperAdminErrorMessage, superAdminOrgsApi } from '../../backend/api/superAdminClient';
import type { Organisation } from '../../backend/types/organisation';
import type { SuperAdminTabScreenProps } from '../navigation/types';

type Section = 'logs' | 'security' | 'notification' | 'history' | 'settings';

const SECTIONS: { key: Section; label: string; icon: keyof typeof MaterialIcons.glyphMap }[] = [
  { key: 'logs', label: 'Logs', icon: 'list-alt' },
  { key: 'security', label: 'Security events', icon: 'security' },
  { key: 'notification', label: 'Notification', icon: 'campaign' },
  { key: 'history', label: 'App history', icon: 'history' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
];

const formatTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

type HistoryItem = {
  id: string;
  title: string;
  detail: string;
  kind: 'organisation' | 'notification' | 'event';
  outcome?: string;
  time: string;
};

export const SuperAdminAppSettingsScreen: React.FC<SuperAdminTabScreenProps> = () => {
  const insets = useSafeAreaInsets();
  const client = useMemo(() => managementClient(true), []);
  const [section, setSection] = useState<Section>('logs');
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [eventTotal, setEventTotal] = useState(0);
  const [eventPage, setEventPage] = useState(1);
  const [eventOutcome, setEventOutcome] = useState('');
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [signupEnabled, setSignupEnabled] = useState(true);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const outcomeFilter = section === 'security' ? 'failure' : eventOutcome || undefined;

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.events(eventPage, outcomeFilter);
      setEvents(res.items);
      setEventTotal(res.total);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not load logs.'));
    } finally {
      setLoading(false);
    }
  }, [client, eventPage, outcomeFilter]);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await client.notifications(1);
      setNotifications(res.items);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not load notifications.'));
    }
  }, [client]);

  const loadShared = useCallback(async () => {
    const [orgs, notices, settings, eventsRes] = await Promise.all([
      superAdminOrgsApi.list(),
      client.notifications(1),
      client.settings(),
      client.events(1),
    ]);
    setOrganisations(orgs.organisations);
    setNotifications(notices.items);
    setSignupEnabled(settings.organisationSignupEnabled);
    setEvents(eventsRes.items);
    setEventTotal(eventsRes.total);
  }, [client]);

  const load = useCallback(async () => {
    setError(null);
    try {
      if (section === 'logs' || section === 'security') await loadEvents();
      else await loadShared();
    } catch (err) {
      setError(getSuperAdminErrorMessage(err));
    }
  }, [section, loadEvents, loadShared]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // Live refresh for logs/security while the tab is open.
  useEffect(() => {
    if (section !== 'logs' && section !== 'security') return;
    const timer = setInterval(() => {
      void client.events(eventPage, section === 'security' ? 'failure' : eventOutcome || undefined)
        .then((res) => { setEvents(res.items); setEventTotal(res.total); })
        .catch(() => { /* keep current view; manual refresh shows errors */ });
    }, 15000);
    return () => clearInterval(timer);
  }, [client, section, eventPage, eventOutcome]);

  const publish = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await client.publishNotification(title.trim(), message.trim());
      setTitle('');
      setMessage('');
      await loadNotifications();
      setSuccess(`Platform notification published to ${res.recipientCount} account${res.recipientCount === 1 ? '' : 's'}.`);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not publish notification.'));
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await client.saveSettings(signupEnabled);
      setSuccess('Platform settings saved.');
    } catch (err) {
      setError(getSuperAdminErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const historyItems: HistoryItem[] = useMemo(() => {
    const items: HistoryItem[] = [
      ...organisations.map((org) => ({
        id: `org-${org.id}`,
        title: `Organisation created: ${org.schoolName}`,
        detail: `${org.orgCode} - ${org.orgDomain || 'legacy domain'}${org.isActive ? '' : ' (deactivated)'}`,
        kind: 'organisation' as const,
        time: org.createdAt,
      })),
      ...notifications.map((notice) => ({
        id: `notice-${notice.id}`,
        title: `Notification published: ${notice.title}`,
        detail: `${notice.recipient_count} recipients`,
        kind: 'notification' as const,
        time: notice.created_at,
      })),
      ...events.slice(0, 20).map((event) => ({
        id: `event-${event.id}`,
        title: event.action,
        detail: `${(event.source || 'unknown').toUpperCase()} | ${event.actorName || event.actor_role || 'Unauthenticated'} - ${event.status_code}`,
        kind: 'event' as const,
        outcome: event.outcome,
        time: event.created_at,
      })),
    ];
    return items.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
  }, [organisations, notifications, events]);

  const visibleHistory = historyExpanded ? historyItems : historyItems.slice(0, 15);

  return (
    <ScrollView
      className="flex-1 bg-white"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={Colors.primary} />}
      contentContainerStyle={{ paddingTop: 14, paddingBottom: Math.max(insets.bottom, 20) + 16, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text className="font-manrope-extrabold text-sm text-textPrimary mb-2">App settings</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
        className="mb-3"
      >
        {SECTIONS.map((item) => {
          const active = item.key === section;
          return (
            <TouchableOpacity
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setSection(item.key);
                setSuccess(null);
                setError(null);
                setEventPage(1);
              }}
              className={`h-9 rounded-xl border flex-row items-center px-3 ${active ? 'bg-primary border-primary' : 'bg-white border-border'}`}
            >
              <MaterialIcons name={item.icon} size={15} color={active ? '#FFFFFF' : Colors.textSecondary} />
              <Text className={`font-manrope-bold text-[11px] ml-1.5 ${active ? 'text-white' : 'text-textSecondary'}`}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {error ? (
        <View className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 flex-row items-center gap-2">
          <MaterialIcons name="error-outline" size={18} color="#DC2626" />
          <Text className="font-manrope-medium text-xs text-red-700 flex-1">{error}</Text>
        </View>
      ) : null}
      {success ? (
        <View className="mb-3 p-3 rounded-xl bg-successBg border border-green-200 flex-row items-center gap-2">
          <MaterialIcons name="check-circle-outline" size={18} color={Colors.success} />
          <Text className="font-manrope-medium text-xs text-green-800 flex-1">{success}</Text>
        </View>
      ) : null}

      {(section === 'logs' || section === 'security') ? (
        <View>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mb-3">
            {section === 'security'
              ? 'Authentication, account and API failures recorded across the platform.'
              : 'Complete audit trail of platform requests. Credentials and request bodies are never stored.'}
          </Text>
          {section === 'logs' ? (
            <View className="flex-row flex-wrap mb-3" style={{ gap: 8 }}>
              {[
                { label: 'All logs', value: '' },
                { label: 'Success', value: 'success' },
                { label: 'Failure', value: 'failure' },
              ].map((chip) => (
                <TouchableOpacity
                  key={chip.label}
                  accessibilityRole="button"
                  onPress={() => { setEventOutcome(chip.value); setEventPage(1); }}
                  className={`h-8 rounded-lg border px-3 items-center justify-center ${eventOutcome === chip.value ? 'bg-palePeach border-primary' : 'bg-white border-border'}`}
                >
                  <Text className={`font-manrope-bold text-[11px] ${eventOutcome === chip.value ? 'text-primary' : 'text-textSecondary'}`}>
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          {loading ? <ActivityIndicator color={Colors.primary} className="mb-3" /> : null}
          {!loading && events.length === 0 ? (
            <View className="rounded-xl border border-dashed border-borderSecondary bg-surfaceSoft p-5 items-center">
              <Text className="font-manrope-medium text-xs text-textSecondary">No events match this filter.</Text>
            </View>
          ) : null}
          {events.map((event) => (
            <View key={event.id} className="rounded-xl border border-border bg-white p-3 mb-2">
              <View className="flex-row items-center justify-between">
                <Text className={`font-manrope-bold text-xs ${event.outcome === 'failure' ? 'text-red-700' : 'text-success'}`}>
                  {event.outcome.toUpperCase()} - {event.status_code}
                </Text>
                <Text className="font-manrope-medium text-[10px] text-textMuted">
                  {formatTime(event.created_at)}
                </Text>
              </View>
              <Text className="font-manrope-bold text-xs text-textPrimary mt-1" numberOfLines={1}>
                {event.action}
              </Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5" numberOfLines={1}>
                {event.resource}
              </Text>
              <Text className="font-manrope-medium text-[10px] text-textMuted mt-0.5">
                {(event.source || 'unknown').toUpperCase()}  |  {event.actorName || event.actor_role || 'Unauthenticated request'}
              </Text>
            </View>
          ))}
          {eventTotal > 50 ? (
            <View className="flex-row items-center justify-between mt-2">
              <TouchableOpacity
                accessibilityRole="button"
                disabled={eventPage <= 1 || loading}
                onPress={() => setEventPage(eventPage - 1)}
                className="h-8 rounded-lg border border-border px-3 items-center justify-center"
              >
                <Text className="font-manrope-bold text-[11px] text-primary">Previous</Text>
              </TouchableOpacity>
              <Text className="font-manrope-semibold text-xs text-textSecondary">
                Page {eventPage} / {Math.max(1, Math.ceil(eventTotal / 50))}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={eventPage * 50 >= eventTotal || loading}
                onPress={() => setEventPage(eventPage + 1)}
                className="h-8 rounded-lg border border-border px-3 items-center justify-center"
              >
                <Text className="font-manrope-bold text-[11px] text-primary">Next</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}

      {section === 'notification' ? (
        <View>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mb-3">
            Publish an announcement to every active organisation account on the platform.
          </Text>
          <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-4">
            <Text className="font-manrope-bold text-xs text-textPrimary mb-2">Publish platform notification</Text>
            <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest mb-1.5">Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Scheduled maintenance tonight"
              placeholderTextColor={Colors.textPlaceholder}
              className="h-11 rounded-xl border border-border bg-white px-3 font-manrope-medium text-xs text-textPrimary mb-3"
            />
            <Text className="font-manrope-semibold text-[10px] text-textMuted uppercase tracking-widest mb-1.5">Message</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Write the message shown to principals, faculty and students"
              placeholderTextColor={Colors.textPlaceholder}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              className="rounded-xl border border-border bg-white px-3 py-2.5 font-manrope-medium text-xs text-textPrimary mb-3"
              style={{ minHeight: 90 }}
            />
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy || title.trim().length < 3 || message.trim().length < 3}
              onPress={() => void publish()}
              className="h-11 rounded-xl bg-primary items-center justify-center flex-row"
            >
              {busy ? <ActivityIndicator color="#FFFFFF" /> : (
                <>
                  <MaterialIcons name="campaign" size={17} color="#FFFFFF" />
                  <Text className="font-manrope-bold text-xs text-white ml-2">Publish notification</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <Text className="font-manrope-extrabold text-sm text-textPrimary mb-2">Published notifications</Text>
          {notifications.length === 0 ? (
            <Text className="font-manrope-medium text-xs text-textSecondary">No platform notifications published yet.</Text>
          ) : null}
          {notifications.map((notice) => (
            <View key={notice.id} className="rounded-xl border border-border bg-white p-3 mb-2">
              <Text className="font-manrope-bold text-xs text-textPrimary">{notice.title}</Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-1">{notice.message}</Text>
              <Text className="font-manrope-medium text-[10px] text-textMuted mt-1.5">
                {notice.recipient_count} recipients - {formatTime(notice.created_at)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {section === 'history' ? (
        <View>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mb-3">
            Chronological platform history: organisations, broadcasts and recorded events.
          </Text>
          {loading ? <ActivityIndicator color={Colors.primary} className="mb-3" /> : null}
          {visibleHistory.length === 0 ? (
            <View className="rounded-xl border border-dashed border-borderSecondary bg-surfaceSoft p-5 items-center">
              <Text className="font-manrope-medium text-xs text-textSecondary">No platform history yet.</Text>
            </View>
          ) : null}
          {visibleHistory.map((item, index) => (
            <View
              key={item.id}
              className={`flex-row items-start py-3 ${index > 0 ? 'border-t border-border' : ''}`}
              style={{ gap: 10 }}
            >
              <View className="w-8 h-8 rounded-full bg-palePeach items-center justify-center">
                <MaterialIcons
                  name={item.kind === 'organisation' ? 'business' : item.kind === 'notification' ? 'campaign' : 'history'}
                  size={16}
                  color={Colors.primary}
                />
              </View>
              <View className="flex-1">
                <Text className="font-manrope-bold text-xs text-textPrimary" numberOfLines={1}>
                  {item.title}
                </Text>
                <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5" numberOfLines={1}>
                  {item.detail}
                </Text>
                <Text className="font-manrope-medium text-[10px] text-textMuted mt-0.5">
                  {formatTime(item.time)}
                </Text>
              </View>
            </View>
          ))}
          {historyItems.length > 15 ? (
            <TouchableOpacity accessibilityRole="button" onPress={() => setHistoryExpanded(!historyExpanded)} className="py-3 items-center">
              <Text className="font-manrope-bold text-xs text-primary">
                {historyExpanded ? 'Show less' : `Show all ${historyItems.length} entries`}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {section === 'settings' ? (
        <View className="rounded-2xl border border-border bg-surfaceSoft p-4">
          <Text className="font-manrope-bold text-xs text-textPrimary mb-1">Organisation self-signup</Text>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mb-3">
            Controls whether principals can register their own school. Super Admin organisation provisioning remains available.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={busy}
            onPress={() => setSignupEnabled(!signupEnabled)}
            className="h-11 rounded-xl border border-border bg-white flex-row items-center justify-between px-3 mb-3"
          >
            <Text className="font-manrope-bold text-xs text-textPrimary">
              {signupEnabled ? 'Enabled' : 'Disabled'}
            </Text>
            <View className={`w-10 h-6 rounded-full justify-center px-0.5 ${signupEnabled ? 'bg-primary' : 'bg-borderSecondary'}`}>
              <View
                className="w-5 h-5 rounded-full bg-white"
                style={{ alignSelf: signupEnabled ? 'flex-end' : 'flex-start' }}
              />
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={busy || loading}
            onPress={() => void saveSettings()}
            className="h-11 rounded-xl bg-primary items-center justify-center"
          >
            {busy ? <ActivityIndicator color="#FFFFFF" /> : (
              <Text className="font-manrope-bold text-xs text-white">Save application settings</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}
    </ScrollView>
  );
};

export default SuperAdminAppSettingsScreen;
