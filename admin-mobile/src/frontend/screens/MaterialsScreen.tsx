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
import * as DocumentPicker from 'expo-document-picker';
import { MaterialIcons } from '@expo/vector-icons';
import {
  getApiErrorMessage,
  materialsApi,
  staffCurriculumApi,
  type MaterialUploadFile,
} from '../../backend/api/apiClient';
import { FormField } from '../components/FormField';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';
import type { ClassOption, StudyMaterial, SubjectOption } from '../../backend/types/academics';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Materials'>;

const formatBytes = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export const MaterialsScreen: React.FC<Props> = ({ navigation }) => {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<MaterialUploadFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadMaterials = async () => {
    try {
      setMaterials(await materialsApi.list());
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([staffCurriculumApi.classes(), materialsApi.list()])
      .then(([classList, materialList]) => {
        if (!active) return;
        setClasses(classList);
        setMaterials(materialList);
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
        setSubjectId('');
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [classId]);

  const canUpload = useMemo(
    () => Boolean(subjectId && title.trim().length > 0 && file),
    [subjectId, title, file]
  );

  const pickPdf = async () => {
    setError('');
    setSuccess('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || result.assets.length === 0) return;
      const asset = result.assets[0];
      setFile({
        uri: asset.uri,
        name: asset.name || 'material.pdf',
        type: asset.mimeType || 'application/pdf',
        file: (asset as unknown as { file?: File }).file,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not open the file picker.'));
    }
  };

  const upload = async () => {
    setError('');
    setSuccess('');
    if (!subjectId) {
      setError('Pick a class and subject first.');
      return;
    }
    if (!file) {
      setError('Choose a PDF from your device.');
      return;
    }
    setBusy(true);
    try {
      const res = await materialsApi.upload({
        subjectId,
        title: title.trim(),
        description: description.trim(),
        file,
      });
      setSuccess(`Uploaded “${res.material.title}”. Students in ${res.material.className} can now open it.`);
      setTitle('');
      setDescription('');
      setFile(null);
      await loadMaterials();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    if (!editingId || !editTitle.trim()) return;
    setBusyId(editingId);
    setError('');
    try {
      await materialsApi.update(editingId, {
        title: editTitle.trim(),
        description: editDescription.trim(),
      });
      setEditingId(null);
      setSuccess('Material updated.');
      await loadMaterials();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (material: StudyMaterial) => {
    setError('');
    setSuccess('');
    setBusyId(material.id);
    try {
      await materialsApi.update(material.id, { isActive: !material.isActive });
      setSuccess(
        material.isActive
          ? `“${material.title}” hidden from students.`
          : `“${material.title}” is visible to students again.`
      );
      await loadMaterials();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (material: StudyMaterial) => {
    setError('');
    setSuccess('');
    setBusyId(material.id);
    try {
      await materialsApi.remove(material.id);
      setSuccess(`Deleted “${material.title}”.`);
      await loadMaterials();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <StaffFormLayout title="Study Materials" onBack={() => navigation.goBack()}>
      <Text className="text-textSecondary mb-4">
        Upload class PDFs for your organisation. Materials appear instantly in the student
        reading hub for that subject.
      </Text>

      <FormMessage text={error} />
      <FormMessage text={success} success />

      <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-6">
        <Text className="font-manrope-extrabold text-base text-textPrimary mb-3">
          Upload a PDF
        </Text>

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
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
          <View className="flex-row" style={{ gap: 8 }}>
            {subjects.length === 0 ? (
              <Text className="font-manrope-medium text-[11px] text-textMuted">
                Pick a class to see its subjects
              </Text>
            ) : (
              subjects.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: subjectId === item.id }}
                  onPress={() => setSubjectId(item.id)}
                  className={`px-3 py-2 rounded-lg border ${subjectId === item.id ? 'bg-palePeach border-primary' : 'border-border bg-white'}`}
                >
                  <Text className="font-manrope-medium text-xs text-textPrimary">{item.name}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        </ScrollView>

        <FormField label="Title" value={title} onChangeText={setTitle} icon="title" placeholder="Algebra practice sheets" />
        <View className="mb-4">
          <Text className="font-manrope-semibold text-xs text-textPrimary mb-1.5">
            Description (optional)
          </Text>
          <TextInput
            className="rounded-xl border border-border bg-white p-3 font-manrope-medium text-sm text-textPrimary"
            style={{ minHeight: 64, textAlignVertical: 'top' }}
            multiline
            value={description}
            onChangeText={setDescription}
            placeholder="Chapter 2 worksheets for weekend practice…"
            placeholderTextColor="#94A3B8"
          />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => void pickPdf()}
          className="rounded-xl border border-dashed border-primary bg-white px-3 py-3 flex-row items-center mb-3"
        >
          <MaterialIcons name="picture-as-pdf" size={20} color="#B95D3F" />
          <View className="flex-1 ml-2">
            <Text className="font-manrope-bold text-xs text-textPrimary">
              {file ? file.name : 'Choose a PDF'}
            </Text>
            <Text className="font-manrope-medium text-[10px] text-textMuted">
              {file ? 'Tap to replace the selected file' : 'Only PDF files, up to 50 MB'}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          disabled={busy || !canUpload}
          onPress={() => void upload()}
          className={`h-11 rounded-xl items-center justify-center ${busy || !canUpload ? 'bg-border' : 'bg-primary'}`}
        >
          {busy ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <Text className="font-manrope-bold text-white text-xs">Upload material</Text>
          )}
        </TouchableOpacity>
      </View>

      <Text className="font-manrope-extrabold text-base text-textPrimary mb-3">
        Your materials ({materials.length})
      </Text>

      {loading ? <ActivityIndicator /> : null}
      {!loading && materials.length === 0 ? (
        <Text className="text-textSecondary text-sm">
          No materials uploaded yet. Students still see the shared curriculum PDFs.
        </Text>
      ) : null}

      {materials.map((material) => (
        <View key={material.id} className="rounded-2xl border border-border bg-white p-4 mb-3">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text className="font-manrope-bold text-sm text-textPrimary">{material.title}</Text>
              <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                {material.className} · {material.subjectName} · {formatBytes(material.fileSize)}
              </Text>
              {material.description ? (
                <Text className="font-manrope-medium text-[11px] text-textSecondary mt-1 leading-4">
                  {material.description}
                </Text>
              ) : null}
              <Text className="font-manrope-medium text-[10px] text-textMuted mt-1">
                Uploaded {formatDate(material.createdAt)}
              </Text>
            </View>
            <View className={`rounded-lg px-2 py-0.5 ${material.isActive ? 'bg-green-100' : 'bg-slate-200'}`}>
              <Text className={`font-manrope-bold text-[10px] ${material.isActive ? 'text-green-700' : 'text-slate-600'}`}>
                {material.isActive ? 'Live' : 'Hidden'}
              </Text>
            </View>
          </View>

          {editingId === material.id ? (
            <View className="mt-3">
              <FormField label="Title" value={editTitle} onChangeText={setEditTitle} icon="title" />
              <FormField label="Description" value={editDescription} onChangeText={setEditDescription} icon="description" />
              <TouchableOpacity disabled={busyId === material.id || !editTitle.trim()} onPress={() => void saveEdit()}>
                <Text className="font-manrope-bold text-primary">Save changes</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setEditingId(null)}>
                <Text className="text-textSecondary mt-2">Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          <View className="flex-row items-center mt-3" style={{ gap: 16 }}>
            <TouchableOpacity onPress={() => {
              setEditingId(material.id);
              setEditTitle(material.title);
              setEditDescription(material.description);
            }}>
              <Text className="font-manrope-bold text-[11px] text-primary">Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busyId === material.id}
              onPress={() => void toggleActive(material)}
            >
              <Text className="font-manrope-bold text-[11px] text-primary">
                {material.isActive ? 'Hide from students' : 'Show to students'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busyId === material.id}
              onPress={() => void remove(material)}
            >
              <Text className="font-manrope-bold text-[11px] text-red-600">Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </StaffFormLayout>
  );
};

export default MaterialsScreen;
