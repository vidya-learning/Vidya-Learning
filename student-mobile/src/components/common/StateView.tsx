import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../../constants/colors';

type IconName = keyof typeof MaterialIcons.glyphMap;

interface MessageStateProps {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'neutral' | 'error' | 'offline';
  compact?: boolean;
}

export const LoadingState: React.FC<{ message?: string; compact?: boolean }> = ({
  message = 'Loading…',
  compact = false,
}) => (
  <View style={[styles.center, compact ? styles.compact : styles.roomy]}>
    <ActivityIndicator size="small" color={Colors.primary} />
    <Text className="font-manrope-medium text-xs text-textSecondary">{message}</Text>
  </View>
);

export const MessageState: React.FC<MessageStateProps> = ({
  icon = 'info-outline',
  title,
  message,
  actionLabel,
  onAction,
  tone = 'neutral',
  compact = false,
}) => {
  const isError = tone === 'error';
  const isOffline = tone === 'offline';
  const iconBg = isError ? Colors.errorBg : isOffline ? Colors.accentGoldBg : Colors.palePeach;
  const iconColor = isError ? Colors.error : isOffline ? Colors.accentGoldDark : Colors.primary;

  return (
    <View
      style={[styles.card, compact ? styles.compactCard : undefined]}
      accessibilityRole="summary"
    >
      <View
        style={[styles.iconWrap, { backgroundColor: iconBg }]}
      >
        <MaterialIcons name={icon} size={compact ? 22 : 28} color={iconColor} />
      </View>
      <Text className="font-manrope-extrabold text-[15px] text-textPrimary text-center">
        {title}
      </Text>
      {message ? (
        <Text className="font-manrope-medium text-xs text-textSecondary text-center leading-5 max-w-[280px]">
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [
            styles.actionButton,
            { opacity: pressed ? 0.82 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
          ]}
        >
          <MaterialIcons name="refresh" size={16} color={Colors.white} />
          <Text className="font-manrope-bold text-xs text-white">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

export const ErrorState: React.FC<{
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
}> = ({
  title = 'Could not load this',
  message = 'Please check your connection and try again.',
  onRetry,
  retryLabel = 'Try again',
  compact = false,
}) => (
  <MessageState
    tone="error"
    icon="cloud-off"
    title={title}
    message={message}
    actionLabel={onRetry ? retryLabel : undefined}
    onAction={onRetry}
    compact={compact}
  />
);

export const EmptyState: React.FC<{
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}> = ({ icon = 'inbox', title, message, actionLabel, onAction, compact = false }) => (
  <MessageState
    icon={icon}
    title={title}
    message={message}
    actionLabel={actionLabel}
    onAction={onAction}
    compact={compact}
  />
);

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  roomy: {
    paddingVertical: 40,
  },
  compact: {
    paddingVertical: 16,
  },
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSoft,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  compactCard: {
    paddingVertical: 20,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    borderRadius: 999,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    shadowColor: Colors.shadowButton,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
});
