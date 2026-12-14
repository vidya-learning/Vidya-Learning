import React, { useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../../constants/colors';
import type { AttendanceRecord } from '../../services/attendanceService';

interface Props {
  month: string;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  canGoNext: boolean;
  records: AttendanceRecord[];
}

interface DayCell {
  day: number;
  date: string;
  isSunday: boolean;
  record: AttendanceRecord | null;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const formatNiceDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const sessionText = (val: boolean | null) => {
  if (val === true) return 'Present';
  if (val === false) return 'Absent';
  return 'Not marked';
};

export const AttendanceStreakGraph: React.FC<Props> = ({
  month,
  onPrevMonth,
  onNextMonth,
  canGoNext,
  records,
}) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const recordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of records) map.set(r.date, r);
    return map;
  }, [records]);

  const { monthLabel, rows, todayIso } = useMemo(() => {
    const [yearStr, monthStr] = month.split('-');
    const year = Number(yearStr);
    const mon = Number(monthStr);
    const firstDay = new Date(Date.UTC(year, mon - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
    const startOffset = firstDay.getUTCDay();
    const label = firstDay
      .toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
      .toUpperCase();
    const today = new Date().toISOString().slice(0, 10);

    const flat: (DayCell | null)[] = [];
    for (let i = 0; i < startOffset; i++) flat.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${yearStr}-${monthStr}-${String(day).padStart(2, '0')}`;
      const weekday = (startOffset + day - 1) % 7;
      flat.push({
        day,
        date: iso,
        isSunday: weekday === 0,
        record: recordMap.get(iso) || null,
      });
    }
    while (flat.length % 7 !== 0) flat.push(null);

    const weekRows: (DayCell | null)[][] = [];
    for (let i = 0; i < flat.length; i += 7) {
      weekRows.push(flat.slice(i, i + 7));
    }
    return { monthLabel: label, rows: weekRows, todayIso: today };
  }, [month, recordMap]);

  const activeDate =
    selectedDate && selectedDate.startsWith(month)
      ? selectedDate
      : records.length > 0
        ? records[records.length - 1].date
        : todayIso.startsWith(month)
          ? todayIso
          : `${month}-01`;
  const activeRecord = recordMap.get(activeDate) || null;

  return (
    <View>
      <View
        className="bg-white rounded-[22px] p-4"
        style={{ borderWidth: 2, borderColor: '#F0B429' }}
      >
        <View className="flex-row items-center justify-between mb-3">
          <TouchableOpacity
            onPress={onPrevMonth}
            activeOpacity={0.75}
            className="w-8 h-8 rounded-lg border border-border bg-surfaceSoft items-center justify-center"
            accessibilityLabel="Previous month"
          >
            <MaterialIcons name="chevron-left" size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text
            className="font-manrope-extrabold text-base tracking-widest"
            style={{ color: '#E6A817' }}
          >
            {monthLabel}
          </Text>
          <TouchableOpacity
            onPress={onNextMonth}
            disabled={!canGoNext}
            activeOpacity={0.75}
            className="w-8 h-8 rounded-lg border border-border bg-surfaceSoft items-center justify-center"
            style={{ opacity: canGoNext ? 1 : 0.35 }}
            accessibilityLabel="Next month"
          >
            <MaterialIcons name="chevron-right" size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <View className="flex-row mb-2">
          {WEEKDAYS.map((day, idx) => (
            <View key={idx} className="flex-1 items-center">
              <Text
                className="font-manrope-extrabold text-xs"
                style={{ color: idx === 0 ? '#DC2626' : Colors.textPrimary }}
              >
                {day}
              </Text>
            </View>
          ))}
        </View>

        <View style={{ height: 1.5, backgroundColor: '#C7BDB7', marginBottom: 10 }} />

        <View style={{ gap: 6 }}>
          {rows.map((week, wIdx) => (
            <View key={wIdx} className="flex-row" style={{ gap: 6 }}>
              {week.map((cell, cIdx) => {
                if (!cell) {
                  return <View key={`empty-${wIdx}-${cIdx}`} className="flex-1" style={{ height: 36 }} />;
                }
                const status = cell.record?.status;
                const isSelected = cell.date === activeDate;
                const isToday = cell.date === todayIso;
                const bg =
                  status === 'present'
                    ? '#24845D'
                    : status === 'half_day'
                      ? '#FACC15'
                      : status === 'absent'
                        ? '#DC2626'
                        : isToday
                          ? Colors.palePeach
                          : 'transparent';
                const textColor =
                  status === 'present' || status === 'absent'
                    ? '#FFFFFF'
                    : status === 'half_day'
                      ? '#3A2D29'
                      : cell.isSunday
                        ? '#DC2626'
                        : Colors.textPrimary;

                return (
                  <TouchableOpacity
                    key={cell.date}
                    onPress={() => setSelectedDate(cell.date)}
                    activeOpacity={0.75}
                    className="flex-1 items-center justify-center rounded-xl"
                    style={{
                      height: 36,
                      backgroundColor: bg,
                      borderWidth: isSelected ? 2 : isToday && !status ? 1.5 : 0,
                      borderColor: isSelected ? Colors.textPrimary : Colors.primary,
                    }}
                  >
                    <Text className="font-manrope-extrabold text-xs" style={{ color: textColor }}>
                      {cell.day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <View className="mt-4 pt-3 border-t border-border">
        <Text className="font-manrope-extrabold text-xs text-textPrimary">
          {formatNiceDate(activeDate)}
        </Text>
        {activeRecord ? (
          <View className="flex-row items-center justify-between mt-1.5">
            <Text className="font-manrope-medium text-[11px] text-textSecondary">
              Morning: {sessionText(activeRecord.morning)} · Afternoon:{' '}
              {sessionText(activeRecord.afternoon)}
            </Text>
            <View
              className="px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor:
                  activeRecord.status === 'present'
                    ? Colors.successBg
                    : activeRecord.status === 'half_day'
                      ? '#FEF3C7'
                      : Colors.errorBg,
              }}
            >
              <Text
                className="font-manrope-bold text-[10px]"
                style={{
                  color:
                    activeRecord.status === 'present'
                      ? Colors.success
                      : activeRecord.status === 'half_day'
                        ? '#B45309'
                        : Colors.error,
                }}
              >
                {activeRecord.status === 'present'
                  ? 'Present (1)'
                  : activeRecord.status === 'half_day'
                    ? 'Half Day (0.5)'
                    : 'Absent (0)'}
              </Text>
            </View>
          </View>
        ) : (
          <Text className="font-manrope-medium text-[11px] text-textMuted mt-1">
            No attendance recorded for this date
          </Text>
        )}

        <View className="flex-row flex-wrap mt-3" style={{ gap: 12 }}>
          {[
            { label: 'Present (1)', color: '#24845D' },
            { label: 'Half Day (0.5)', color: '#FACC15' },
            { label: 'Absent (0)', color: '#DC2626' },
          ].map((item) => (
            <View key={item.label} className="flex-row items-center" style={{ gap: 5 }}>
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2.5,
                  backgroundColor: item.color,
                }}
              />
              <Text className="font-manrope-medium text-[10px] text-textSecondary">
                {item.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
};
