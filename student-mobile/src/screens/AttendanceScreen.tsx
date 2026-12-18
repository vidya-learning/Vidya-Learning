import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';
import { HeaderBar } from '../components/navigation';
import { EmptyState, ErrorState, LoadingState } from '../components/common';
import { AttendanceStreakGraph } from '../components/attendance/AttendanceStreakGraph';
import {
  attendanceService,
  type AttendanceRecord,
  type AttendanceSummary,
} from '../services/attendanceService';
import { getApiErrorMessage } from '../services/apiClient';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Attendance'>;

const EMPTY_SUMMARY: AttendanceSummary = {
  totalDays: 0,
  presentDays: 0,
  halfDays: 0,
  absentDays: 0,
  attendanceUnits: 0,
  attendancePercent: 0,
  currentStreak: 0,
  bestStreak: 0,
};

const currentMonthStr = () => new Date().toISOString().slice(0, 7);

const shiftMonth = (monthStr: string, delta: number) => {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const formatDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
};

const sessionLabel = (val: boolean | null) => {
  if (val === true) return 'P';
  if (val === false) return 'A';
  return '—';
};

export const AttendanceScreen: React.FC<Props> = () => {
  const [month, setMonth] = useState(currentMonthStr);
  const [summary, setSummary] = useState<AttendanceSummary>(EMPTY_SUMMARY);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    attendanceService
      .getMyAttendance(month)
      .then((data) => {
        if (!active) return;
        setError(null);
        setSummary(data.summary);
        setRecords(data.records);
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Could not load attendance.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, reloadKey]);

  const refresh = useCallback(async () => {
    try {
      const data = await attendanceService.getMyAttendance(month);
      setError(null);
      setSummary(data.summary);
      setRecords(data.records);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load attendance.'));
    } finally {
      setRefreshing(false);
    }
  }, [month]);

  const canGoNext = month < currentMonthStr();

  const changeMonth = (delta: number) => {
    if (delta > 0 && !canGoNext) return;
    setLoading(true);
    setMonth((m) => shiftMonth(m, delta));
  };

  const retry = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const recent = [...records].reverse().slice(0, 14);

  return (
    <View className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />
      <HeaderBar
        showBack
        backFallback="Home"
        eyebrow="Monthly Attendance"
        title="Attendance Calendar"
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 40,
          gap: 16,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void refresh();
            }}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <LoadingState message="Loading attendance…" />
        ) : error && records.length === 0 ? (
          <ErrorState
            title="Could not load attendance"
            message={error}
            onRetry={retry}
          />
        ) : (
          <>
            {error ? (
              <View className="flex-row items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                <MaterialIcons name="cloud-off" size={16} color={Colors.error} />
                <Text className="font-manrope-medium text-[11px] text-red-700 flex-1">
                  {error}
                </Text>
              </View>
            ) : null}

            <View className="rounded-[22px] bg-primaryDark p-5">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="font-manrope-semibold text-[10px] text-primaryLight tracking-widest uppercase">
                    Month Attendance
                  </Text>
                  <Text className="font-manrope-extrabold text-3xl text-white mt-1">
                    {summary.attendancePercent}%
                  </Text>
                  <Text className="font-manrope-medium text-xs text-primaryLight mt-1">
                    {summary.attendanceUnits} / {summary.totalDays} days · Streak: {summary.currentStreak}d
                  </Text>
                </View>
                <View className="w-12 h-12 rounded-2xl bg-white/15 items-center justify-center">
                  <MaterialIcons name="event-available" size={24} color="#FFFFFF" />
                </View>
              </View>
            </View>

            <View className="flex-row" style={{ gap: 8 }}>
              <View className="flex-1 rounded-2xl border border-border bg-successBg p-3 items-center">
                <Text className="font-manrope-extrabold text-lg text-success">
                  {summary.presentDays}
                </Text>
                <Text className="font-manrope-bold text-[10px] text-textSecondary mt-0.5">
                  Present (1)
                </Text>
              </View>
              <View
                className="flex-1 rounded-2xl border border-border p-3 items-center"
                style={{ backgroundColor: '#FEF3C7' }}
              >
                <Text className="font-manrope-extrabold text-lg" style={{ color: '#B45309' }}>
                  {summary.halfDays}
                </Text>
                <Text className="font-manrope-bold text-[10px] text-textSecondary mt-0.5">
                  Half Day (0.5)
                </Text>
              </View>
              <View className="flex-1 rounded-2xl border border-border bg-errorBg p-3 items-center">
                <Text className="font-manrope-extrabold text-lg text-error">
                  {summary.absentDays}
                </Text>
                <Text className="font-manrope-bold text-[10px] text-textSecondary mt-0.5">
                  Absent (0)
                </Text>
              </View>
            </View>

            <View className="rounded-[20px] border border-border bg-white p-4">
              <AttendanceStreakGraph
                month={month}
                onPrevMonth={() => changeMonth(-1)}
                onNextMonth={() => canGoNext && changeMonth(1)}
                canGoNext={canGoNext}
                records={records}
              />
            </View>

            <View className="rounded-[20px] border border-border bg-white p-4">
              <Text className="font-manrope-extrabold text-base text-textPrimary mb-3">
                Month Log
              </Text>
              {recent.length === 0 ? (
                <EmptyState
                  compact
                  icon="event-busy"
                  title="No attendance this month"
                  message="Attendance entries will appear here once your school marks them."
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {recent.map((row) => (
                    <View
                      key={row.date}
                      className="flex-row items-center justify-between py-2 border-b border-border/60"
                    >
                      <View className="flex-1 pr-2">
                        <Text className="font-manrope-bold text-xs text-textPrimary">
                          {formatDate(row.date)}
                        </Text>
                        <Text className="font-manrope-medium text-[11px] text-textMuted mt-0.5">
                          Morning: {sessionLabel(row.morning)} · Afternoon: {sessionLabel(row.afternoon)}
                        </Text>
                      </View>
                      <View
                        className="px-2.5 py-1 rounded-full"
                        style={{
                          backgroundColor:
                            row.status === 'present'
                              ? Colors.successBg
                              : row.status === 'half_day'
                                ? '#FEF3C7'
                                : Colors.errorBg,
                        }}
                      >
                        <Text
                          className="font-manrope-bold text-[10px]"
                          style={{
                            color:
                              row.status === 'present'
                                ? Colors.success
                                : row.status === 'half_day'
                                  ? '#B45309'
                                  : Colors.error,
                          }}
                        >
                          {row.status === 'present'
                            ? 'Present (1)'
                            : row.status === 'half_day'
                              ? 'Half Day (0.5)'
                              : 'Absent (0)'}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
};
