import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { SuperAdminTopBar } from '../components/SuperAdminTopBar';
import { SuperAdminBottomNav } from '../components/SuperAdminBottomNav';
import { SuperAdminHomeScreen } from '../screens/SuperAdminHomeScreen';
import { SuperAdminOrganisationsScreen } from '../screens/SuperAdminOrganisationsScreen';
import { SuperAdminAccountsScreen } from '../screens/SuperAdminAccountsScreen';
import { SuperAdminAppSettingsScreen } from '../screens/SuperAdminAppSettingsScreen';
import type {
  RootStackParamList,
  SuperAdminTabName,
  SuperAdminTabParamList,
} from './types';

const Tab = createBottomTabNavigator<SuperAdminTabParamList>();

type Props = NativeStackScreenProps<RootStackParamList, 'SuperAdminTabs'>;

const HEADERS: Record<SuperAdminTabName, { title: string; subtitle: string }> = {
  Home: { title: 'Home', subtitle: 'Platform overview and activity' },
  Organisations: { title: 'Organisations', subtitle: 'Create, modify and deactivate schools' },
  Accounts: { title: 'Accounts', subtitle: 'Inspect accounts by organisation' },
  AppSettings: { title: 'App settings', subtitle: 'Logs, security, notifications and history' },
};

const TabChrome: React.FC<{
  tab: SuperAdminTabName;
  children: React.ReactNode;
}> = ({ tab, children }) => {
  const tabNavigation = useNavigation<BottomTabNavigationProp<SuperAdminTabParamList>>();
  const header = HEADERS[tab];
  return (
    <View className="flex-1 bg-white">
      <SuperAdminTopBar title={header.title} subtitle={header.subtitle} />
      <View className="flex-1">{children}</View>
      <SuperAdminBottomNav activeTab={tab} onSelect={(target) => tabNavigation.navigate(target)} />
    </View>
  );
};

export const SuperAdminTabs: React.FC<Props> = ({ navigation: rootNavigation }) => (
  <Tab.Navigator
    id="super-admin-tabs"
    initialRouteName="Home"
    backBehavior="history"
    tabBar={() => null}
    screenOptions={{
      headerShown: false,
      animation: 'fade',
      sceneStyle: { backgroundColor: Colors.white },
      lazy: true,
    }}
  >
    <Tab.Screen name="Home">
      {() => (
        <TabChrome tab="Home">
          <SuperAdminHomeScreen rootNavigation={rootNavigation} />
        </TabChrome>
      )}
    </Tab.Screen>
    <Tab.Screen name="Organisations">
      {() => (
        <TabChrome tab="Organisations">
          <SuperAdminOrganisationsScreen rootNavigation={rootNavigation} />
        </TabChrome>
      )}
    </Tab.Screen>
    <Tab.Screen name="Accounts">
      {() => (
        <TabChrome tab="Accounts">
          <SuperAdminAccountsScreen rootNavigation={rootNavigation} />
        </TabChrome>
      )}
    </Tab.Screen>
    <Tab.Screen name="AppSettings">
      {() => (
        <TabChrome tab="AppSettings">
          <SuperAdminAppSettingsScreen rootNavigation={rootNavigation} />
        </TabChrome>
      )}
    </Tab.Screen>
  </Tab.Navigator>
);

export default SuperAdminTabs;
