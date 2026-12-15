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
import { getApiErrorMessage, resultsApi } from '../../backend/api/apiClient';
import { FormField } from '../components/FormField';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';
import type { ExamResult, ResultStudent, ResultSubject } from '../../backend/types/academics';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Results'>;

const today = () => new Date().toISOString().slice(0, 10);

export const ResultsScreen: React.FC<Props> = ({ navigation }) => {
  const [students, setStudents] = useState<ResultStudent[]>([]);
  const [subjects, setSubjects] = useState<ResultSubject[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [studentId, setStudentId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState(today());
  const [marks, setMarks] = useState('');
  const [maxMarks, setMaxMarks] = useState('100');
  const [remarks, setRemarks] = useState('');
  const [publishNow, setPublishNow] = useState(false);
  const [publishTitle, setPublishTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    try {
      const [studentList, subjectList, resultList] = await Promise.all([
        resultsApi.students(),
        resultsApi.subjects(),
        resultsApi.list(),
      ]);
      setStudents(studentList);
      setSubjects(subjectList);
      setResults(resultList);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([resultsApi.students(), resultsApi.subjects(), resultsApi.list()])
      .then(([studentList, subjectList, resultList]) => {
        if (!active) return;
        setStudents(studentList);
        setSubjects(subjectList);
        setResults(resultList);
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

  const selectedStudent = useMemo(
    () => students.find((item) => item.id === studentId),
    [students, studentId]
  );

  const classSubjects = useMemo(
    () =>
      subjects.filter(
        (subject) => !selectedStudent?.classId || subject.classId === selectedStudent.classId
      ),
    [subjects, selectedStudent]
  );

  const upload = async () => {
    setError('');
    setSuccess('');
    if (!studentId) {
      setError('Select a student first.');
      return;
    }
    if (examTitle.trim().length < 2) {
      setError('Enter the exam name.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
      setError('Use YYYY-MM-DD for the exam date.');
      return;
    }
    const obtained = Number(marks);
    const maximum = Number(maxMarks);
    if (!Number.isFinite(obtained) || !Number.isFinite(maximum) || maximum <= 0) {
      setError('Enter valid marks and maximum marks.');
      return;
    }
    if (obtained > maximum) {
      setError('Marks obtained cannot exceed maximum marks.');
      return;
    }

    setBusy(true);
    try {
      const result = await resultsApi.create({
        studentId,
        subjectId: subjectId || undefined,
        examTitle: examTitle.trim(),
        examDate,
        marksObtained: obtained,
        maxMarks: maximum,
        remarks: remarks.trim(),
        publish: publishNow,
      });
      setSuccess(
        `Saved ${result.result.subjectName || 'result'} for ${result.result.studentName || 'student'} — ${result.result.percentage}% (${result.result.grade})${publishNow ? ' and published' : ''}.`
      );
      setMarks('');
      setRemarks('');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const publishExam = async () => {
    setError('');
    setSuccess('');
    if (publishTitle.trim().length < 2) {
      setError('Enter the exam name to publish.');
      return;
    }
    setBusy(true);
    try {
      const result = await resultsApi.publish(publishTitle.trim());
      setSuccess(
        result.publishedCount > 0
          ? `Published ${result.publishedCount} result${result.publishedCount === 1 ? '' : 's'}. Students were notified.`
          : 'No unpublished results found for that exam.'
      );
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setError('');
    setSuccess('');
    try {
      await resultsApi.remove(id);
      setSuccess('Result deleted.');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <StaffFormLayout title="Exam Results" onBack={() => navigation.goBack()}>
      <FormMessage text={error} />
      <FormMessage text={success} success />
      {loading ? <ActivityIndicator /> : null}

      <Text className="font-manrope-extrabold text-base text-textPrimary mb-2">1. Student</Text>
      {students.length === 0 && !loading ? (
        <Text className="text-textSecondary text-sm mb-4">
          Add students to your organisation before uploading results.
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          <View className="flex-row" style={{ gap: 8 }}>
            {students.map((student) => (
              <TouchableOpacity
                key={student.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: studentId === student.id }}
                onPress={() => {
                  setStudentId(student.id);
                  setSubjectId('');
                }}
                className={`px-3 py-2 rounded-lg border ${studentId === student.id ? 'bg-palePeach border-primary' : 'border-border'}`}
              >
                <Text className="font-manrope-bold text-xs text-textPrimary">{student.name}</Text>
                <Text className="font-manrope-medium text-[10px] text-textMuted">
                  {student.grade ? `Class ${student.grade}` : 'No class'}
                  {student.section ? `-${student.section}` : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}

      <Text className="font-manrope-extrabold text-base text-textPrimary mb-2">2. Subject</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
        <View className="flex-row" style={{ gap: 8 }}>
          <TouchableOpacity
            accessibilityRole="radio"
            accessibilityState={{ checked: !subjectId }}
            onPress={() => setSubjectId('')}
            className={`px-3 py-2 rounded-lg border ${!subjectId ? 'bg-palePeach border-primary' : 'border-border'}`}
          >
            <Text className="font-manrope-medium text-xs text-textPrimary">Overall</Text>
          </TouchableOpacity>
          {classSubjects.map((subject) => (
            <TouchableOpacity
              key={subject.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: subjectId === subject.id }}
              onPress={() => setSubjectId(subject.id)}
              className={`px-3 py-2 rounded-lg border ${subjectId === subject.id ? 'bg-palePeach border-primary' : 'border-border'}`}
            >
              <Text className="font-manrope-medium text-xs text-textPrimary">{subject.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <Text className="font-manrope-extrabold text-base text-textPrimary mb-2">3. Marks</Text>
      <FormField label="Exam Name" value={examTitle} onChangeText={setExamTitle} icon="assignment" placeholder="Mid-Term 2026" />
      <FormField label="Exam Date" value={examDate} onChangeText={setExamDate} icon="event" placeholder="YYYY-MM-DD" />
      <FormField label="Marks Obtained" value={marks} onChangeText={setMarks} icon="grade" keyboardType="numeric" />
      <FormField label="Maximum Marks" value={maxMarks} onChangeText={setMaxMarks} icon="speed" keyboardType="numeric" />
      <View className="mb-4">
        <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">Remarks (optional)</Text>
        <TextInput
          className="rounded-xl border border-border bg-[#F9FAFB] p-3 font-manrope-medium text-sm text-textPrimary"
          style={{ minHeight: 70, textAlignVertical: 'top' }}
          multiline
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Good improvement in algebra…"
          placeholderTextColor="#94A3B8"
        />
      </View>
      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityState={{ checked: publishNow }}
        onPress={() => setPublishNow((value) => !value)}
        className="flex-row items-center mb-4"
      >
        <View
          className={`w-5 h-5 rounded border mr-2 items-center justify-center ${publishNow ? 'bg-primary border-primary' : 'border-border'}`}
        >
          {publishNow ? <Text className="text-white text-[10px] font-manrope-extrabold">✓</Text> : null}
        </View>
        <Text className="font-manrope-medium text-xs text-textPrimary">
          Publish immediately and notify the student
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void upload()}
        className="h-12 rounded-xl bg-primary items-center justify-center mb-5"
      >
        {busy ? <ActivityIndicator color="white" /> : <Text className="font-manrope-bold text-white">Save result</Text>}
      </TouchableOpacity>

      <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-6">
        <Text className="font-manrope-extrabold text-base text-textPrimary mb-2">Publish an exam</Text>
        <Text className="font-manrope-medium text-[11px] text-textSecondary mb-3">
          Publishes every saved result for that exam and sends a notification to each student.
        </Text>
        <FormField label="Exam Name" value={publishTitle} onChangeText={setPublishTitle} icon="publish" placeholder="Mid-Term 2026" />
        <TouchableOpacity
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void publishExam()}
          className="h-11 rounded-xl border border-primary items-center justify-center"
        >
          <Text className="font-manrope-bold text-primary text-xs">Publish all results</Text>
        </TouchableOpacity>
      </View>

      <Text className="font-manrope-extrabold text-base text-textPrimary mb-3">
        Uploaded results ({results.length})
      </Text>
      {results.length === 0 && !loading ? (
        <Text className="text-textSecondary text-sm">No results uploaded yet.</Text>
      ) : (
        <ScrollView style={{ maxHeight: 520 }} nestedScrollEnabled>
          {results.map((item) => (
            <View key={item.id} className="rounded-2xl border border-border bg-white p-4 mb-3">
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1">
                  <Text className="font-manrope-bold text-sm text-textPrimary">
                    {item.studentName} · {item.subjectName || 'Overall'}
                  </Text>
                  <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                    {item.examTitle} · {item.examDate}
                  </Text>
                </View>
                <View className={`rounded-lg px-2 py-0.5 ${item.published ? 'bg-green-100' : 'bg-amber-100'}`}>
                  <Text className={`font-manrope-bold text-[10px] ${item.published ? 'text-green-700' : 'text-amber-700'}`}>
                    {item.published ? 'Published' : 'Draft'}
                  </Text>
                </View>
              </View>
              <Text className="font-manrope-extrabold text-lg text-primary mt-2">
                {item.marksObtained}/{item.maxMarks} · {item.percentage}% ({item.grade})
              </Text>
              {item.remarks ? (
                <Text className="font-manrope-medium text-[11px] text-textSecondary mt-1">{item.remarks}</Text>
              ) : null}
              <TouchableOpacity accessibilityRole="button" onPress={() => void remove(item.id)} className="self-start mt-2">
                <Text className="font-manrope-bold text-[11px] text-red-600">Delete</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </StaffFormLayout>
  );
};

export default ResultsScreen;
