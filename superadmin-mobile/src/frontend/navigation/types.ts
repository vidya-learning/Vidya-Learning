import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Loading: undefined;
  SuperAdminLogin: undefined;
  SuperAdminTabs: undefined;
  SuperAdminCreateOrganisation: undefined;
  SuperAdminEditOrganisation: { organisationId: string };
  PlatformManagement: { mode?: 'accounts' | 'settings' | 'events' } | undefined;
};

export type SuperAdminTabName = 'Home' | 'Organisations' | 'Accounts' | 'AppSettings';

export type SuperAdminTabParamList = {
  Home: undefined;
  Organisations: undefined;
  Accounts: undefined;
  AppSettings: undefined;
};

export type SuperAdminRootNavigation = NativeStackNavigationProp<RootStackParamList, keyof RootStackParamList>;

export type SuperAdminTabScreenProps = {
  rootNavigation: SuperAdminRootNavigation;
};
