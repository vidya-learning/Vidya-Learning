import { CURRICULUM_DATA, BOARD_INFO } from '../data/curriculum';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { curriculumApi } from './apiClient';
import { SchoolClass, Subject, Chapter, Section } from '../types/curriculum';
export { BOARD_INFO };

// Live PostgreSQL-hydrated cache; starts with static fallback only until API responds or when offline.
let classesCache: SchoolClass[] = CURRICULUM_DATA.map((cls) => ({
  ...cls,
  subjects: [...cls.subjects],
}));
const CURRICULUM_CACHE_KEY = '@vidya_curriculum_cache_v1';
let persistentCacheLoaded = false;

async function loadPersistentCache() {
  if (persistentCacheLoaded) return;
  persistentCacheLoaded = true;
  try {
    const raw = await AsyncStorage.getItem(CURRICULUM_CACHE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as SchoolClass[];
      if (Array.isArray(saved) && saved.length) classesCache = saved;
    }
  } catch {
    // Static curriculum remains available offline.
  }
}

function persistCurriculumCache() {
  void AsyncStorage.setItem(CURRICULUM_CACHE_KEY, JSON.stringify(classesCache)).catch(() => undefined);
}

const loadedClasses = new Set<string>();
const loadedSubjects = new Set<string>();
const loadedChapters = new Set<string>();

function normalizeSection(sec: any, fallback?: Section): Section {
  return {
    ...(fallback || {}),
    id: String(sec.id),
    title: sec.title || fallback?.title || '',
    content: sec.content ?? sec.contentMarkdown ?? fallback?.content ?? '',
    order: Number(sec.order ?? fallback?.order ?? 1),
    durationMinutes: sec.durationMinutes ?? fallback?.durationMinutes,
    summaryPoint: sec.summaryPoint ?? fallback?.summaryPoint,
    keyAxiom: sec.keyAxiom ?? fallback?.keyAxiom,
  };
}

function normalizeChapter(ch: any, fallback?: Chapter): Chapter {
  const incomingSections = Array.isArray(ch.sections) ? ch.sections : null;
  const fallbackSections = fallback?.sections || [];
  const sections: Section[] = incomingSections
    ? incomingSections.map((sec: any) =>
        normalizeSection(
          sec,
          fallbackSections.find((f) => f.id === sec.id)
        )
      )
    : fallbackSections;

  return {
    ...(fallback || {}),
    id: String(ch.id),
    title: ch.title || fallback?.title || '',
    description: ch.description ?? fallback?.description,
    order: Number(ch.order ?? fallback?.order ?? 1),
    unitName: ch.unitName ?? fallback?.unitName,
    durationMinutes: ch.durationMinutes ?? fallback?.durationMinutes,
    learningGoals: Array.isArray(ch.learningGoals)
      ? ch.learningGoals
      : fallback?.learningGoals || [],
    bannerUrl: ch.bannerUrl ?? fallback?.bannerUrl,
    sections,
  };
}

function normalizeSubject(sub: any, fallback?: Subject): Subject {
  const incomingChapters = Array.isArray(sub.chapters) ? sub.chapters : null;
  const fallbackChapters = fallback?.chapters || [];
  const chapters: Chapter[] = incomingChapters
    ? incomingChapters.map((ch: any) =>
        normalizeChapter(
          ch,
          fallbackChapters.find((f) => f.id === ch.id)
        )
      )
    : fallbackChapters;

  return {
    ...(fallback || {}),
    id: String(sub.id),
    name: sub.name || sub.title || fallback?.name || '',
    description: sub.description ?? fallback?.description,
    category: (sub.category || fallback?.category || 'stem') as Subject['category'],
    icon: sub.icon || fallback?.icon || 'menu-book',
    bannerUrl: sub.bannerUrl ?? fallback?.bannerUrl,
    chapters,
  };
}

function upsertClass(cls: any) {
  const idx = classesCache.findIndex((c) => c.id === cls.id);
  if (idx === -1) {
    classesCache = [
      ...classesCache,
      {
        id: String(cls.id),
        grade: Number(cls.grade),
        title: cls.title,
        subtitle: cls.subtitle,
        badge: cls.badge,
        subjects: Array.isArray(cls.subjects) ? cls.subjects : [],
      },
    ];
    return;
  }
  classesCache = classesCache.map((existing, i) =>
    i === idx
      ? {
          ...existing,
          ...cls,
          subjects: Array.isArray(cls.subjects) && cls.subjects.length > 0
            ? cls.subjects
            : existing.subjects,
        }
      : existing
  );
}

function upsertSubject(classId: string, rawSubject: any) {
  const clsIdx = classesCache.findIndex((c) => c.id === classId);
  if (clsIdx === -1) return;
  const existingSubjects = classesCache[clsIdx].subjects;
  const subIdx = existingSubjects.findIndex((s) => s.id === rawSubject.id);
  const nextSub = normalizeSubject(
    rawSubject,
    subIdx >= 0 ? existingSubjects[subIdx] : undefined
  );
  const nextSubjects =
    subIdx === -1
      ? [...existingSubjects, nextSub]
      : existingSubjects.map((s, i) => (i === subIdx ? nextSub : s));
  classesCache = classesCache.map((c, i) =>
    i === clsIdx ? { ...c, subjects: nextSubjects } : c
  );
}

function upsertChapter(rawChapter: any) {
  const targetSubjectId = String(rawChapter.subjectId || '');
  const targetClassId = rawChapter.classId ? String(rawChapter.classId) : '';

  classesCache = classesCache.map((cls) => {
    if (targetClassId && cls.id !== targetClassId) return cls;
    const subIdx = cls.subjects.findIndex((s) => s.id === targetSubjectId);
    if (subIdx === -1) return cls;
    const sub = cls.subjects[subIdx];
    const chIdx = sub.chapters.findIndex((c) => c.id === rawChapter.id);
    const nextCh = normalizeChapter(
      rawChapter,
      chIdx >= 0 ? sub.chapters[chIdx] : undefined
    );
    const nextChapters =
      chIdx === -1
        ? [...sub.chapters, nextCh]
        : sub.chapters.map((c, i) => (i === chIdx ? nextCh : c));
    const nextSubjects = subIdx >= 0
      ? cls.subjects.map((s, i) => (i === subIdx ? { ...s, chapters: nextChapters } : s))
      : cls.subjects;
    return { ...cls, subjects: nextSubjects };
  });
}

export async function syncClassesFromApi(force = false): Promise<SchoolClass[]> {
  await loadPersistentCache();
  if (!force && loadedClasses.has('__all__')) return classesCache;
  try {
    const apiClasses = await curriculumApi.getClasses();
    if (Array.isArray(apiClasses) && apiClasses.length > 0) {
      apiClasses.forEach(upsertClass);
      loadedClasses.add('__all__');
      persistCurriculumCache();
    }
  } catch {
    // Keep cache when offline
  }
  return classesCache;
}

export async function syncClassCurriculumFromApi(
  classId: string,
  force = false
): Promise<SchoolClass | undefined> {
  if (!classId) return undefined;
  if (!force && loadedClasses.has(classId)) return getClassById(classId);
  try {
    await syncClassesFromApi(force);
    const subjects = await curriculumApi.getSubjectsByClass(classId);
    if (Array.isArray(subjects)) {
      const detailed = await Promise.all(
        subjects.map(async (sub: any) => {
          try {
            const full = await curriculumApi.getSubjectById(sub.id);
            loadedSubjects.add(sub.id);
            return full;
          } catch {
            return sub;
          }
        })
      );
      detailed.forEach((sub) => upsertSubject(classId, sub));
      loadedClasses.add(classId);
    }
  } catch {
    // Keep cache when offline
  }
  return getClassById(classId);
}

export async function syncSubjectFromApi(
  subjectId: string,
  force = false
): Promise<{ subject: Subject; schoolClass: SchoolClass } | undefined> {
  if (!subjectId) return undefined;
  if (!force && loadedSubjects.has(subjectId)) return getSubjectById(subjectId);
  try {
    await syncClassesFromApi();
    const rawSub = await curriculumApi.getSubjectById(subjectId);
    if (rawSub && rawSub.classId) {
      upsertSubject(rawSub.classId, rawSub);
      loadedSubjects.add(subjectId);
    }
  } catch {
    // Keep cache when offline
  }
  return getSubjectById(subjectId);
}

export async function syncChapterFromApi(
  chapterId: string,
  force = false
): Promise<{ chapter: Chapter; subject: Subject; schoolClass: SchoolClass } | undefined> {
  if (!chapterId) return undefined;
  if (!force && loadedChapters.has(chapterId)) return getChapterById(chapterId);
  try {
    const rawChapter = await curriculumApi.getChapterById(chapterId);
    if (rawChapter) {
      if (rawChapter.subjectId && !loadedSubjects.has(rawChapter.subjectId)) {
        await syncSubjectFromApi(rawChapter.subjectId);
      }
      upsertChapter(rawChapter);
      loadedChapters.add(chapterId);
    }
  } catch {
    // Keep cache when offline
  }
  return getChapterById(chapterId);
}

export async function syncSectionFromApi(
  sectionId: string
): Promise<{ section: Section; chapter: Chapter; subject: Subject; schoolClass: SchoolClass } | undefined> {
  if (!sectionId) return undefined;
  try {
    const rawSec = await curriculumApi.getSectionById(sectionId);
    if (rawSec && rawSec.chapterId) {
      await syncChapterFromApi(rawSec.chapterId);
    }
  } catch {
    // Keep cache when offline
  }
  return getSectionById(sectionId);
}

export const getClasses = (): SchoolClass[] => {
  return classesCache;
};

export const getClassById = (classId: string): SchoolClass | undefined => {
  return classesCache.find((c) => c.id === classId);
};

export const getSubjectsByClass = (classId: string): Subject[] => {
  const schoolClass = getClassById(classId);
  return schoolClass ? schoolClass.subjects : [];
};

export const getSubjectById = (
  subjectId: string
): { subject: Subject; schoolClass: SchoolClass } | undefined => {
  for (const schoolClass of classesCache) {
    const subject = schoolClass.subjects.find((s) => s.id === subjectId);
    if (subject) {
      return { subject, schoolClass };
    }
  }
  return undefined;
};

export const getChaptersBySubject = (subjectId: string): Chapter[] => {
  const result = getSubjectById(subjectId);
  return result ? result.subject.chapters : [];
};

export const getChapterById = (
  chapterId: string
): { chapter: Chapter; subject: Subject; schoolClass: SchoolClass } | undefined => {
  for (const schoolClass of classesCache) {
    for (const subject of schoolClass.subjects) {
      const chapter = subject.chapters.find((ch) => ch.id === chapterId);
      if (chapter) {
        return { chapter, subject, schoolClass };
      }
    }
  }
  return undefined;
};

export const getSectionById = (
  sectionId: string
): { section: Section; chapter: Chapter; subject: Subject; schoolClass: SchoolClass } | undefined => {
  for (const schoolClass of classesCache) {
    for (const subject of schoolClass.subjects) {
      for (const chapter of subject.chapters) {
        const section = chapter.sections.find((s) => s.id === sectionId);
        if (section) {
          return { section, chapter, subject, schoolClass };
        }
      }
    }
  }
  return undefined;
};

export const getCurriculumStats = () => {
  const totalClasses = classesCache.length;
  let totalSubjects = 0;
  let totalChapters = 0;

  for (const schoolClass of classesCache) {
    totalSubjects += schoolClass.subjects.length;
    for (const subject of schoolClass.subjects) {
      totalChapters += subject.chapters.length;
    }
  }

  return {
    totalClasses,
    totalSubjects,
    totalChapters,
  };
};

export const getEnrolledClassStats = (classId?: string) => {
  const schoolClass = (classId ? getClassById(classId) : undefined) || classesCache[2] || classesCache[0];
  const totalSubjects = schoolClass ? schoolClass.subjects.length : 0;
  let totalChapters = 0;

  if (schoolClass) {
    for (const subject of schoolClass.subjects) {
      totalChapters += subject.chapters.length;
    }
  }

  return {
    classId: schoolClass?.id || classId || 'class-8',
    grade: schoolClass?.grade || 8,
    title: schoolClass?.title || 'Class 8',
    totalSubjects,
    totalChapters,
    schoolClass,
  };
};

export const searchCurriculum = (query: string, classId?: string) => {
  if (!query || query.trim() === '') return [];
  const lowerQuery = query.toLowerCase().trim();

  const results: {
    type: 'subject' | 'chapter';
    id: string;
    title: string;
    subtitle: string;
    classId: string;
    subjectId: string;
    chapterId?: string;
  }[] = [];

  const classesToSearch = classId
    ? classesCache.filter((c) => c.id === classId)
    : classesCache;

  for (const c of classesToSearch) {
    for (const s of c.subjects) {
      if (s.name.toLowerCase().includes(lowerQuery) || s.description?.toLowerCase().includes(lowerQuery)) {
        results.push({
          type: 'subject',
          id: s.id,
          title: s.name,
          subtitle: `${c.title} • ${s.chapters.length} Chapters`,
          classId: c.id,
          subjectId: s.id,
        });
      }

      for (const ch of s.chapters) {
        if (
          ch.title.toLowerCase().includes(lowerQuery) ||
          ch.description?.toLowerCase().includes(lowerQuery) ||
          ch.sections.some((sec) => sec.title.toLowerCase().includes(lowerQuery))
        ) {
          results.push({
            type: 'chapter',
            id: ch.id,
            title: ch.title,
            subtitle: `${c.title} • ${s.name} • ${ch.unitName || 'Chapter'}`,
            classId: c.id,
            subjectId: s.id,
            chapterId: ch.id,
          });
        }
      }
    }
  }

  return results;
};

export const getBoardInfo = () => BOARD_INFO;
