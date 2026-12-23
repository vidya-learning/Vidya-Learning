export type RootStackParamList = {
  Loading: undefined;
  Login: undefined;
  Signup: undefined;
  Home: undefined;
  AddAccount: { role: 'STUDENT' | 'TEACHER' };
  EditProfile: undefined;
  SuperAdminLogin: undefined;
  SuperAdminHome: undefined;
  SuperAdminOrganisations: undefined;
  SuperAdminCreateOrganisation: undefined;
  SuperAdminEditOrganisation: { organisationId: string };
  Attendance: undefined;
  Announcements: undefined;
  Results: undefined;
  Doubts: undefined;
  Activities: undefined;
  Materials: undefined;
  Management: { mode?: 'accounts' | 'assignments' | 'curriculum' | 'school' | 'settings' | 'events' } | undefined;
};

