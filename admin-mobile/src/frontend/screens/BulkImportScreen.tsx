import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import {
  bulkImportApi,
  getApiErrorMessage,
  type BulkImportUploadFile,
} from '../../backend/api/apiClient';
import type {
  BulkImportCommitResult,
  BulkImportFormat,
  BulkImportMode,
  BulkImportPreviewResult,
  BulkImportRole,
  BulkPreviewRow,
} from '../../backend/types/auth';
import { FormField } from '../components/FormField';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'BulkImport'>;
type PreviewFilter = 'ALL' | 'VALID' | 'ISSUES';

const MAX_DISPLAYED_ROWS = 100;

const STUDENT_COLUMNS = 'name, email, password, grade, section, medium, parentPhone';
const TEACHER_COLUMNS = 'name, email, password, designation, phone';

const escapeCsvCell = (value: unknown): string => {
  let str = value === null || value === undefined ? '' : String(value);
  if (str.length > 0 && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const formatBytes = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const triggerWebBlobDownload = (blob: Blob, filename: string): boolean => {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || typeof URL === 'undefined') {
    return false;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
};

const buildErrorReportCsv = (role: BulkImportRole, rows: BulkPreviewRow[]): Blob => {
  const headers =
    role === 'STUDENT'
      ? ['rowNumber', 'name', 'email', 'grade', 'section', 'medium', 'parentPhone', 'status', 'errors']
      : ['rowNumber', 'name', 'email', 'designation', 'phone', 'status', 'errors'];

  const lines = [
    headers.join(','),
    ...rows.map((row) => {
      const cells =
        role === 'STUDENT'
          ? [
              row.rowNumber,
              row.name,
              row.email,
              row.grade ?? '',
              row.section ?? '',
              row.medium ?? '',
              row.parentPhone ?? '',
              row.status,
              row.errors.join(' | '),
            ]
          : [
              row.rowNumber,
              row.name,
              row.email,
              row.designation ?? '',
              row.phone ?? '',
              row.status,
              row.errors.join(' | '),
            ];
      return cells.map(escapeCsvCell).join(',');
    }),
  ];

  return new Blob([`\uFEFF${lines.join('\r\n')}\r\n`], {
    type: 'text/csv;charset=utf-8;',
  });
};

const statusBadgeStyle = (status: BulkPreviewRow['status']) => {
  switch (status) {
    case 'valid':
    case 'created':
      return { bg: '#DCFCE7', text: '#166534', label: status === 'created' ? 'Created' : 'Valid' };
    case 'duplicate_in_file':
      return { bg: '#FEF3C7', text: '#92400E', label: 'Duplicate' };
    case 'already_exists':
      return { bg: '#FFEDD5', text: '#9A3412', label: 'Exists' };
    default:
      return { bg: '#FEE2E2', text: '#991B1B', label: 'Invalid' };
  }
};

export function BulkImportScreen({ route, navigation }: Props) {
  const { user } = useAdminAuth();
  const [role, setRole] = useState<BulkImportRole>(route.params?.role ?? 'STUDENT');
  const [mode, setMode] = useState<BulkImportMode>('skip_invalid');
  const [defaultPassword, setDefaultPassword] = useState('');
  const [file, setFile] = useState<BulkImportUploadFile | null>(null);
  const [preview, setPreview] = useState<BulkImportPreviewResult | null>(null);
  const [result, setResult] = useState<BulkImportCommitResult | null>(null);
  const [filter, setFilter] = useState<PreviewFilter>('ALL');
  const [downloadingTemplate, setDownloadingTemplate] = useState<BulkImportFormat | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const allowed = !!user?.school && user.role !== 'TEACHER';

  const resetResults = () => {
    setPreview(null);
    setResult(null);
    setFilter('ALL');
    setError('');
    setSuccess('');
  };

  const switchRole = (nextRole: BulkImportRole) => {
    if (nextRole === role) return;
    setRole(nextRole);
    setFile(null);
    resetResults();
  };

  const downloadTemplate = async (format: BulkImportFormat) => {
    if (!allowed || downloadingTemplate) return;
    setError('');
    setSuccess('');
    setDownloadingTemplate(format);
    try {
      const blob = await bulkImportApi.downloadTemplate(role, format);
      const slug = role === 'STUDENT' ? 'students' : 'teachers';
      const filename = `vidya-${slug}-template.${format}`;
      const ok = triggerWebBlobDownload(blob, filename);
      if (ok) {
        setSuccess(`Downloaded ${filename}. Fill it in and upload below.`);
      } else {
        setSuccess(
          `Template ready on server. On mobile, use columns: ${role === 'STUDENT' ? STUDENT_COLUMNS : TEACHER_COLUMNS}`
        );
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not download the template.'));
    } finally {
      setDownloadingTemplate(null);
    }
  };

  const pickFile = async () => {
    setError('');
    setSuccess('');
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: [
          'text/csv',
          'application/csv',
          'text/comma-separated-values',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/octet-stream',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || picked.assets.length === 0) return;
      const asset = picked.assets[0];
      const name = asset.name || 'upload.csv';
      if (name.toLowerCase().endsWith('.xls')) {
        setError('Legacy .xls files are not supported. Save your sheet as .xlsx or .csv and try again.');
        return;
      }
      if (!name.toLowerCase().endsWith('.csv') && !name.toLowerCase().endsWith('.xlsx')) {
        setError('Please select a .csv or .xlsx spreadsheet file.');
        return;
      }
      setFile({
        uri: asset.uri,
        name,
        type:
          asset.mimeType ||
          (name.toLowerCase().endsWith('.xlsx')
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'text/csv'),
        size: asset.size,
        file: (asset as unknown as { file?: File }).file,
      });
      resetResults();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not open the file picker.'));
    }
  };

  const validateDefaultPassword = (): boolean => {
    const trimmed = defaultPassword.trim();
    if (!trimmed) return true;
    if (trimmed.length < 8) {
      setError('Default password must be at least 8 characters long.');
      return false;
    }
    return true;
  };

  const runPreview = async () => {
    if (!allowed || !file || previewing || committing) return;
    setError('');
    setSuccess('');
    setResult(null);
    if (!validateDefaultPassword()) return;

    setPreviewing(true);
    try {
      const res = await bulkImportApi.preview({
        role,
        defaultPassword: defaultPassword.trim() || undefined,
        file,
      });
      setPreview(res);
      setFilter(res.validCount === res.totalRows ? 'ALL' : 'ISSUES');
      if (res.validCount === 0) {
        setError(`No valid ${role.toLowerCase()} rows found in ${res.fileName}. Fix the issues below and re-upload.`);
      } else if (res.validCount === res.totalRows) {
        setSuccess(`All ${res.totalRows} rows are valid and ready to import.`);
      } else {
        setSuccess(`${res.validCount} of ${res.totalRows} rows are ready to import. Review the flagged rows below.`);
      }
    } catch (err) {
      setPreview(null);
      setError(getApiErrorMessage(err, 'Could not validate the uploaded file.'));
    } finally {
      setPreviewing(false);
    }
  };

  const runCommit = async () => {
    if (!allowed || !file || committing || previewing) return;
    setError('');
    setSuccess('');
    if (!validateDefaultPassword()) return;

    setCommitting(true);
    try {
      const res = await bulkImportApi.commit({
        role,
        mode,
        defaultPassword: defaultPassword.trim() || undefined,
        file,
      });
      setResult(res);
      setPreview(null);
      const label = role === 'STUDENT' ? 'student' : 'teacher';
      setSuccess(
        `Imported ${res.createdCount} ${label} account${res.createdCount === 1 ? '' : 's'}${
          res.skippedCount > 0 ? ` (${res.skippedCount} skipped)` : ''
        } into ${user?.school?.name}.`
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Bulk import failed. Please review your file and try again.'));
    } finally {
      setCommitting(false);
    }
  };

  const downloadErrorReport = () => {
    if (!result || result.errors.length === 0) return;
    const blob = buildErrorReportCsv(result.role, result.errors);
    const filename = `vidya-${result.role.toLowerCase()}-import-errors.csv`;
    const ok = triggerWebBlobDownload(blob, filename);
    if (!ok) {
      setError('Error report download is available on web. Review the error list below.');
    }
  };

  const filteredPreviewRows = useMemo(() => {
    if (!preview) return [];
    if (filter === 'VALID') return preview.rows.filter((r) => r.status === 'valid');
    if (filter === 'ISSUES') return preview.rows.filter((r) => r.status !== 'valid');
    return preview.rows;
  }, [preview, filter]);

  const canCommit = useMemo(() => {
    if (!preview || preview.validCount === 0) return false;
    if (mode === 'all_or_nothing' && preview.validCount !== preview.totalRows) return false;
    return true;
  }, [preview, mode]);

  const issueCount = preview
    ? preview.invalidCount + preview.duplicateInFileCount + preview.existingInDbCount
    : 0;

  return (
    <StaffFormLayout title="Bulk CSV / Excel Upload" onBack={() => navigation.goBack()}>
      <Text className="font-manrope-medium text-xs text-textSecondary mb-4">
        School: {user?.school?.name || 'No school linked'} · Import up to 1,000 accounts per file
      </Text>

      {!allowed ? (
        <FormMessage text="Only a principal or administrator with a linked school can bulk import accounts." />
      ) : (
        <>
          <FormMessage text={error} />
          <FormMessage text={success} success />

          {/* Role Toggle */}
          <Text className="font-manrope-bold text-xs text-textPrimary mb-2">1. Select account type</Text>
          <View className="flex-row mb-5" style={{ gap: 10 }}>
            {(['STUDENT', 'TEACHER'] as const).map((option) => {
              const selected = role === option;
              return (
                <TouchableOpacity
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => switchRole(option)}
                  className={`flex-1 rounded-xl border p-3.5 flex-row items-center justify-center ${
                    selected ? 'bg-palePeach border-primary' : 'bg-white border-border'
                  }`}
                >
                  <MaterialIcons
                    name={option === 'STUDENT' ? 'school' : 'groups'}
                    size={18}
                    color={selected ? Colors.primary : Colors.textSecondary}
                  />
                  <Text
                    className={`ml-2 font-manrope-bold text-sm ${
                      selected ? 'text-primary' : 'text-textPrimary'
                    }`}
                  >
                    {option === 'STUDENT' ? 'Students' : 'Teachers'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Template Download */}
          <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-5">
            <Text className="font-manrope-bold text-xs text-textPrimary mb-1">
              2. Download template ({role === 'STUDENT' ? 'Students' : 'Teachers'})
            </Text>
            <Text className="font-manrope-medium text-[11px] text-textSecondary mb-3 leading-4">
              Columns: {role === 'STUDENT' ? STUDENT_COLUMNS : TEACHER_COLUMNS}
            </Text>
            <View className="flex-row" style={{ gap: 10 }}>
              {(['csv', 'xlsx'] as const).map((fmt) => (
                <TouchableOpacity
                  key={fmt}
                  accessibilityRole="button"
                  disabled={downloadingTemplate !== null}
                  onPress={() => void downloadTemplate(fmt)}
                  className="flex-1 h-10 rounded-xl border border-borderSecondary bg-white flex-row items-center justify-center"
                >
                  {downloadingTemplate === fmt ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <>
                      <MaterialIcons name="download" size={16} color={Colors.primary} />
                      <Text className="ml-1.5 font-manrope-bold text-xs text-primary">
                        {fmt === 'csv' ? 'CSV Template' : 'Excel (.xlsx)'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Options */}
          <Text className="font-manrope-bold text-xs text-textPrimary mb-2">3. Import options</Text>
          <FormField
            label="Default Initial Password"
            value={defaultPassword}
            onChangeText={(value) => {
              setDefaultPassword(value);
              if (preview) setPreview(null);
            }}
            icon="lock-outline"
            secureTextEntry
            autoCapitalize="none"
            optional
            placeholder="Used only if a row's password cell is blank"
          />

          <Text className="font-manrope-semibold text-xs text-textPrimary mb-2">Error handling mode</Text>
          <View className="flex-row mb-5" style={{ gap: 10 }}>
            {[
              { key: 'skip_invalid' as const, title: 'Skip invalid rows', caption: 'Import valid accounts' },
              { key: 'all_or_nothing' as const, title: 'All or nothing', caption: 'Cancel if any error' },
            ].map((item) => {
              const selected = mode === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setMode(item.key)}
                  className={`flex-1 rounded-xl border p-3 ${
                    selected ? 'bg-palePeach border-primary' : 'bg-white border-border'
                  }`}
                >
                  <Text
                    className={`font-manrope-bold text-xs ${
                      selected ? 'text-primary' : 'text-textPrimary'
                    }`}
                  >
                    {item.title}
                  </Text>
                  <Text className="font-manrope-medium text-[10px] text-textSecondary mt-0.5">
                    {item.caption}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* File Picker */}
          <Text className="font-manrope-bold text-xs text-textPrimary mb-2">4. Upload CSV or Excel file</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void pickFile()}
            className="rounded-2xl border border-dashed border-primary bg-palePeach/40 p-5 items-center justify-center mb-4"
          >
            <View className="w-11 h-11 rounded-2xl bg-white items-center justify-center mb-2">
              <MaterialIcons name="upload-file" size={24} color={Colors.primary} />
            </View>
            <Text className="font-manrope-bold text-sm text-textPrimary text-center">
              {file ? file.name : 'Choose .csv or .xlsx file'}
            </Text>
            <Text className="font-manrope-medium text-[11px] text-textSecondary mt-1 text-center">
              {file
                ? `${formatBytes(file.size) || 'File selected'} · Tap to change`
                : 'Max file size 5 MB · Up to 1,000 rows'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            disabled={!file || previewing || committing}
            onPress={() => void runPreview()}
            className={`h-12 rounded-xl items-center justify-center mb-5 ${
              !file ? 'bg-border' : 'bg-primaryDark'
            }`}
          >
            {previewing ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="font-manrope-bold text-sm text-white">Preview & Validate File</Text>
            )}
          </TouchableOpacity>

          {/* Preview Summary */}
          {preview ? (
            <View className="rounded-2xl border border-border bg-white p-4 mb-5">
              <Text className="font-manrope-bold text-sm text-textPrimary mb-3">
                Validation Preview · {preview.fileName}
              </Text>

              <View className="flex-row flex-wrap mb-3" style={{ gap: 8 }}>
                {[
                  { label: 'Total', value: preview.totalRows, color: Colors.textPrimary, bg: '#F4F1EE' },
                  { label: 'Valid', value: preview.validCount, color: '#166534', bg: '#DCFCE7' },
                  { label: 'Invalid', value: preview.invalidCount, color: '#991B1B', bg: '#FEE2E2' },
                  { label: 'Duplicate', value: preview.duplicateInFileCount, color: '#92400E', bg: '#FEF3C7' },
                  { label: 'Exists', value: preview.existingInDbCount, color: '#9A3412', bg: '#FFEDD5' },
                ].map((stat) => (
                  <View
                    key={stat.label}
                    className="rounded-xl px-3 py-2 items-center"
                    style={{ backgroundColor: stat.bg, minWidth: 64, flexGrow: 1 }}
                  >
                    <Text className="font-manrope-extrabold text-base" style={{ color: stat.color }}>
                      {stat.value}
                    </Text>
                    <Text className="font-manrope-semibold text-[10px]" style={{ color: stat.color }}>
                      {stat.label}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Filter Chips */}
              <View className="flex-row mb-3" style={{ gap: 8 }}>
                {[
                  { key: 'ALL' as const, label: `All (${preview.totalRows})` },
                  { key: 'VALID' as const, label: `Valid (${preview.validCount})` },
                  { key: 'ISSUES' as const, label: `Issues (${issueCount})` },
                ].map((chip) => {
                  const selected = filter === chip.key;
                  return (
                    <TouchableOpacity
                      key={chip.key}
                      accessibilityRole="button"
                      onPress={() => setFilter(chip.key)}
                      className={`px-3 py-1.5 rounded-full border ${
                        selected ? 'bg-palePeach border-primary' : 'bg-white border-border'
                      }`}
                    >
                      <Text
                        className={`font-manrope-bold text-[11px] ${
                          selected ? 'text-primary' : 'text-textSecondary'
                        }`}
                      >
                        {chip.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Row List */}
              {filteredPreviewRows.length === 0 ? (
                <Text className="font-manrope-medium text-xs text-textSecondary py-3 text-center">
                  No rows match this filter.
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  {filteredPreviewRows.slice(0, MAX_DISPLAYED_ROWS).map((row) => {
                    const badge = statusBadgeStyle(row.status);
                    return (
                      <View
                        key={`${row.rowNumber}-${row.email}`}
                        className="rounded-xl border border-border bg-surfaceSoft px-3 py-2.5"
                      >
                        <View className="flex-row items-center justify-between mb-1">
                          <Text className="font-manrope-bold text-xs text-textPrimary flex-1 pr-2">
                            Row {row.rowNumber} · {row.name || '(No name)'}
                          </Text>
                          <View
                            className="rounded-full px-2 py-0.5"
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
                        <Text className="font-manrope-medium text-[11px] text-textSecondary">
                          {row.email || '(No email)'}
                          {role === 'STUDENT'
                            ? ` · Class ${row.grade ?? '?'}${row.section ? `-${row.section}` : ''}${
                                row.medium ? ` · ${row.medium}` : ''
                              }`
                            : row.designation
                              ? ` · ${row.designation}`
                              : ''}
                        </Text>
                        {row.errors.length > 0 ? (
                          <Text
                            className="font-manrope-semibold text-[11px] mt-1"
                            style={{ color: '#991B1B' }}
                          >
                            {row.errors.join(' ')}
                          </Text>
                        ) : null}
                      </View>
                    );
                  })}
                  {filteredPreviewRows.length > MAX_DISPLAYED_ROWS ? (
                    <Text className="font-manrope-medium text-[11px] text-textSecondary text-center pt-1">
                      Showing first {MAX_DISPLAYED_ROWS} of {filteredPreviewRows.length} rows.
                    </Text>
                  ) : null}
                </View>
              )}

              {/* Commit Action */}
              <TouchableOpacity
                accessibilityRole="button"
                disabled={!canCommit || committing}
                onPress={() => void runCommit()}
                className={`mt-4 h-12 rounded-xl items-center justify-center ${
                  canCommit ? 'bg-primary' : 'bg-border'
                }`}
              >
                {committing ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text className="font-manrope-bold text-sm text-white">
                    {mode === 'all_or_nothing' && preview.validCount !== preview.totalRows
                      ? 'Fix All Issues to Import'
                      : `Import ${preview.validCount} Valid ${role === 'STUDENT' ? 'Student' : 'Teacher'}${
                          preview.validCount === 1 ? '' : 's'
                        }`}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Commit Result Summary */}
          {result ? (
            <View className="rounded-2xl border border-border bg-white p-4 mb-6">
              <View className="flex-row items-center mb-3">
                <MaterialIcons
                  name={result.createdCount > 0 ? 'check-circle' : 'info'}
                  size={20}
                  color={result.createdCount > 0 ? '#166534' : '#92400E'}
                />
                <Text className="ml-2 font-manrope-bold text-sm text-textPrimary">
                  Import Complete
                </Text>
              </View>

              <View className="flex-row mb-3" style={{ gap: 10 }}>
                <View className="flex-1 rounded-xl p-3 items-center" style={{ backgroundColor: '#DCFCE7' }}>
                  <Text className="font-manrope-extrabold text-xl" style={{ color: '#166534' }}>
                    {result.createdCount}
                  </Text>
                  <Text className="font-manrope-semibold text-[11px]" style={{ color: '#166534' }}>
                    Created
                  </Text>
                </View>
                <View className="flex-1 rounded-xl p-3 items-center" style={{ backgroundColor: '#FFEDD5' }}>
                  <Text className="font-manrope-extrabold text-xl" style={{ color: '#9A3412' }}>
                    {result.skippedCount}
                  </Text>
                  <Text className="font-manrope-semibold text-[11px]" style={{ color: '#9A3412' }}>
                    Skipped
                  </Text>
                </View>
              </View>

              {result.errors.length > 0 ? (
                <>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={downloadErrorReport}
                    className="h-10 rounded-xl border border-borderSecondary bg-surfaceSoft flex-row items-center justify-center mb-3"
                  >
                    <MaterialIcons name="download" size={16} color={Colors.primary} />
                    <Text className="ml-1.5 font-manrope-bold text-xs text-primary">
                      Download Error Report (CSV)
                    </Text>
                  </TouchableOpacity>

                  <View style={{ gap: 6 }}>
                    {result.errors.slice(0, 25).map((row) => (
                      <View
                        key={`err-${row.rowNumber}-${row.email}`}
                        className="rounded-lg bg-surfaceSoft px-3 py-2"
                      >
                        <Text className="font-manrope-bold text-[11px] text-textPrimary">
                          Row {row.rowNumber} · {row.email || row.name || '(blank)'}
                        </Text>
                        <Text className="font-manrope-medium text-[11px]" style={{ color: '#991B1B' }}>
                          {row.errors.join(' ')}
                        </Text>
                      </View>
                    ))}
                    {result.errors.length > 25 ? (
                      <Text className="font-manrope-medium text-[11px] text-textSecondary text-center">
                        +{result.errors.length - 25} more skipped rows in the error report CSV.
                      </Text>
                    ) : null}
                  </View>
                </>
              ) : null}

              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  setFile(null);
                  resetResults();
                }}
                className="mt-4 h-11 rounded-xl border border-border bg-white items-center justify-center"
              >
                <Text className="font-manrope-bold text-xs text-textPrimary">Upload Another File</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </>
      )}
    </StaffFormLayout>
  );
}

export default BulkImportScreen;
