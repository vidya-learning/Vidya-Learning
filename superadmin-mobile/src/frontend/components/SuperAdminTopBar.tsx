import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '../constants/colors';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import { managementClient, type PlatformNotification, type SecurityEvent } from '../../backend/api/managementClient';
import { getSuperAdminErrorMessage } from '../../backend/api/superAdminClient';

const SEEN_KEY = '@vidya_super_admin_notifications_seen';

type Props = { title: string; subtitle?: string };

const formatTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

export const SuperAdminTopBar: React.FC<Props> = ({ title, subtitle }) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useSuperAdminAuth();
  const client = useMemo(() => managementClient(true), []);
  const [profileOpen, setProfileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);
  const [alerts, setAlerts] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initials = (user?.name || 'S')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [noticeRes, eventRes, seenRaw] = await Promise.all([
        client.notifications(1),
        client.events(1, 'failure'),
        AsyncStorage.getItem(SEEN_KEY).catch(() => null),
      ]);
      setNotifications(noticeRes.items);
      setAlerts(eventRes.items);
      const seen = seenRaw ? new Date(seenRaw).getTime() : 0;
      const latest = [...noticeRes.items.map((n) => n.created_at), ...eventRes.items.map((e) => e.created_at)]
        .map((v) => new Date(v).getTime())
        .reduce((max, v) => (Number.isFinite(v) ? Math.max(max, v) : max), 0);
      setHasUnread(latest > seen);
    } catch (err) {
      setError(getSuperAdminErrorMessage(err, 'Could not load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    const timer = setTimeout(() => { void loadAlerts(); }, 0);
    return () => clearTimeout(timer);
  }, [loadAlerts]);

  const openAlerts = () => {
    setAlertsOpen(true);
    setHasUnread(false);
    void AsyncStorage.setItem(SEEN_KEY, new Date().toISOString()).catch(() => undefined);
    void loadAlerts();
  };

  return (
    <>
      <View
        className="flex-row items-center justify-between bg-white border-b border-border px-5 pb-3"
        style={{ paddingTop: Math.max(insets.top, 14) + 4 }}
      >
        <View className="flex-1 pr-3">
          <Text className="font-manrope-extrabold text-[10px] text-primary uppercase tracking-widest">
            Super Admin Console
          </Text>
          <Text className="font-manrope-extrabold text-xl text-textPrimary mt-0.5">{title}</Text>
          {subtitle ? (
            <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            onPress={openAlerts}
            activeOpacity={0.8}
            className="w-10 h-10 rounded-full bg-surfaceSoft border border-border items-center justify-center"
          >
            <MaterialIcons name="notifications-none" size={20} color={Colors.textLead} />
            {hasUnread ? (
              <View className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-error border border-white" />
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Profile"
            onPress={() => setProfileOpen(true)}
            activeOpacity={0.8}
            className="w-10 h-10 rounded-full bg-primaryDark items-center justify-center"
          >
            <Text className="font-manrope-extrabold text-xs text-white">{initials || 'SA'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={profileOpen} transparent animationType="fade" onRequestClose={() => setProfileOpen(false)}>
        <TouchableOpacity
          className="flex-1 bg-black/40 justify-end"
          activeOpacity={1}
          onPress={() => setProfileOpen(false)}
        >
          <View className="bg-white rounded-t-3xl px-6 pt-5" style={{ paddingBottom: Math.max(insets.bottom, 24) + 8 }}>
            <View className="w-10 h-1 rounded-full bg-borderSecondary self-center mb-5" />
            <View className="flex-row items-center" style={{ gap: 12 }}>
              <View className="w-12 h-12 rounded-2xl bg-primaryDark items-center justify-center">
                <Text className="font-manrope-extrabold text-base text-white">{initials || 'SA'}</Text>
              </View>
              <View className="flex-1">
                <Text className="font-manrope-extrabold text-base text-textPrimary">{user?.name || 'Super Admin'}</Text>
                <Text className="font-manrope-medium text-xs text-textSecondary">{user?.email}</Text>
              </View>
            </View>
            <Text className="font-manrope-medium text-[11px] text-textMuted mt-3">
              {user?.designation || 'Platform Super Administrator'} - Platform owner
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                setProfileOpen(false);
                void logout();
              }}
              className="mt-5 h-11 rounded-xl border border-borderSecondary bg-white flex-row items-center justify-center"
            >
              <MaterialIcons name="logout" size={17} color={Colors.textSecondary} />
              <Text className="font-manrope-bold text-xs text-textSecondary ml-1.5">Sign Out</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setProfileOpen(false)}
              className="mt-2 h-10 items-center justify-center"
            >
              <Text className="font-manrope-semibold text-xs text-textMuted">Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal visible={alertsOpen} transparent animationType="fade" onRequestClose={() => setAlertsOpen(false)}>
        <TouchableOpacity
          className="flex-1 bg-black/40 justify-end"
          activeOpacity={1}
          onPress={() => setAlertsOpen(false)}
        >
          <View
            className="bg-white rounded-t-3xl px-5 pt-5"
            style={{ maxHeight: '82%', paddingBottom: Math.max(insets.bottom, 20) + 8 }}
          >
            <View className="w-10 h-1 rounded-full bg-borderSecondary self-center mb-4" />
            <View className="flex-row items-center justify-between mb-3">
              <View>
                <Text className="font-manrope-extrabold text-lg text-textPrimary">Notifications</Text>
                <Text className="font-manrope-medium text-[11px] text-textSecondary">
                  Platform broadcasts and recent security alerts
                </Text>
              </View>
              <TouchableOpacity accessibilityRole="button" onPress={() => setAlertsOpen(false)}>
                <MaterialIcons name="close" size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {error ? (
              <View className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200">
                <Text className="font-manrope-medium text-xs text-red-700">{error}</Text>
              </View>
            ) : null}
            <ScrollView
              refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void loadAlerts()} tintColor={Colors.primary} />}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              {loading && notifications.length === 0 && alerts.length === 0 ? <ActivityIndicator color={Colors.primary} /> : null}
              <Text className="font-manrope-bold text-[11px] text-textMuted uppercase tracking-widest mb-2 mt-1">
                Platform broadcasts
              </Text>
              {!loading && notifications.length === 0 ? (
                <Text className="font-manrope-medium text-xs text-textSecondary mb-3">No platform notifications yet.</Text>
              ) : null}
              {notifications.map((item) => (
                <View key={item.id} className="rounded-xl border border-border bg-surfaceSoft p-3 mb-2">
                  <Text className="font-manrope-bold text-sm text-textPrimary">{item.title}</Text>
                  <Text className="font-manrope-medium text-xs text-textSecondary mt-1">{item.message}</Text>
                  <Text className="font-manrope-medium text-[10px] text-textMuted mt-1.5">
                    {item.recipient_count} recipients - {formatTime(item.created_at)}
                  </Text>
                </View>
              ))}
              <Text className="font-manrope-bold text-[11px] text-textMuted uppercase tracking-widest mb-2 mt-3">
                Security alerts
              </Text>
              {!loading && alerts.length === 0 ? (
                <Text className="font-manrope-medium text-xs text-textSecondary">No failed events recorded.</Text>
              ) : null}
              {alerts.map((event) => (
                <View key={event.id} className="rounded-xl border border-red-100 bg-red-50/60 p-3 mb-2">
                  <Text className="font-manrope-bold text-xs text-red-700">{event.action} - {event.status_code}</Text>
                  <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5" numberOfLines={1}>
                    {event.resource}
                  </Text>
                  <Text className="font-manrope-medium text-[10px] text-textMuted mt-1">{formatTime(event.created_at)}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

export default SuperAdminTopBar;
