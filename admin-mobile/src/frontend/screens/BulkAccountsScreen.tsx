import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { readSheet } from 'read-excel-file/universal-single-thread';
import type { RootStackParamList } from '../navigation/types';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import { getApiErrorMessage, staffApi } from '../../backend/api/apiClient';
import { FormMessage, StaffFormLayout } from '../components/StaffFormLayout';

type Props = NativeStackScreenProps<RootStackParamList, 'BulkAccounts'>;
type Role = 'STUDENT' | 'TEACHER';
type Row = Record<string, string | number>;
type BulkResponse = { total: number; createdCount: number; failedCount: number; results: { row: number; success: boolean; error?: string }[] };

const columns: Record<Role, string[]> = {
  STUDENT: ['name', 'username', 'password', 'grade', 'section', 'medium', 'parentPhone'],
  TEACHER: ['name', 'username', 'password', 'designation', 'phone'],
};
const headers: Record<Role, string[]> = {
  STUDENT: ['Name', 'Username', 'Password', 'Grade', 'Section', 'Medium', 'Parent Phone'],
  TEACHER: ['Name', 'Username', 'Password', 'Designation', 'Phone'],
};
const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      if (char === '\r' && input[index + 1] === '\n') index += 1;
    } else {
      field += char;
    }
  }

  if (field.length || row.length || (input.length > 0 && !/[\r\n]$/.test(input))) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function readRows(uri: string, extension: string, webFile?: File): Promise<unknown[][]> {
  if (extension === 'csv') {
    const text = webFile ? await webFile.text() : await (await fetch(uri)).text();
    return parseCsv(text);
  }
  const bytes = webFile ? await webFile.arrayBuffer() : await (await fetch(uri)).arrayBuffer();
  return readSheet(bytes);
}

function normalizeRows(grid: unknown[][], role: Role): Row[] {
  if (grid.length < 2) throw new Error('The file needs a header row and at least one account row.');
  const normalize = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const aliases: Record<string, string> = { parentmobile: 'parentphone', phonenumber: 'phone', class: 'grade' };
  const fileHeaders = (grid[0] ?? []).map((cell) => aliases[normalize(cell)] ?? normalize(cell));
  const indexes = Object.fromEntries(columns[role].map((key) => {
    const accepted = [normalize(headers[role][columns[role].indexOf(key)]), key.toLowerCase()];
    if (key === 'parentPhone') accepted.push('parentmobile');
    if (key === 'phone') accepted.push('phonenumber');
    if (key === 'grade') accepted.push('class');
    return [key, fileHeaders.findIndex((header) => accepted.includes(header))];
  }));
  const missing = columns[role].filter((key) => indexes[key] < 0 && !['medium', 'parentPhone', 'designation', 'phone'].includes(key));
  if (missing.length) throw new Error(`Missing required columns: ${missing.join(', ')}.`);
  return grid.slice(1).map((cells) => {
    const row: Row = {};
    for (const key of columns[role]) {
      const index = indexes[key];
      const value = index < 0 ? '' : String(cells[index] ?? '').trim();
      if (key === 'grade' && value) row[key] = Number(value);
      else if (value) row[key] = value;
    }
    return row;
  }).filter((row) => Object.values(row).some((value) => String(value).trim()));
}

export function BulkAccountsScreen({ navigation }: Props) {
  const { user } = useAdminAuth();
  const [role, setRole] = useState<Role>('STUDENT');
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<BulkResponse | null>(null);
  const orgDomain = user?.school?.orgDomain;
  const canImport = user?.role === 'ADMIN' && Boolean(user.school) && Boolean(orgDomain);
  const template = useMemo(() => `${headers[role].map(csvCell).join(',')}\n`, [role]);

  const pickFile = async () => {
    setError(''); setResult(null); setRows([]); setFileName('');
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      const ext = (asset.name.split('.').pop() || '').toLowerCase();
      if (!['csv', 'xlsx'].includes(ext)) throw new Error('Choose a .csv or .xlsx file.');
      if ((asset.size ?? 0) > 5 * 1024 * 1024) throw new Error('File size limit is 5 MB.');
      const grid = await readRows(asset.uri, ext, (asset as typeof asset & { file?: File }).file);
      const parsed = normalizeRows(grid, role);
      if (!parsed.length) throw new Error('No account rows were found.');
      if (parsed.length > 500) throw new Error('Import up to 500 accounts per file.');
      setRows(parsed);
      setFileName(asset.name);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not read that file.'));
    }
  };

  const downloadTemplate = () => {
    if (typeof document === 'undefined') {
      setError(`Template columns: ${headers[role].join(', ')}. Save a CSV with these headers.`);
      return;
    }
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vidya-${role.toLowerCase()}-template.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const upload = async () => {
    if (!canImport || !rows.length || busy) return;
    setBusy(true); setError(''); setResult(null);
    try {
      setResult(await staffApi.bulkCreate({ role, accounts: rows }));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally { setBusy(false); }
  };

  return <StaffFormLayout title="Bulk Account Import" onBack={() => navigation.goBack()}>
    <Text className="text-textSecondary mb-1">School: {user?.school?.name || 'No school linked'}</Text>
    <Text className="text-textSecondary mb-4">Login usernames become emails at {orgDomain || '<organisation-domain>'}.</Text>
    {!canImport ? <FormMessage text="Bulk import is available to a principal or administrator linked to a school with an organisation domain." /> : <>
      <FormMessage text={error} />
      <View className="flex-row rounded-xl bg-surfaceSoft p-1 mb-4">
        {(['STUDENT', 'TEACHER'] as const).map((value) => <TouchableOpacity key={value} onPress={() => { setRole(value); setRows([]); setFileName(''); setResult(null); }} className={`flex-1 rounded-lg p-3 items-center ${role === value ? 'bg-primary' : ''}`} accessibilityRole="button" accessibilityState={{ selected: role === value }}>
          <Text className={`font-manrope-bold text-sm ${role === value ? 'text-white' : 'text-textSecondary'}`}>{value === 'STUDENT' ? 'Students' : 'Teachers'}</Text>
        </TouchableOpacity>)}
      </View>
      <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-4">
        <Text className="font-manrope-extrabold text-base text-textPrimary mb-2">Prepare your spreadsheet</Text>
        <Text className="text-textSecondary text-xs leading-5 mb-3">Use one row per account. Required columns: {headers[role].slice(0, role === 'STUDENT' ? 5 : 3).join(', ')}. Student medium defaults to ENGLISH; teacher designation defaults to Teacher. Passwords must be at least 10 characters and satisfy the account password rules.</Text>
        <TouchableOpacity onPress={downloadTemplate} className="flex-row items-center self-start rounded-xl border border-primary px-3 py-2" accessibilityRole="button">
          <MaterialIcons name="download" size={18} color="#B95136" />
          <Text className="font-manrope-bold text-xs text-primary ml-2">Download CSV template</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity onPress={() => void pickFile()} className="rounded-2xl border border-dashed border-primary bg-white p-5 items-center mb-3" accessibilityRole="button">
        <MaterialIcons name="upload-file" size={28} color="#B95136" />
        <Text className="font-manrope-bold text-sm text-textPrimary mt-2">{fileName || 'Choose CSV or Excel file'}</Text>
        <Text className="text-textSecondary text-xs mt-1">.csv, .xlsx · up to 500 rows · 5 MB</Text>
      </TouchableOpacity>
      {rows.length > 0 && <Text className="font-manrope-semibold text-sm text-textPrimary mb-3">Ready to import {rows.length} {role === 'STUDENT' ? 'students' : 'teachers'}.</Text>}
      <TouchableOpacity onPress={() => void upload()} disabled={!rows.length || busy} className={`rounded-xl p-4 items-center mb-4 ${rows.length && !busy ? 'bg-primary' : 'bg-border'}`} accessibilityRole="button" accessibilityState={{ disabled: !rows.length || busy }}>
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text className="font-manrope-bold text-sm text-white">Import accounts</Text>}
      </TouchableOpacity>
      {result && <View className="rounded-2xl border border-border bg-surfaceSoft p-4 mb-4">
        <Text className="font-manrope-extrabold text-base text-textPrimary">Import finished</Text>
        <Text className="text-textSecondary text-sm mt-1">Created {result.createdCount} of {result.total}. {result.failedCount} failed.</Text>
        {result.results.filter((item) => !item.success).slice(0, 30).map((item) => <Text key={item.row} className="text-red-700 text-xs mt-2">Row {item.row}: {item.error}</Text>)}
        {result.failedCount > 30 && <Text className="text-textSecondary text-xs mt-2">And {result.failedCount - 30} more failed rows.</Text>}
      </View>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Text className="text-textMuted text-[10px]">Accounts are created independently; rows with invalid data or duplicate usernames are reported and skipped.</Text>
      </ScrollView>
    </>}
  </StaffFormLayout>;
}
