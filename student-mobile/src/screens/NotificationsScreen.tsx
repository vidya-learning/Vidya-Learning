import React, { useEffect } from 'react';
import {
  RefreshControl,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';
import { HeaderBar } from '../components/navigation';
import { EmptyState, ErrorState, LoadingState, PageIntro } from '../components/common';
import { RootStackParamList } from '../types/navigation';
import { useAppDispatch, useAppSelector } from '../store';
import {
  fetchNotificationsThunk,
  markNotificationReadThunk,
  markAllNotificationsReadThunk,
  NotificationItem,
} from '../store/slices/notificationsSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

const typeConfig: Record<string, { color: string; bg: string }> = {
  announcement: { color: Colors.primary, bg: Colors.palePeach },
  reminder: { color: Colors.accentGold, bg: Colors.accentGoldBg },
  achievement: { color: Colors.success, bg: Colors.successBg },
  update: { color: Colors.textSecondary, bg: Colors.surfaceSoft },
  system: { color: Colors.primary, bg: Colors.palePeach },
};

const formatTime = (timestamp: number | string): string => {
  const time = typeof timestamp === 'string' ? new Date(timestamp).getTime() : timestamp;
  const now = Date.now();
  const diff = now - time;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (isNaN(diff) || minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
};

export const NotificationsScreen: React.FC<Props> = ({ navigation }) => {
  const dispatch = useAppDispatch();
  const { items: notifications, unreadCount, loading, error } = useAppSelector(
    (state) => state.notifications
  );

  useEffect(() => {
    dispatch(fetchNotificationsThunk());
  }, [dispatch]);

  const handleRetry = () => {
    void dispatch(fetchNotificationsThunk());
  };

  const handleNotificationPress = async (notif: NotificationItem) => {
    if (!notif.isRead && !notif.read) {
      await dispatch(markNotificationReadThunk(notif.id));
    }
    // Navigate to open the notification in full view
    navigation.navigate('NotificationDetail', { notificationId: notif.id });
  };

  const handleMarkAllRead = async () => {
    await dispatch(markAllNotificationsReadThunk());
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />
      <HeaderBar
        showBack
        backFallback="Home"
        title="Notifications"
        subtitle="Circulars & notices"
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 40, gap: 14 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading && notifications.length > 0}
            onRefresh={() => void dispatch(fetchNotificationsThunk())}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* Page Heading & Mark All Read Action */}
        <View className="flex-row items-center justify-between pb-1">
          <View className="flex-1 pr-2">
            <PageIntro
              eyebrow="CIRCULARS & NOTICES"
              badge={unreadCount > 0 ? `${unreadCount} unread` : 'All read'}
              title="Notifications"
            />
          </View>
          {unreadCount > 0 && (
            <TouchableOpacity
              className="px-3 py-1.5 rounded-full border border-primary/30 bg-palePeach shadow-xs"
              onPress={handleMarkAllRead}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
            >
              <Text className="font-manrope-bold text-[11px] text-primary">Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading && notifications.length === 0 ? (
          <LoadingState message="Loading notifications…" />
        ) : error && notifications.length === 0 ? (
          <ErrorState
            title="Could not load notifications"
            message={error}
            onRetry={handleRetry}
          />
        ) : notifications.length > 0 ? (
          notifications.map((notif) => {
            const config = typeConfig[notif.type] || typeConfig.update;
            const isRead = Boolean(notif.isRead ?? notif.read);

            return (
              <TouchableOpacity
                key={notif.id}
                className={`rounded-[18px] p-4 border shadow-sm ${
                  isRead ? 'bg-white border-border' : 'bg-softWarm border-borderAccent'
                }`}
                onPress={() => handleNotificationPress(notif)}
                activeOpacity={0.85}
              >
                <View className="flex-row items-start gap-3">
                  {/* Icon */}
                  <View
                    className="w-10 h-10 rounded-xl items-center justify-center mt-0.5"
                    style={{ backgroundColor: config.bg }}
                  >
                    <MaterialIcons
                      name={(notif.icon as keyof typeof MaterialIcons.glyphMap) || 'notifications'}
                      size={20}
                      color={config.color}
                    />
                  </View>

                  {/* Content */}
                  <View className="flex-1 gap-1">
                    <View className="flex-row items-center justify-between">
                      <Text
                        className={`font-manrope-extrabold text-[13px] text-textPrimary flex-1 ${
                          !isRead ? '' : 'opacity-70'
                        }`}
                        numberOfLines={1}
                      >
                        {notif.title}
                      </Text>
                      {!isRead && (
                        <View className="w-2 h-2 rounded-full bg-primary ml-2" />
                      )}
                    </View>

                    <Text
                      className="font-manrope-medium text-xs text-textSecondary leading-4"
                      numberOfLines={2}
                    >
                      {notif.message || notif.body}
                    </Text>

                    <Text className="font-manrope-medium text-[11px] text-textMuted mt-1">
                      {formatTime(notif.createdAt)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        ) : (
          <EmptyState
            icon="notifications-none"
            title="All caught up!"
            message="No new notifications. Check back later for updates."
          />
        )}
      </ScrollView>
    </View>
  );
};
