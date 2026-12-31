import React from 'react';
import { Text, View } from 'react-native';
import Colors from '../constants/colors';
import type { TrendPoint } from '../../backend/api/managementClient';

type Props = {
  title: string;
  subtitle: string;
  points: TrendPoint[];
};

const CHART_HEIGHT = 110;

export const TrendChart: React.FC<Props> = ({ title, subtitle, points }) => {
  const max = Math.max(1, ...points.map((point) => point.total));

  return (
    <View className="rounded-2xl border border-border bg-white p-4 mb-4">
      <View className="flex-row items-start justify-between mb-1">
        <View className="flex-1 pr-2">
          <Text className="font-manrope-extrabold text-sm text-textPrimary">{title}</Text>
          <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">{subtitle}</Text>
        </View>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <View className="flex-row items-center">
            <View className="w-2 h-2 rounded-full" style={{ backgroundColor: Colors.primary }} />
            <Text className="font-manrope-medium text-[9px] text-textMuted ml-1">Students</Text>
          </View>
          <View className="flex-row items-center">
            <View className="w-2 h-2 rounded-full" style={{ backgroundColor: Colors.accentGold }} />
            <Text className="font-manrope-medium text-[9px] text-textMuted ml-1">Faculty</Text>
          </View>
        </View>
      </View>
      <View className="flex-row items-end justify-between mt-3" style={{ height: CHART_HEIGHT + 24 }}>
        {points.map((point) => {
          const barHeight = Math.round((point.total / max) * CHART_HEIGHT);
          const studentHeight = point.total ? Math.max(3, Math.round((point.students / max) * CHART_HEIGHT)) : 0;
          const teacherHeight = point.total ? Math.max(2, barHeight - studentHeight) : 0;
          return (
            <View key={point.key} className="flex-1 items-center justify-end" style={{ paddingHorizontal: 2 }}>
              <Text className="font-manrope-bold text-[9px] text-textSecondary mb-1">
                {point.total > 0 ? String(point.total) : ''}
              </Text>
              <View className="w-full items-center justify-end" style={{ height: CHART_HEIGHT }}>
                {point.total > 0 ? (
                  <View className="w-full max-w-[26px] rounded-t-md overflow-hidden" style={{ height: Math.max(4, barHeight) }}>
                    <View style={{ height: teacherHeight, backgroundColor: Colors.accentGold }} />
                    <View style={{ height: studentHeight, backgroundColor: Colors.primary }} />
                  </View>
                ) : (
                  <View className="w-full max-w-[26px] rounded-t-md" style={{ height: 3, backgroundColor: Colors.border }} />
                )}
              </View>
              <Text className="font-manrope-semibold text-[9px] text-textMuted mt-1.5" numberOfLines={1}>
                {point.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default TrendChart;
