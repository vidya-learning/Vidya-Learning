import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabRootScreen = 'Home' | 'Learn' | 'Profile';

export type MainTabRouteName = 'HomeTab' | 'LearnTab' | 'ProfileTab';

/**
 * Flat screen map shared by every tab stack so secondary screens can be pushed
 * from whichever tab the student is currently on (keeping that tab active and
 * preserving back-to-previous-screen behaviour).
 */
export type RootStackParamList = {
  Loading?: undefined;
  Login?: undefined;
  ForgotPassword?: undefined;
  Main:
    | {
        screen?: string;
        params?: Record<string, unknown>;
      }
    | undefined;
  StudentOnboarding: { isEdit?: boolean; step?: number } | undefined;
  Home: undefined;
  Learn: undefined;
  Profile: undefined;
  MyLearning: undefined;
  Bookmarks: undefined;
  LearningHub:
    | {
        classId?: string;
        subjectId?: string;
        chapterId?: string;
        sectionId?: string;
      }
    | undefined;
  ClassSubjects: { classId: string };
  SubjectIndex: { classId: string; subjectId: string };
  ChapterDetails: { classId: string; subjectId: string; chapterId: string };
  SectionDetails: { classId: string; subjectId: string; chapterId: string; sectionId: string };
  Notifications: undefined;
  NotificationDetail: { notificationId: string };
  ContactUs: undefined;
  Attendance: undefined;
  Results: undefined;
};

export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<Record<string, unknown>> | undefined;
  LearnTab: NavigatorScreenParams<Record<string, unknown>> | undefined;
  ProfileTab: NavigatorScreenParams<Record<string, unknown>> | undefined;
};
