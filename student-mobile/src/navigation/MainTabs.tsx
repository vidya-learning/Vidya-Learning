import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { AppTabBar } from '../components/navigation/AppTabBar';
import { MAIN_TAB_ID } from './routes';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';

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

/**
 * Secondary screens are registered in every tab stack so they open on top of
 * the tab the student is currently viewing. Back returns to the previous
 * screen in that tab and the bottom navigation stays visible the whole time.
 */
const commonScreens = (
  Stack: ReturnType<typeof createNativeStackNavigator<RootStackParamList>>
) => (
  <>
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="NotificationDetail" component={NotificationDetailScreen} />
    <Stack.Screen name="Attendance" component={AttendanceScreen} />
    <Stack.Screen name="Results" component={ResultsScreen} />
    <Stack.Screen name="Bookmarks" component={BookmarksScreen} />
    <Stack.Screen name="MyLearning" component={MyLearningScreen} />
    <Stack.Screen name="LearningHub" component={LearningHubScreen} />
    <Stack.Screen name="ClassSubjects" component={ClassSubjectsScreen} />
    <Stack.Screen name="SubjectIndex" component={SubjectIndexScreen} />
    <Stack.Screen name="ChapterDetails" component={ChapterDetailsScreen} />
    <Stack.Screen name="SectionDetails" component={SectionDetailsScreen} />
  </>
);

const HomeStackNavigator: React.FC = () => (
  <HomeStack.Navigator initialRouteName="Home" screenOptions={stackScreenOptions}>
    <HomeStack.Screen name="Home" component={DashboardScreen} options={{ animation: 'fade' }} />
    {commonScreens(HomeStack)}
  </HomeStack.Navigator>
);

const LearnStackNavigator: React.FC = () => (
  <LearnStack.Navigator initialRouteName="Learn" screenOptions={stackScreenOptions}>
    <LearnStack.Screen name="Learn" component={LearnScreen} options={{ animation: 'fade' }} />
    {commonScreens(LearnStack)}
  </LearnStack.Navigator>
);

const ProfileStackNavigator: React.FC = () => (
  <ProfileStack.Navigator initialRouteName="Profile" screenOptions={stackScreenOptions}>
    <ProfileStack.Screen name="Profile" component={ProfileScreen} options={{ animation: 'fade' }} />
    <ProfileStack.Screen name="ContactUs" component={ContactUsScreen} />
    <ProfileStack.Screen
      name="StudentOnboarding"
      component={StudentOnboardingScreen}
      options={{ animation: 'slide_from_bottom' }}
    />
    {commonScreens(ProfileStack)}
  </ProfileStack.Navigator>
);

export const MainTabs: React.FC = () => (
  <Tab.Navigator
    id={MAIN_TAB_ID}
    initialRouteName="HomeTab"
    backBehavior="history"
    tabBar={(props) => <AppTabBar {...props} />}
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
