import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { attendanceApi, getApiErrorMessage } from '../../backend/api/apiClient';
import type {
  AttendanceClassItem,
  AttendanceRosterStudent,
  AttendanceSession,
} from '../../backend/types/attendance';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Attendance'>;

const SECTIONS = ['ALL', 'A', 'B', 'C', 'D'] as const;

const todayStr = () => new Date().toISOString().slice(0, 10);

const shiftDate = (dateStr: string, delta: number): string => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};

const formatDateLabel = (dateStr: string): string => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const statusBadge = (morning: boolean | null, afternoon: boolean | null) => {
  if (morning === null && afternoon === null) {
    return { label: 'Not Marked', bg: '#F3EDE9', text: Colors.textSecondary };
  }
  const count = (morning === true ? 1 : 0) + (afternoon === true ? 1 : 0);
  if (count === 2) {
    return { label: 'Present (1)', bg: Colors.successBg, text: Colors.success };
  }
  if (count === 1) {
    return { label: 'Half Day (0.5)', bg: '#FEF3C7', text: '#B45309' };
  }
  return { label: 'Absent (0)', bg: Colors.errorBg, text: Colors.error };
};

export const AttendanceUploadScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [classes, setClasses] = useState<AttendanceClassItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('class-8');
  const [section, setSection] = useState<string>('ALL');
  const [date, setDate] = useState(todayStr());
  const [session, setSession] = useState<AttendanceSession>(() =>
    new Date().getHours() < 12 ? 'morning' : 'afternoon'
  );
  const [students, setStudents] = useState<AttendanceRosterStudent[]>([]);
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    attendanceApi
      .getClasses()
      .then((list) => {
        if (!active) return;
        setClasses(list);
        if (list.length > 0) {
          setSelectedClassId((prev) => (list.some((c) => c.id === prev) ? prev : list[0].id));
        }
      })
      .catch((err) => {
        if (active) setFeedback({ type: 'err', text: getApiErrorMessage(err) });
      })
      .finally(() => {
        if (active) setLoadingClasses(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedClassId) return;
    let active = true;
    attendanceApi
      .getRoster(selectedClassId, date, section)
      .then((data) => {
        if (!active) return;
        setFeedback(null);
        setStudents(data.students);
        const nextMarks: Record<string, boolean> = {};
        for (const st of data.students) {
          const currentVal = session === 'morning' ? st.morning : st.afternoon;
          nextMarks[st.studentId] = currentVal ?? true;
        }
        setMarks(nextMarks);
      })
      .catch((err) => {
        if (active) setFeedback({ type: 'err', text: getApiErrorMessage(err) });
      })
      .finally(() => {
        if (active) setLoadingRoster(false);
      });
    return () => {
      active = false;
    };
  }, [selectedClassId, date, section, session]);

  const selectClass = (classId: string) => {
    if (classId === selectedClassId) return;
    setLoadingRoster(true);
    setFeedback(null);
    setSelectedClassId(classId);
  };

  const selectSection = (sec: string) => {
    if (sec === section) return;
    setLoadingRoster(true);
    setFeedback(null);
    setSection(sec);
  };

  const updateDate = (nextDate: string) => {
    if (nextDate === date) return;
    setLoadingRoster(true);
    setFeedback(null);
    setDate(nextDate);
  };

  const selectSession = (nextSession: AttendanceSession) => {
    if (nextSession === session) return;
    setLoadingRoster(true);
    setFeedback(null);
    setSession(nextSession);
  };

  const setAll = (present: boolean) => {
    const next: Record<string, boolean> = {};
    for (const st of students) next[st.studentId] = present;
    setMarks(next);
    setFeedback(null);
  };

  const toggleStudent = (studentId: string, present: boolean) => {
    setMarks((prev) => ({ ...prev, [studentId]: present }));
    setFeedback(null);
  };

  const presentCount = useMemo(
    () => students.filter((st) => marks[st.studentId] !== false).length,
    [students, marks]
  );

  const handleSave = async () => {
    if (saving || students.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await attendanceApi.markAttendance({
        classId: selectedClassId,
        date,
        session,
        entries: students.map((st) => ({
          studentId: st.studentId,
          present: marks[st.studentId] ?? true,
        })),
      });
      const updated = section === 'ALL'
        ? res.students
        : res.students.filter((st) => (st.section || '').toUpperCase() === section);
      setStudents(updated);
      setFeedback({
        type: 'ok',
        text: `${session === 'morning' ? 'Morning' : 'Afternoon'} attendance saved for ${res.updatedCount} student(s).`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 18),
          paddingBottom: Math.max(insets.bottom, 28),
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between mb-4">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            activeOpacity={0.75}
            className="w-10 h-10 rounded-xl border border-border bg-white items-center justify-center"
          >
            <MaterialIcons name="arrow-back" size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
          <View className="flex-1 ml-3">
            <Text className="font-manrope-extrabold text-[10px] text-primary tracking-widest uppercase">
              Daily Attendance
            </Text>
            <Text className="font-manrope-extrabold text-xl text-textPrimary">
              Upload Class Attendance
            </Text>
          </View>
        </View>

        <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-4">
          <Text className="font-manrope-bold text-xs text-textSecondary mb-2">
            Select Class
          </Text>
          {loadingClasses ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
              <View className="flex-row" style={{ gap: 8 }}>
                {classes.map((cls) => {
                  const active = cls.id === selectedClassId;
                  return (
                    <TouchableOpacity
                      key={cls.id}
                      onPress={() => selectClass(cls.id)}
                      activeOpacity={0.8}
                      className={`px-3.5 py-2 rounded-xl border ${
                        active ? 'bg-primary border-primary' : 'bg-white border-border'
                      }`}
                    >
                      <Text
                        className={`font-manrope-bold text-xs ${
                          active ? 'text-white' : 'text-textPrimary'
                        }`}
                      >
                        {cls.title} ({cls.studentCount})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}

          <Text className="font-manrope-bold text-xs text-textSecondary mb-2">
            Section
          </Text>
          <View className="flex-row flex-wrap mb-3" style={{ gap: 8 }}>
            {SECTIONS.map((sec) => {
              const active = sec === section;
              return (
                <TouchableOpacity
                  key={sec}
                  onPress={() => selectSection(sec)}
                  activeOpacity={0.8}
                  className={`px-3 py-1.5 rounded-lg border ${
                    active ? 'bg-palePeach border-primary' : 'bg-white border-border'
                  }`}
                >
                  <Text
                    className={`font-manrope-bold text-xs ${
                      active ? 'text-primary' : 'text-textSecondary'
                    }`}
                  >
                    {sec === 'ALL' ? 'All' : `Sec ${sec}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text className="font-manrope-bold text-xs text-textSecondary mb-2">
            Date
          </Text>
          <View className="flex-row items-center justify-between bg-white border border-border rounded-xl px-2 py-1.5 mb-3">
            <TouchableOpacity
              onPress={() => updateDate(shiftDate(date, -1))}
              className="w-9 h-9 rounded-lg bg-surfaceSoft items-center justify-center"
            >
              <MaterialIcons name="chevron-left" size={20} color={Colors.textPrimary} />
            </TouchableOpacity>
            <View className="items-center">
              <Text className="font-manrope-bold text-xs text-textPrimary">
                {formatDateLabel(date)}
              </Text>
              <Text className="font-manrope-medium text-[10px] text-textMuted">{date}</Text>
            </View>
            <View className="flex-row items-center" style={{ gap: 6 }}>
              {date !== todayStr() ? (
                <TouchableOpacity
                  onPress={() => updateDate(todayStr())}
                  className="px-2.5 py-1.5 rounded-lg bg-palePeach"
                >
                  <Text className="font-manrope-bold text-[10px] text-primary">Today</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => updateDate(shiftDate(date, 1))}
                disabled={date >= todayStr()}
                className="w-9 h-9 rounded-lg bg-surfaceSoft items-center justify-center"
                style={{ opacity: date >= todayStr() ? 0.4 : 1 }}
              >
                <MaterialIcons name="chevron-right" size={20} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          <Text className="font-manrope-bold text-xs text-textSecondary mb-2">
            Session (1st Period Only)
          </Text>
          <View className="flex-row" style={{ gap: 8 }}>
            {(['morning', 'afternoon'] as const).map((item) => {
              const active = session === item;
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => selectSession(item)}
                  activeOpacity={0.85}
                  className={`flex-1 py-2.5 rounded-xl border items-center flex-row justify-center ${
                    active ? 'bg-primaryDark border-primaryDark' : 'bg-white border-border'
                  }`}
                  style={{ gap: 6 }}
                >
                  <MaterialIcons
                    name={item === 'morning' ? 'wb-sunny' : 'wb-twilight'}
                    size={16}
                    color={active ? '#FFFFFF' : Colors.textSecondary}
                  />
                  <Text
                    className={`font-manrope-bold text-xs ${
                      active ? 'text-white' : 'text-textPrimary'
                    }`}
                  >
                    {item === 'morning' ? 'Morning (1st)' : 'Afternoon (1st)'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {feedback ? (
          <View
            className={`mb-4 p-3 rounded-xl border flex-row items-center ${
              feedback.type === 'ok'
                ? 'bg-successBg border-success/30'
                : 'bg-red-50 border-red-200'
            }`}
            style={{ gap: 8 }}
          >
            <MaterialIcons
              name={feedback.type === 'ok' ? 'check-circle' : 'error-outline'}
              size={18}
              color={feedback.type === 'ok' ? Colors.success : '#DC2626'}
            />
            <Text
              className={`font-manrope-semibold text-xs flex-1 ${
                feedback.type === 'ok' ? 'text-success' : 'text-red-700'
              }`}
            >
              {feedback.text}
            </Text>
          </View>
        ) : null}

        <View className="flex-row items-center justify-between mb-3">
          <Text className="font-manrope-bold text-sm text-textPrimary">
            Students ({presentCount}/{students.length} present)
          </Text>
          <View className="flex-row" style={{ gap: 6 }}>
            <TouchableOpacity
              onPress={() => setAll(true)}
              className="px-2.5 py-1.5 rounded-lg bg-successBg border border-success/30"
            >
              <Text className="font-manrope-bold text-[11px] text-success">All Present</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setAll(false)}
              className="px-2.5 py-1.5 rounded-lg bg-errorBg border border-error/30"
            >
              <Text className="font-manrope-bold text-[11px] text-error">All Absent</Text>
            </TouchableOpacity>
          </View>
        </View>

        {loadingRoster ? (
          <View className="py-12 items-center">
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text className="font-manrope-medium text-xs text-textMuted mt-2">
              Loading class roster…
            </Text>
          </View>
        ) : students.length === 0 ? (
          <View className="rounded-2xl border border-border bg-surfaceSoft p-6 items-center">
            <MaterialIcons name="groups" size={28} color={Colors.textMuted} />
            <Text className="font-manrope-bold text-sm text-textPrimary mt-2">
              No students found
            </Text>
            <Text className="font-manrope-medium text-xs text-textSecondary mt-1 text-center">
              No students are enrolled in this class/section filter.
            </Text>
          </View>
        ) : (
          <View className="mb-5" style={{ gap: 10 }}>
            {students.map((st) => {
              const isPresent = marks[st.studentId] ?? true;
              const previewMorning = session === 'morning' ? isPresent : st.morning;
              const previewAfternoon = session === 'afternoon' ? isPresent : st.afternoon;
              const badge = statusBadge(previewMorning, previewAfternoon);
              return (
                <View
                  key={st.studentId}
                  className="rounded-2xl border border-border bg-white p-3.5"
                >
                  <View className="flex-row items-center justify-between mb-2.5">
                    <View className="flex-1 pr-2">
                      <Text className="font-manrope-bold text-sm text-textPrimary">
                        {st.name}
                      </Text>
                      <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                        {st.rollNumber ? `Roll ${st.rollNumber}` : 'No Roll'}
                        {st.section ? ` · Sec ${st.section}` : ''}
                        {st.schoolName ? ` · ${st.schoolName}` : ''}
                      </Text>
                    </View>
                    <View
                      className="px-2.5 py-1 rounded-full"
                      style={{ backgroundColor: badge.bg }}
                    >
                      <Text
                        className="font-manrope-bold text-[10px]"
                        style={{ color: badge.text }}
                      >
                        {badge.label}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between pt-2 border-t border-border/70">
                    <Text className="font-manrope-medium text-[11px] text-textMuted">
                      M: {previewMorning === null ? '—' : previewMorning ? 'P' : 'A'} · A:{' '}
                      {previewAfternoon === null ? '—' : previewAfternoon ? 'P' : 'A'}
                    </Text>
                    <View className="flex-row" style={{ gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => toggleStudent(st.studentId, true)}
                        activeOpacity={0.8}
                        className={`px-3.5 py-1.5 rounded-xl border ${
                          isPresent
                            ? 'bg-success border-success'
                            : 'bg-white border-border'
                        }`}
                      >
                        <Text
                          className={`font-manrope-bold text-xs ${
                            isPresent ? 'text-white' : 'text-textSecondary'
                          }`}
                        >
                          Present
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => toggleStudent(st.studentId, false)}
                        activeOpacity={0.8}
                        className={`px-3.5 py-1.5 rounded-xl border ${
                          !isPresent
                            ? 'bg-error border-error'
                            : 'bg-white border-border'
                        }`}
                      >
                        <Text
                          className={`font-manrope-bold text-xs ${
                            !isPresent ? 'text-white' : 'text-textSecondary'
                          }`}
                        >
                          Absent
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <TouchableOpacity
          onPress={() => void handleSave()}
          disabled={saving || students.length === 0}
          activeOpacity={0.85}
          className="h-12 rounded-xl bg-primary items-center justify-center flex-row"
          style={{ opacity: saving || students.length === 0 ? 0.6 : 1, gap: 8 }}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <MaterialIcons name="cloud-upload" size={18} color="#FFFFFF" />
              <Text className="font-manrope-bold text-sm text-white">
                Upload {session === 'morning' ? 'Morning' : 'Afternoon'} Attendance
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

export default AttendanceUploadScreen;
