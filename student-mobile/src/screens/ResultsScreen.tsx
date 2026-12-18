import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { HeaderBar } from '../components/navigation';
import { EmptyState, ErrorState, LoadingState } from '../components/common';
import { resultsService, type ResultsResponse } from '../services/resultsService';
import { getApiErrorMessage } from '../services/apiClient';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Results'>;

const EMPTY: ResultsResponse = {
  summary: { examCount: 0, marksObtained: 0, maxMarks: 0, percentage: 0, grade: '—' },
  exams: [],
};

const formatDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const gradeColor = (grade: string): string => {
  if (['A+', 'A'].includes(grade)) return Colors.success;
  if (['B', 'C'].includes(grade)) return Colors.primary;
  return '#B45309';
};

export const ResultsScreen: React.FC<Props> = ({ navigation }) => {
  const [data, setData] = useState<ResultsResponse>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchResults = useCallback(async () => {
    try {
      const response = await resultsService.getMyResults();
      setData(response);
      setError(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load your results.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    void fetchResults();
  }, [fetchResults]);

  useEffect(() => {
    let active = true;
    resultsService
      .getMyResults()
      .then((response) => {
        if (!active) return;
        setData(response);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Could not load your results.'));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    void fetchResults();
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />
      <HeaderBar showBack backFallback="Home" eyebrow="Academic Performance" title="My Results" />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <LoadingState message="Loading your results…" />
        ) : error ? (
          <ErrorState
            title="Could not load results"
            message={error}
            onRetry={retry}
          />
        ) : (
          <>
            <View className="rounded-[22px] bg-primaryDark p-5">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text className="font-manrope-semibold text-[10px] text-primaryLight tracking-widest uppercase">
                    Overall Score
                  </Text>
                  <Text className="font-manrope-extrabold text-3xl text-white mt-1">
                    {data.summary.percentage}%
                  </Text>
                  <Text className="font-manrope-medium text-xs text-primaryLight mt-1">
                    {data.summary.marksObtained} / {data.summary.maxMarks} marks · {data.summary.examCount}{' '}
                    {data.summary.examCount === 1 ? 'exam' : 'exams'}
                  </Text>
                </View>
                <View className="w-14 h-14 rounded-2xl bg-white/15 items-center justify-center">
                  <Text className="font-manrope-extrabold text-lg text-white">{data.summary.grade}</Text>
                </View>
              </View>
            </View>

            {data.exams.length === 0 ? (
              <EmptyState
                icon="grading"
                title="No results published yet"
                message="Your exam results will appear here as soon as your school publishes them."
              />
            ) : (
              data.exams.map((exam) => (
                <View
                  key={`${exam.examTitle}-${exam.examDate}`}
                  className="rounded-[22px] border border-border bg-white p-4 gap-3"
                >
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1">
                      <Text className="font-manrope-extrabold text-base text-textPrimary">
                        {exam.examTitle}
                      </Text>
                      <Text className="font-manrope-medium text-[11px] text-textSecondary mt-0.5">
                        {formatDate(exam.examDate)}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text
                        className="font-manrope-extrabold text-xl"
                        style={{ color: gradeColor(exam.grade) }}
                      >
                        {exam.percentage}%
                      </Text>
                      <Text className="font-manrope-bold text-[11px] text-textSecondary">
                        Grade {exam.grade}
                      </Text>
                    </View>
                  </View>

                  <View className="gap-2">
                    {exam.subjects.map((subject) => (
                      <View
                        key={subject.id}
                        className="rounded-xl bg-surfaceSoft px-3 py-2.5 flex-row items-center justify-between"
                      >
                        <View className="flex-1 pr-3">
                          <Text className="font-manrope-bold text-xs text-textPrimary">
                            {subject.subjectName || 'Overall'}
                          </Text>
                          {subject.remarks ? (
                            <Text className="font-manrope-medium text-[10px] text-textSecondary mt-0.5">
                              {subject.remarks}
                            </Text>
                          ) : null}
                        </View>
                        <View className="items-end">
                          <Text className="font-manrope-extrabold text-sm text-textPrimary">
                            {subject.marksObtained}/{subject.maxMarks}
                          </Text>
                          <Text className="font-manrope-bold text-[10px] text-primary">
                            {subject.grade}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

export default ResultsScreen;
