import React from 'react';
import { View, Text, Pressable, Image, Platform, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppSelector } from '../../store';
import Colors from '../../constants/colors';
import { BackButton } from './BackButton';
import {
  getCurrentRouteName,
  goBackOr,
  navigateToTabRoot,
  type AppNavigationLike,
} from '../../navigation/navigateTo';
import type { TabRootScreen } from '../../navigation/routes';

interface HeaderBarProps {
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  showBack?: boolean;
  onBackPress?: () => void;
  /** Where to land if there is no screen to go back to (deep link / web refresh). */
  backFallback?: TabRootScreen;
  showBookmark?: boolean;
  isBookmarked?: boolean;
  onBookmarkPress?: () => void;
  onProfilePress?: () => void;
  onNotificationPress?: () => void;
  rightAction?: React.ReactNode;
  navigation?: any;
}

const HeaderIconButton: React.FC<{
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
  badge?: string;
  tinted?: boolean;
  size?: 'md' | 'sm';
}> = ({ icon, onPress, accessibilityLabel, badge, tinted = false, size = 'md' }) => {
  const dimension = size === 'sm' ? 36 : 40;
  const iconSize = size === 'sm' ? 19 : 20;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          opacity: pressed ? 0.78 : 1,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        },
        tinted ? styles.iconButtonTinted : styles.iconButtonPlain,
      ]}
    >
      <MaterialIcons name={icon} size={iconSize} color={Colors.textPrimary} />
      {badge ? (
        <View className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-error items-center justify-center border-2 border-white">
          <Text className="font-manrope-extrabold text-[9px] text-white">{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
};

const HeaderBarComponent: React.FC<HeaderBarProps> = ({
  title,
  eyebrow,
  subtitle,
  showBack = false,
  onBackPress,
  backFallback = 'Home',
  showBookmark = false,
  isBookmarked = false,
  onBookmarkPress,
  onProfilePress,
  onNotificationPress,
  rightAction,
  navigation: propNavigation,
}) => {
  const insets = useSafeAreaInsets();
  const hookNavigation = useNavigation<any>();
  const navigation = (propNavigation || hookNavigation) as AppNavigationLike & {
    navigate: (name: string, params?: any) => void;
  };
  const avatarUrl = useAppSelector((state) => state.student.profile?.avatarUrl);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);
  const activeRoute = getCurrentRouteName(navigation);

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
      return;
    }
    goBackOr(navigation, backFallback);
  };

  const handleNotificationPress = () => {
    if (onNotificationPress) {
      onNotificationPress();
      return;
    }
    if (activeRoute === 'Notifications') return;
    navigation.navigate('Notifications');
  };

  const handleProfilePress = () => {
    if (onProfilePress) {
      onProfilePress();
      return;
    }
    if (activeRoute === 'Profile') return;
    navigateToTabRoot(navigation, 'Profile');
  };

  const handleHomePress = () => {
    navigateToTabRoot(navigation, 'Home');
  };

  const badgeText = unreadCount > 9 ? '9+' : unreadCount > 0 ? String(unreadCount) : undefined;
  const overline = subtitle || eyebrow;

  const notificationButton = (
    <HeaderIconButton
      icon="notifications-none"
      onPress={handleNotificationPress}
      accessibilityLabel={
        unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
      }
      badge={badgeText}
      size={showBack ? 'sm' : 'md'}
    />
  );

  const profileButton = (
    <Pressable
      onPress={handleProfilePress}
      accessibilityRole="button"
      accessibilityLabel={
        activeRoute === 'Profile' ? 'Student profile' : 'Open student profile'
      }
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={({ pressed }) => [
        styles.avatarButton,
        showBack ? styles.avatarButtonSm : undefined,
        { opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] },
      ]}
    >
      <Image
        source={
          avatarUrl ? { uri: avatarUrl } : require('../../../assets/app-images/avatar.png')
        }
        style={
          showBack
            ? { width: 29, height: 29, borderRadius: 15 }
            : { width: 32, height: 32, borderRadius: 16 }
        }
      />
    </Pressable>
  );

  return (
    <View
      className="bg-white z-10 border-b border-border"
      style={{ paddingTop: insets.top }}
    >
      {showBack ? (
        <View className="h-[60px] px-4 flex-row items-center" style={{ gap: 12 }}>
          <BackButton onPress={handleBack} />

          <View style={styles.titleBlock}>
            {overline ? (
              <Text
                className="font-manrope-extrabold text-[10px] text-primary tracking-wider uppercase"
                numberOfLines={1}
              >
                {overline}
              </Text>
            ) : null}
            {title ? (
              <Text
                className="font-manrope-extrabold text-[17px] text-textPrimary tracking-tight"
                numberOfLines={1}
              >
                {title}
              </Text>
            ) : null}
          </View>

          <View className="flex-row items-center" style={{ gap: 8 }}>
            {showBookmark ? (
              <HeaderIconButton
                icon={isBookmarked ? 'bookmark' : 'bookmark-border'}
                onPress={onBookmarkPress || (() => {})}
                accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                tinted={isBookmarked}
                size="sm"
              />
            ) : null}
            {rightAction}
            {notificationButton}
            {profileButton}
          </View>
        </View>
      ) : (
        <View className="h-16 px-4 flex-row items-center justify-between">
          <Pressable
            className="flex-row items-center"
            style={({ pressed }) => [
              styles.brandBlock,
              { opacity: pressed ? 0.78 : 1 },
            ]}
            onPress={handleHomePress}
            accessibilityRole="button"
            accessibilityLabel="Go to Home"
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 8 }}
          >
            <View style={styles.logoBox}>
              <Image
                source={require('../../../assets/app-images/logo.png')}
                style={{ width: 28, height: 28 }}
                resizeMode="contain"
              />
            </View>
            <View style={styles.brandText}>
              <Text
                className="font-manrope-extrabold text-base text-textPrimary tracking-tight"
                numberOfLines={1}
              >
                Vidya Learning
              </Text>
              <Text
                className="font-manrope-medium text-[10px] text-textMuted -mt-0.5"
                numberOfLines={1}
              >
                AP SCERT Division
              </Text>
            </View>
          </Pressable>

          <View className="flex-row items-center" style={{ gap: 8 }}>
            {rightAction}
            {notificationButton}
            {profileButton}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  titleBlock: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  brandText: {
    flexShrink: 1,
    minWidth: 0,
  },
  logoBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.palePeach,
    borderWidth: 1,
    borderColor: '#f2ded3',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.shadowCard,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 3,
    elevation: 2,
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPlain: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconButtonTinted: {
    backgroundColor: Colors.palePeach,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  avatarButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...Platform.select({
      web: { cursor: 'pointer' },
      default: {},
    }),
  },
  avatarButtonSm: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
});

export const HeaderBar = React.memo(HeaderBarComponent);
