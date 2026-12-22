import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { translate } from '../../i18n';

interface OfflineBannerProps {
  onRetry?: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({ onRetry }) => {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const update = () => setOnline(window.navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  if (online) return null;

  return (
    <View
      className="mx-5 mt-3 rounded-xl border border-[#efd39a] bg-[#fff3d9] px-3 py-2.5 flex-row items-center justify-between"
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
    >
      <Text className="font-manrope-bold text-[11px] text-[#8a5a15] flex-1">
        {translate('en', 'offline')}
      </Text>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Retry connection"
          hitSlop={8}
        >
          <Text className="font-manrope-extrabold text-[11px] text-[#8a5a15]">
            {translate('en', 'retry')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};
