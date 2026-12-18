import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MaterialIcons } from '@expo/vector-icons';
import Colors from '../constants/colors';
import { HeaderBar } from '../components/navigation';
import { EmptyState, CalloutCard } from '../components/common';
import { goBackOr } from '../navigation/navigateTo';
import { getSectionById } from '../services/curriculumService';
import { getApiErrorMessage } from '../services/apiClient';
import {
  GlossaryEntry,
  learningService,
  speakText,
  splitGlossaryText,
  stopSpeaking,
} from '../services/learningService';
import { showAlert } from '../utils/dialog';
import { useLearningProgress } from '../hooks/useLearningProgress';
import { useAppDispatch, useAppSelector, fetchSectionThunk } from '../store';
import { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'SectionDetails'>;

export const SectionDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { classId, subjectId, chapterId, sectionId } = route.params;
  const dispatch = useAppDispatch();
  useAppSelector((state) => state.curriculum.classes);
  const {
    progressMap,
    bookmarks,
    handleToggleBookmark,
    handleToggleSectionCompletion,
    recordVisit,
  } = useLearningProgress();

  useEffect(() => {
    if (sectionId) {
      void dispatch(fetchSectionThunk(sectionId));
    }
  }, [dispatch, sectionId]);

  useEffect(() => {
    if (classId && subjectId && chapterId) {
      recordVisit(classId, subjectId, chapterId);
    }
  }, [classId, subjectId, chapterId, recordVisit]);

  const result = getSectionById(sectionId);
  const section = result?.section;
  const chapter = result?.chapter;
  const subject = result?.subject;
  const schoolClass = result?.schoolClass;

  const [glossary, setGlossary] = useState<GlossaryEntry[]>([]);
  const [selectedTerm, setSelectedTerm] = useState<GlossaryEntry | null>(null);
  const [voiceLanguage, setVoiceLanguage] = useState('en-IN');

  useEffect(() => {
    learningService
      .getGlossary()
      .then((entries) => setGlossary(Array.isArray(entries) ? entries : []))
      .catch((error) => console.warn('Glossary sync error:', error));
    return () => stopSpeaking();
  }, []);

  const glossaryParts = splitGlossaryText(section?.content || '', glossary);

  if (!section || !chapter || !subject || !schoolClass) {
    return (
      <View className="flex-1 bg-white">
        <StatusBar barStyle="dark-content" />
        <HeaderBar showBack backFallback="Learn" title="Section" subtitle="Not available" />
        <View className="flex-1 justify-center px-5">
          <EmptyState
            icon="article"
            title="Section not found"
            message="This lesson section may have been moved. Go back and pick another topic."
            actionLabel="Back to chapter"
            onAction={() => goBackOr(navigation, 'Learn')}
          />
        </View>
      </View>
    );
  }

  const currentChapterProgress = progressMap[chapterId];
  const isSectionDone =
    currentChapterProgress?.completedSections?.includes(sectionId) || false;
  const isBookmarked = bookmarks.some(
    (b) => b.type === 'section' && b.sectionId === sectionId
  );

  const currentIndex = chapter.sections.findIndex((s) => s.id === sectionId);
  const prevSection = currentIndex > 0 ? chapter.sections[currentIndex - 1] : null;
  const nextSection =
    currentIndex < chapter.sections.length - 1
      ? chapter.sections[currentIndex + 1]
      : null;

  const onBookmark = async () => {
    try {
      await handleToggleBookmark({
        classId,
        subjectId,
        chapterId,
        sectionId,
        title: section.title,
        subtitle: `${subject.name} • ${chapter.title}`,
        type: 'section',
        previewText: section.content || section.summaryPoint,
      });
    } catch (error) {
      showAlert(
        'Could not update bookmark',
        getApiErrorMessage(error, 'Please try again.')
      );
    }
  };

  const handleMarkSectionDone = async () => {
    try {
      await handleToggleSectionCompletion(
        classId,
        subjectId,
        chapterId,
        sectionId,
        chapter.sections.length,
        !isSectionDone
      );
    } catch (error) {
      console.warn('Could not update section progress:', error);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" />
      <HeaderBar
        showBack
        backFallback="Learn"
        title={section.title}
        eyebrow={`${subject.name} · CHAPTER ${chapter.order}`}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40, gap: 16 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Topic metadata & Bookmark action */}
        <View className="flex-row items-center justify-between pb-1">
          <Text className="font-manrope-bold text-xs text-primary">Topic {currentIndex + 1} of {chapter.sections.length}</Text>
          <TouchableOpacity
            className={`flex-row items-center gap-1 px-3 py-1.5 rounded-full border shadow-2xs ${
              isBookmarked ? 'bg-palePeach border-primary' : 'bg-white border-border'
            }`}
            onPress={onBookmark}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name={isBookmarked ? 'bookmark' : 'bookmark-border'}
              size={15}
              color={isBookmarked ? Colors.primary : Colors.textSecondary}
            />
            <Text
              className={`font-manrope-bold text-xs ${
                isBookmarked ? 'text-primary' : 'text-textSecondary'
              }`}
            >
              {isBookmarked ? 'Bookmarked' : 'Add to Bookmark'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Read-aloud, bilingual glossary and doubt tools */}
        <View className="flex-row flex-wrap items-center gap-2">
          <TouchableOpacity
            className="flex-row items-center gap-1 rounded-full border border-border bg-white px-3 py-1.5"
            onPress={() => speakText(`${section.title}. ${section.content}`, voiceLanguage)}
            activeOpacity={0.8}
          >
            <MaterialIcons name="headphones" size={15} color={Colors.primary} />
            <Text className="font-manrope-bold text-[11px] text-primary">Listen</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-row items-center gap-1 rounded-full border border-border bg-white px-3 py-1.5"
            onPress={() => setVoiceLanguage((current) => (current === 'en-IN' ? 'hi-IN' : 'en-IN'))}
            activeOpacity={0.8}
          >
            <MaterialIcons name="translate" size={15} color={Colors.primary} />
            <Text className="font-manrope-bold text-[11px] text-primary">
              {voiceLanguage === 'en-IN' ? 'English' : 'हिंदी'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-row items-center gap-1 rounded-full bg-primary px-3 py-1.5"
            onPress={() =>
              navigation.navigate('LearningHub', {
                classId,
                subjectId,
                chapterId,
                sectionId,
              })
            }
            activeOpacity={0.8}
          >
            <MaterialIcons name="help-outline" size={15} color={Colors.white} />
            <Text className="font-manrope-bold text-[11px] text-white">Ask a doubt</Text>
          </TouchableOpacity>
        </View>

        {selectedTerm && (
          <View className="rounded-2xl border border-[#D9C7F0] bg-[#F8F3FF] p-3 gap-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="font-manrope-extrabold text-sm text-[#5E3E8A]">{selectedTerm.term}</Text>
              <TouchableOpacity
                onPress={() =>
                  speakText(`${selectedTerm.term}. ${selectedTerm.english}`, 'en-IN')
                }
                activeOpacity={0.8}
              >
                <MaterialIcons name="volume-up" size={18} color="#5E3E8A" />
              </TouchableOpacity>
            </View>
            <Text className="font-manrope-medium text-xs text-textSecondary">{selectedTerm.english}</Text>
            <Text className="font-manrope-medium text-xs text-[#7A5C9E]">{selectedTerm.hindi}</Text>
            <TouchableOpacity onPress={() => setSelectedTerm(null)} activeOpacity={0.8}>
              <Text className="font-manrope-bold text-[10px] text-primary">Close</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Lead overview paragraph with tappable glossary tooltips */}
        <Text className="font-manrope-medium text-[15px] text-textLead leading-[25px]">
          {glossaryParts.map((part, index) =>
            part.entry ? (
              <Text
                key={index}
                className="font-manrope-bold text-primary underline"
                onPress={() => setSelectedTerm(part.entry || null)}
              >
                {part.text}
              </Text>
            ) : (
              <Text key={index}>{part.text}</Text>
            )
          )}
        </Text>

        {/* Understanding the idea section matching Figma Make */}
        <View className="gap-2 mt-1">
          <Text className="font-manrope-extrabold text-[17px] text-textPrimary">Understanding the idea</Text>
          <Text className="font-manrope-medium text-sm text-textSecondary leading-[22px]">
            Start by noticing the main idea and the words used to explain it. Connect each new detail to something you already know. This makes the concept easier to remember and use.
          </Text>

          {/* Example Callout Box with gold border */}
          <CalloutCard
            variant="example"
            title="TRY IT YOURSELF"
            formulaText={section.keyAxiom}
            description={
              section.summaryPoint ||
              'Apply the formal definition above to solve related textbook problems.'
            }
          />
        </View>

        {/* Mark Topic Completed Button */}
        <TouchableOpacity
          className={`flex-row items-center justify-center gap-2 min-h-[46px] rounded-xl shadow-md mt-2 ${
            isSectionDone ? 'bg-success' : 'bg-primary'
          }`}
          onPress={handleMarkSectionDone}
          activeOpacity={0.88}
        >
          <MaterialIcons name={isSectionDone ? "check-circle" : "check"} size={19} color={Colors.white} />
          <Text className="font-manrope-bold text-[13px] text-white">
            {isSectionDone ? 'Topic Completed' : 'Mark topic as completed'}
          </Text>
        </TouchableOpacity>

        {/* Return to Chapter Overview Link */}
        <TouchableOpacity
          className="flex-row items-center justify-center gap-1.5 py-1"
          onPress={() =>
            navigation.navigate('ChapterDetails', {
              classId,
              subjectId,
              chapterId,
            })
          }
          activeOpacity={0.8}
        >
          <MaterialIcons name="menu-book" size={18} color={Colors.primary} />
          <Text className="font-manrope-bold text-[13px] text-primary">Return to Chapter Overview</Text>
        </TouchableOpacity>

        {/* Pager matching Figma Make .pager */}
        <View className="flex-row gap-2.5 mt-1">
          <TouchableOpacity
            className={`flex-1 min-h-[57px] flex-row items-center justify-center gap-2.5 p-2 border border-border rounded-2xl bg-white ${
              !prevSection ? 'opacity-35' : ''
            }`}
            disabled={!prevSection}
            onPress={() =>
              prevSection &&
              navigation.navigate('SectionDetails', {
                classId,
                subjectId,
                chapterId,
                sectionId: prevSection.id,
              })
            }
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="arrow-back"
              size={18}
              color={prevSection ? Colors.textPrimary : Colors.textMuted}
            />
            <View>
              <Text className="font-manrope-bold text-[9px] text-textMuted tracking-wider uppercase">PREVIOUS</Text>
              <Text className="font-manrope-extrabold text-xs text-textPrimary">Topic</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            className={`flex-1 min-h-[57px] flex-row items-center justify-center gap-2.5 p-2 border border-border rounded-2xl bg-white ${
              !nextSection ? 'opacity-35' : ''
            }`}
            disabled={!nextSection}
            onPress={() =>
              nextSection &&
              navigation.navigate('SectionDetails', {
                classId,
                subjectId,
                chapterId,
                sectionId: nextSection.id,
              })
            }
            activeOpacity={0.8}
          >
            <View className="items-end">
              <Text className="font-manrope-bold text-[9px] text-textMuted tracking-wider uppercase">NEXT</Text>
              <Text className="font-manrope-extrabold text-xs text-textPrimary">Topic</Text>
            </View>
            <MaterialIcons
              name="arrow-forward"
              size={18}
              color={nextSection ? Colors.textPrimary : Colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};
