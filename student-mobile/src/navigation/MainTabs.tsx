import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { BottomNav, type BottomNavTab } from '../components/navigation/BottomNav';
import { MAIN_TAB_ID } from './routes';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';
import type { AppNavigationLike } from './navigateTo';

import { DashboardScreen } from '../screens/DashboardScreen';
import { LearnScreen } from '../screens/LearnScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MyLearningScreen } from '../screens/MyLearningScreen';
import { BookmarksScreen } from '../screens/BookmarksScreen';
import { LearningHubScreen } from '../screens/LearningHubScreen';
import { ClassSubjectsScreen } from '../screens/ClassSubjectsScreen';
import { SubjectIndexScreen } from '../screens/SubjectIndexScreen';
import { ChapterDetailsScreen } from '../screens/ChapterDetailsScreen';
import { SectionDetailsScreen } from '../screens/SectionDetailsScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { NotificationDetailScreen } from '../screens/NotificationDetailScreen';
import { ContactUsScreen } from '../screens/ContactUsScreen';
import { AttendanceScreen } from '../screens/AttendanceScreen';
import { ResultsScreen } from '../screens/ResultsScreen';
import { StudentOnboardingScreen } from '../screens/StudentOnboardingScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const HomeStack = createNativeStackNavigator<RootStackParamList>();
const LearnStack = createNativeStackNavigator<RootStackParamList>();
const ProfileStack = createNativeStackNavigator<RootStackParamList>();

const stackScreenOptions = {
  headerShown: false,
  animation: 'slide_from_right' as const,
  animationDuration: 260,
  gestureEnabled: true,
  contentStyle: { backgroundColor: Colors.white },
};

type WrappedScreenProps = Record<string, unknown>;

const withBottomNav = (
  Screen: React.ComponentType<WrappedScreenProps>,
  activeTab: BottomNavTab
): React.FC<WrappedScreenProps> => {
  const ScreenWithBottomNav: React.FC<WrappedScreenProps> = (props) => (
    <View className="flex-1 bg-white">
      <Screen {...props} />
      <BottomNav
        activeTab={activeTab}
        navigation={props.navigation as AppNavigationLike}
      />
    </View>
  );
  return ScreenWithBottomNav;
};

const HomeScreenWithNav = withBottomNav(
  DashboardScreen as unknown as React.ComponentType<WrappedScreenProps>,
  'Home'
);
const LearnScreenWithNav = withBottomNav(
  LearnScreen as unknown as React.ComponentType<WrappedScreenProps>,
  'Learn'
);
const ProfileScreenWithNav = withBottomNav(
  ProfileScreen as unknown as React.ComponentType<WrappedScreenProps>,
  'Profile'
);

/**
 * Secondary screens are registered in every tab stack so they open on top of
 * the tab the student is currently viewing. Back returns to the previous
 * screen in that tab and the bottom navigation stays visible the whole time.
 */
const commonScreens = (
  Stack: ReturnType<typeof createNativeStackNavigator<RootStackParamList>>,
  activeTab: BottomNavTab
) => (
  <>
    <Stack.Screen name="Notifications" component={withBottomNav(NotificationsScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="NotificationDetail" component={withBottomNav(NotificationDetailScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="Attendance" component={withBottomNav(AttendanceScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="Results" component={withBottomNav(ResultsScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="Bookmarks" component={withBottomNav(BookmarksScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="MyLearning" component={withBottomNav(MyLearningScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="LearningHub" component={withBottomNav(LearningHubScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="ClassSubjects" component={withBottomNav(ClassSubjectsScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="SubjectIndex" component={withBottomNav(SubjectIndexScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="ChapterDetails" component={withBottomNav(ChapterDetailsScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
    <Stack.Screen name="SectionDetails" component={withBottomNav(SectionDetailsScreen as unknown as React.ComponentType<WrappedScreenProps>, activeTab)} />
  </>
);

const HomeStackNavigator: React.FC = () => (
  <HomeStack.Navigator initialRouteName="Home" screenOptions={stackScreenOptions}>
    <HomeStack.Screen name="Home" component={HomeScreenWithNav} options={{ animation: 'fade' }} />
    {commonScreens(HomeStack, 'Home')}
  </HomeStack.Navigator>
);

const LearnStackNavigator: React.FC = () => (
  <LearnStack.Navigator initialRouteName="Learn" screenOptions={stackScreenOptions}>
    <LearnStack.Screen name="Learn" component={LearnScreenWithNav} options={{ animation: 'fade' }} />
    {commonScreens(LearnStack, 'Learn')}
  </LearnStack.Navigator>
);

const ProfileStackNavigator: React.FC = () => (
  <ProfileStack.Navigator initialRouteName="Profile" screenOptions={stackScreenOptions}>
    <ProfileStack.Screen name="Profile" component={ProfileScreenWithNav} options={{ animation: 'fade' }} />
    <ProfileStack.Screen
      name="ContactUs"
      component={withBottomNav(
        ContactUsScreen as unknown as React.ComponentType<WrappedScreenProps>,
        'Profile'
      )}
    />
    <ProfileStack.Screen
      name="StudentOnboarding"
      component={StudentOnboardingScreen}
      options={{ animation: 'slide_from_bottom' }}
    />
    {commonScreens(ProfileStack, 'Profile')}
  </ProfileStack.Navigator>
);

export const MainTabs: React.FC = () => (
  <Tab.Navigator
    id={MAIN_TAB_ID}
    initialRouteName="HomeTab"
    backBehavior="history"
  tabBar={() => null}
    screenOptions={{
      headerShown: false,
      animation: 'fade',
      sceneStyle: { backgroundColor: Colors.white },
      lazy: true,
    }}
  >
    <Tab.Screen name="HomeTab" component={HomeStackNavigator} options={{ title: 'Home' }} />
    <Tab.Screen name="LearnTab" component={LearnStackNavigator} options={{ title: 'Learn' }} />
    <Tab.Screen
      name="ProfileTab"
      component={ProfileStackNavigator}
      options={{ title: 'Profile' }}
    />
  </Tab.Navigator>
);
