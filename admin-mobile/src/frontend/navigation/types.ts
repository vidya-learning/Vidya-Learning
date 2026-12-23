export type RootStackParamList = {
  Loading: undefined;
  Login: undefined;
  Signup: undefined;
  Home: undefined;
  AddAccount: { role: 'STUDENT' | 'TEACHER' };
  BulkImport: { role?: 'STUDENT' | 'TEACHER' } | undefined;
  EditProfile: undefined;
  SuperAdminLogin: undefined;
  SuperAdminHome: undefined;
  SuperAdminCreateOrganisation: undefined;
  Attendance: undefined;
  Announcements: undefined;
  Results: undefined;
  Doubts: undefined;
  Activities: undefined;
  Materials: undefined;
  Management: { mode?: 'accounts' | 'assignments' | 'curriculum' | 'school' | 'settings' | 'events' } | undefined;
};
