import React from 'react';
import { Image, Text, View } from 'react-native';

interface BrandMarkProps {
  badge: string;
}

/** Warm cream brand lockup shared by the auth screens. */
export const BrandMark: React.FC<BrandMarkProps> = ({ badge }) => (
  <View className="items-center mb-6">
    <View
      className="w-14 h-14 rounded-2xl bg-palePeach border border-[#f2ded3] items-center justify-center shadow-sm overflow-hidden mb-3"
      style={{ width: 56, height: 56 }}
    >
      <Image
        source={require('../../../assets/logo.png')}
        className="w-10 h-10"
        style={{ width: 40, height: 40 }}
        resizeMode="contain"
      />
    </View>
    <Text className="font-manrope-extrabold text-2xl text-textPrimary tracking-tight">
      Vidya Learning
    </Text>
    <View className="mt-1 bg-palePeach px-2.5 py-0.5 rounded-full border border-primaryLight">
      <Text className="font-manrope-extrabold text-[10px] text-primary tracking-widest uppercase">
        {badge}
      </Text>
    </View>
  </View>
);

export default BrandMark;
