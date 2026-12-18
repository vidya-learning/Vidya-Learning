/**
 * Pure helpers describing how student screens map onto the persistent bottom
 * tab navigator. Kept free of React Native imports so it can be unit tested.
 */

export type TabRootScreen = 'Home' | 'Learn' | 'Profile';
export type MainTabRouteName = 'HomeTab' | 'LearnTab' | 'ProfileTab';

/** id given to the main Tab.Navigator so nested stacks can reach it. */
export const MAIN_TAB_ID = 'MainTabs';

export const TAB_FOR_TAB_ROOT: Record<TabRootScreen, MainTabRouteName> = {
  Home: 'HomeTab',
  Learn: 'LearnTab',
  Profile: 'ProfileTab',
};

export const ROOT_SCREEN_FOR_TAB: Record<MainTabRouteName, TabRootScreen> = {
  HomeTab: 'Home',
  LearnTab: 'Learn',
  ProfileTab: 'Profile',
};

export interface MainTabMeta {
  route: MainTabRouteName;
  root: TabRootScreen;
  label: string;
  icon: string;
  accessibilityLabel: string;
}

export const MAIN_TABS: MainTabMeta[] = [
  {
    route: 'HomeTab',
    root: 'Home',
    label: 'Home',
    icon: 'home',
    accessibilityLabel: 'Home tab',
  },
  {
    route: 'LearnTab',
    root: 'Learn',
    label: 'Learn',
    icon: 'auto-stories',
    accessibilityLabel: 'Learn tab',
  },
  {
    route: 'ProfileTab',
    root: 'Profile',
    label: 'Profile',
    icon: 'person',
    accessibilityLabel: 'Profile tab',
  },
];

export function getTabForTabRoot(screen: string): MainTabRouteName | undefined {
  return (TAB_FOR_TAB_ROOT as Record<string, MainTabRouteName | undefined>)[screen];
}

export function isTabRootScreen(screen: string): screen is TabRootScreen {
  return getTabForTabRoot(screen) != null;
}

export function getMainTabMeta(routeName: string): MainTabMeta | undefined {
  return MAIN_TABS.find((tab) => tab.route === routeName);
}
