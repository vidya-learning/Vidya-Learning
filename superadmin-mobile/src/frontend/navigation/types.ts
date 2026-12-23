export type RootStackParamList = {
  Loading: undefined;
  SuperAdminLogin: undefined;
  SuperAdminHome: undefined;
  SuperAdminOrganisations: undefined;
  SuperAdminCreateOrganisation: undefined;
  SuperAdminEditOrganisation: { organisationId: string };
  PlatformManagement: { mode?: 'accounts' | 'settings' | 'events' } | undefined;
};
