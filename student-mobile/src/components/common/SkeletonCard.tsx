import React from 'react';
import { View } from 'react-native';

export const SkeletonCard: React.FC = () => (
  <View
    className="rounded-[20px] border border-border bg-surfaceSoft p-5 gap-3"
    accessibilityLabel="Loading content"
    accessibilityRole="progressbar"
  >
    <View className="h-4 w-3/5 rounded-full bg-border" />
    <View className="h-3 w-full rounded-full bg-border/70" />
    <View className="h-3 w-2/5 rounded-full bg-border/70" />
    <View className="h-2 w-full rounded-full bg-border/70 mt-2" />
  </View>
);
