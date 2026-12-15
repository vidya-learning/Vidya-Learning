import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  getApiErrorMessage,
  staffCurriculumApi,
  tasksApi,
} from '../../backend/api/apiClient';
import { FormField } from '../components/FormField';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';
import type {
  ClassOption,
  FacultyTask,
  SubjectOption,
  TaskKind,
  TaskSubmission,
} from '../../backend/types/academics';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Activities'>;

const KINDS: { value: TaskKind; label: string; icon: string }[] = [
  { value: 'activity', label: 'Class activity', icon: 'groups' },
  { value: 'quiz', label: 'Quiz', icon: 'quiz' },
  { value: 'test', label: 'Weekend test', icon: 'assignment' },
];

const STATUS_LABEL: Record<TaskSubmission['status'], string> = {
  pending: 'Not submitted',
  submitted: 'Submitted',
  late: 'Late',
  graded: 'Graded',
};

const nextWeek = (): string => {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

type GradeDraft = { score: string; feedback: string };

export const ActivitiesScreen: React.FC<Props> = ({ navigation }) => {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [tasks, setTasks] = useState<FacultyTask[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<TaskKind>('activity');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(nextWeek());
  const [publishNow, setPublishNow] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [roster, setRoster] = useState<TaskSubmission[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, GradeDraft>>({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadTasks = async () => {
    try {
      setTasks(await tasksApi.list());
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([staffCurriculumApi.classes(), tasksApi.list()])
      .then(([classList, taskList]) => {
        if (!active) return;
        setClasses(classList);
        setTasks(taskList);
        setError('');
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!classId) return;
    let active = true;
    staffCurriculumApi
      .subjects(classId)
      .then((list) => {
        if (!active) return;
        setSubjects(list);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [classId]);

  const selectedClass = useMemo(
    () => classes.find((item) => item.id === classId) ?? null,
    [classes, classId]
  );

  const createTask = async () => {
    setError('');
    setSuccess('');
    if (!classId) {
      setError('Pick a class for this activity.');
      return;
    }
    if (title.trim().length < 2) {
      setError('Give the activity a short title.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      setError('Use YYYY-MM-DD for the due date.');
      return;
    }
    const dueAt = `${dueDate}T23:59:00.000Z`;
    if (Number.isNaN(Date.parse(dueAt))) {
      setError('That due date is not valid.');
      return;
    }

    setBusy(true);
    try {
      const input = {
        title: title.trim(),
        description: description.trim(),
        classId,
        subjectId: subjectId || undefined,
        kind,
        dueAt,
        status: publishNow ? 'published' as const : 'draft' as const,
      };
      const res = editingId
        ? await tasksApi.update(editingId, input)
        : await tasksApi.create(input);
      setEditingId(null);
      setSuccess(
        publishNow
          ? `Published “${res.task.title}”${res.notificationsSent ? ` and notified ${res.notificationsSent} student${res.notificationsSent === 1 ? '' : 's'}` : ''}.`
          : `Saved “${res.task.title}” as a draft. Publish it when you are ready.`
      );
      setTitle('');
      setDescription('');
      await loadTasks();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (task: FacultyTask, status: 'published' | 'archived') => {
    setError('');
    setSuccess('');
    setBusyId(task.id);
    try {
      const res = await tasksApi.update(task.id, { status });
      setSuccess(
        status === 'published'
          ? `Published “${task.title}”${res.notificationsSent ? ` · ${res.notificationsSent} notified` : ''}.`
          : `Archived “${task.title}”. Students no longer see it.`
      );
      await loadTasks();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const removeTask = async (task: FacultyTask) => {
    setError('');
    setSuccess('');
    setBusyId(task.id);
    try {
      await tasksApi.remove(task.id);
      if (expandedId === task.id) setExpandedId(null);
      setSuccess(`Deleted “${task.title}”.`);
      await loadTasks();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const openRoster = async (task: FacultyTask) => {
    setError('');
    setSuccess('');
    if (expandedId === task.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(task.id);
    setRoster([]);
    setRosterLoading(true);
    try {
      const res = await tasksApi.submissions(task.id);
      setRoster(res.students);
      const next: Record<string, GradeDraft> = {};
      res.students.forEach((student) => {
        if (student.submissionId) {
          next[student.submissionId] = {
            score: student.score === null ? '' : String(student.score),
            feedback: student.feedback ?? '',
          };
        }
      });
      setDrafts((prev) => ({ ...prev, ...next }));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setRosterLoading(false);
    }
  };

  const grade = async (task: FacultyTask, student: TaskSubmission) => {
    if (!student.submissionId) return;
    const draft = drafts[student.submissionId] ?? { score: '', feedback: '' };
    const score = Number(draft.score);
    setError('');
    setSuccess('');
    if (!draft.score.trim() || !Number.isInteger(score) || score < 0 || score > 100) {
      setError('Enter a score between 0 and 100.');
      return;
    }
    setBusyId(task.id);
    try {
      await tasksApi.grade(task.id, student.submissionId, {
        score,
        feedback: draft.feedback.trim(),
      });
      setSuccess(`Graded ${student.studentName}: ${score}/100. The student was notified.`);
      const res = await tasksApi.submissions(task.id);
      setRoster(res.students);
      await loadTasks();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const updateDraft = (submissionId: string, patch: Partial<GradeDraft>) => {
    setDrafts((prev) => {
      const current = prev[submissionId] ?? { score: '', feedback: '' };
      return { ...prev, [submissionId]: { ...current, ...patch } };
    });
  };

  return (
    <StaffFormLayout title="Class Activities" onBack={() => navigation.goBack()}>
      <Text className="text-textSecondary mb-4">
        Create class activities, quizzes and weekend tests. Published activities appear in
        every student&apos;s task inbox and notify the class.
      </Text>

      <FormMessage text={error} />
      <FormMessage text={success} success />

      <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-6">
        <Text className="font-manrope-extrabold text-base text-textPrimary mb-3">
          {editingId ? 'Edit activity' : 'New activity'}
        </Text>

        <Text className="font-manrope-semibold text-xs text-textPrimary mb-2">Type</Text>
        <View className="flex-row flex-wrap mb-4" style={{ gap: 8 }}>
          {KINDS.map((item) => (
            <TouchableOpacity
              key={item.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: kind === item.value }}
              onPress={() => setKind(item.value)}
              className={`px-3 py-2 rounded-lg border ${kind === item.value ? 'bg-palePeach border-primary' : 'border-border bg-white'}`}
            >
              <Text className="font-manrope-medium text-xs text-textPrimary">{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text className="font-manrope-semibold text-xs text-textPrimary mb-2">Class</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
          <View className="flex-row" style={{ gap: 8 }}>
            {classes.map((item) => (
              <TouchableOpacity
                key={item.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: classId === item.id }}
                onPress={() => {
                  if (classId === item.id) return;
                  setClassId(item.id);
                  setSubjects([]);
                  setSubjectId('');
                }}
                className={`px-3 py-2 rounded-lg border ${classId === item.id ? 'bg-palePeach border-primary' : 'border-border bg-white'}`}
              >
                <Text className="font-manrope-medium text-xs text-textPrimary">{item.title}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <Text className="font-manrope-semibold text-xs text-textPrimary mb-2">Subject</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          <View className="flex-row" style={{ gap: 8 }}>
            <TouchableOpacity
              accessibilityRole="radio"
              accessibilityState={{ checked: !subjectId }}
              onPress={() => setSubjectId('')}
              className={`px-3 py-2 rounded-lg border ${!subjectId ? 'bg-palePeach border-primary' : 'border-border bg-white'}`}
            >
              <Text className="font-manrope-medium text-xs text-textPrimary">General</Text>
            </TouchableOpacity>
            {subjects.map((item) => (
              <TouchableOpacity
                key={item.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: subjectId === item.id }}
                onPress={() => setSubjectId(item.id)}
                className={`px-3 py-2 rounded-lg border ${subjectId === item.id ? 'bg-palePeach border-primary' : 'border-border bg-white'}`}
              >
                <Text className="font-manrope-medium text-xs text-textPrimary">{item.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <FormField label="Title" value={title} onChangeText={setTitle} icon="title" placeholder="Weekend test · Fractions" />
        <View className="mb-4">
          <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">
            Instructions (optional)
          </Text>
          <TextInput
            className="rounded-xl border border-border bg-white p-3 font-manrope-medium text-sm text-textPrimary"
            style={{ minHeight: 70, textAlignVertical: 'top' }}
            multiline
            value={description}
            onChangeText={setDescription}
            placeholder="Solve questions 1–10 in the workbook…"
            placeholderTextColor="#94A3B8"
          />
        </View>
        <FormField label="Due date" value={dueDate} onChangeText={setDueDate} icon="event" placeholder="YYYY-MM-DD" />

        <TouchableOpacity
          accessibilityRole="checkbox"
          accessibilityState={{ checked: publishNow }}
          onPress={() => setPublishNow((value) => !value)}
          className="flex-row items-center mb-4"
        >
          <View className={`w-5 h-5 rounded border mr-2 items-center justify-center ${publishNow ? 'bg-primary border-primary' : 'border-border bg-white'}`}>
            {publishNow ? <Text className="text-white text-[10px] font-manrope-extrabold">✓</Text> : null}
          </View>
          <Text className="font-manrope-medium text-xs text-textPrimary">
            Publish now and notify {selectedClass ? selectedClass.title : 'the class'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void createTask()}
          className="h-11 rounded-xl bg-primary items-center justify-center"
        >
          {busy ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <Text className="font-manrope-bold text-white text-xs">
              {editingId ? 'Save changes' : publishNow ? 'Create & publish' : 'Save draft'}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <Text className="font-manrope-extrabold text-base text-textPrimary mb-3">
        Activities ({tasks.length})
      </Text>

      {loading ? <ActivityIndicator /> : null}
      {!loading && tasks.length === 0 ? (
        <Text className="text-textSecondary text-sm">No activities created yet.</Text>
      ) : null}

      {tasks.map((task) => (
        <View key={task.id} className="rounded-2xl border border-border bg-white p-4 mb-3">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <View className="flex-row items-center mb-1" style={{ gap: 6 }}>
                <View className="bg-palePeach rounded-md px-2 py-0.5">
                  <Text className="font-manrope-bold text-[10px] text-primary uppercase">
                    {task.kind}
                  </Text>
                </View>
                <View className={`rounded-md px-2 py-0.5 ${task.status === 'published' ? 'bg-green-100' : task.status === 'draft' ? 'bg-amber-100' : 'bg-slate-200'}`}>
                  <Text className={`font-manrope-bold text-[10px] ${task.status === 'published' ? 'text-green-700' : task.status === 'draft' ? 'text-amber-700' : 'text-slate-600'}`}>
                    {task.status}
                  </Text>
                </View>
              </View>
              <Text className="font-manrope-bold text-sm text-textPrimary">{task.title}</Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                {task.className}
                {task.subjectName ? ` · ${task.subjectName}` : ' · General'} · due {formatDateTime(task.dueAt)}
              </Text>
              {task.description ? (
                <Text className="font-manrope-medium text-[11px] text-textSecondary mt-1 leading-4">
                  {task.description}
                </Text>
              ) : null}
              <Text className="font-manrope-medium text-[10px] text-textMuted mt-1">
                {task.submittedCount}/{task.studentCount} submitted · {task.gradedCount} graded
              </Text>
            </View>
          </View>

          <View className="flex-row flex-wrap items-center mt-3" style={{ gap: 14 }}>
            <TouchableOpacity onPress={() => {
              setEditingId(task.id);
              setTitle(task.title);
              setDescription(task.description);
              setKind(task.kind);
              setClassId(task.classId);
              setSubjectId(task.subjectId ?? '');
              setDueDate(task.dueAt.slice(0, 10));
              setPublishNow(task.status === 'published');
            }}>
              <Text className="font-manrope-bold text-[11px] text-primary">Edit details above</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" onPress={() => void openRoster(task)}>
              <Text className="font-manrope-bold text-[11px] text-primary">
                {expandedId === task.id ? 'Hide submissions' : 'View submissions'}
              </Text>
            </TouchableOpacity>
            {task.status !== 'published' ? (
              <TouchableOpacity
                accessibilityRole="button"
                disabled={busyId === task.id}
                onPress={() => void setStatus(task, 'published')}
              >
                <Text className="font-manrope-bold text-[11px] text-green-700">Publish</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                accessibilityRole="button"
                disabled={busyId === task.id}
                onPress={() => void setStatus(task, 'archived')}
              >
                <Text className="font-manrope-bold text-[11px] text-amber-700">Archive</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busyId === task.id}
              onPress={() => void removeTask(task)}
            >
              <Text className="font-manrope-bold text-[11px] text-red-600">Delete</Text>
            </TouchableOpacity>
          </View>

          {expandedId === task.id ? (
            <View className="mt-3">
              {rosterLoading ? <ActivityIndicator /> : null}
              {!rosterLoading && roster.length === 0 ? (
                <Text className="font-manrope-medium text-[11px] text-textSecondary">
                  No students in this class yet.
                </Text>
              ) : null}
              {roster.map((student) => {
                const draft = student.submissionId
                  ? drafts[student.submissionId] ?? { score: '', feedback: '' }
                  : null;
                return (
                  <View key={student.studentId} className="rounded-xl bg-surfaceSoft p-3 mb-2">
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="flex-1">
                        <Text className="font-manrope-bold text-xs text-textPrimary">
                          {student.studentName}
                        </Text>
                        <Text className="font-manrope-medium text-[10px] text-textMuted">
                          {student.studentEmail}
                        </Text>
                      </View>
                      <View className={`rounded-md px-2 py-0.5 ${student.status === 'graded' ? 'bg-green-100' : student.status === 'pending' ? 'bg-slate-200' : 'bg-amber-100'}`}>
                        <Text className="font-manrope-bold text-[10px] text-textSecondary">
                          {STATUS_LABEL[student.status]}
                        </Text>
                      </View>
                    </View>

                    {student.note ? (
                      <Text className="font-manrope-medium text-[11px] text-textSecondary mt-1.5">
                        “{student.note}”
                      </Text>
                    ) : null}
                    {student.submittedAt ? (
                      <Text className="font-manrope-medium text-[10px] text-textMuted mt-1">
                        Submitted {formatDate(student.submittedAt)}
                      </Text>
                    ) : null}

                    {student.submissionId && draft ? (
                      <View className="mt-2">
                        <View className="flex-row" style={{ gap: 8 }}>
                          <TextInput
                            className="w-20 rounded-lg border border-border bg-white px-3 py-2 font-manrope-bold text-sm text-textPrimary"
                            keyboardType="numeric"
                            value={draft.score}
                            onChangeText={(text) => updateDraft(student.submissionId!, { score: text })}
                            placeholder="Score"
                            placeholderTextColor="#94A3B8"
                          />
                          <TextInput
                            className="flex-1 rounded-lg border border-border bg-white px-3 py-2 font-manrope-medium text-xs text-textPrimary"
                            value={draft.feedback}
                            onChangeText={(text) => updateDraft(student.submissionId!, { feedback: text })}
                            placeholder="Feedback (optional)"
                            placeholderTextColor="#94A3B8"
                          />
                        </View>
                        <TouchableOpacity
                          accessibilityRole="button"
                          disabled={busyId === task.id}
                          onPress={() => void grade(task, student)}
                          className="self-start mt-2"
                        >
                          <Text className="font-manrope-bold text-[11px] text-primary">
                            {student.status === 'graded' ? 'Update grade' : 'Save grade'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Text className="font-manrope-medium text-[10px] text-textMuted mt-1.5">
                        Nothing to grade until the student submits.
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      ))}
    </StaffFormLayout>
  );
};

export default ActivitiesScreen;
