import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import Colors from '../constants/colors';

import { AdminLoginScreen } from '../screens/AdminLoginScreen';
import { AdminSignupScreen } from '../screens/AdminSignupScreen';
import { AdminHomeScreen } from '../screens/AdminHomeScreen';
import { TeacherHomeScreen } from '../screens/TeacherHomeScreen';
import { AddAccountScreen } from '../screens/AddAccountScreen';
import { BulkImportScreen } from '../screens/BulkImportScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { SuperAdminLoginScreen } from '../screens/SuperAdminLoginScreen';
import { SuperAdminHomeScreen } from '../screens/SuperAdminHomeScreen';
import { SuperAdminCreateOrganisationScreen } from '../screens/SuperAdminCreateOrganisationScreen';
import { AttendanceUploadScreen } from '../screens/AttendanceUploadScreen';
import { AnnouncementsScreen } from '../screens/AnnouncementsScreen';
import { ResultsScreen } from '../screens/ResultsScreen';
import { DoubtsScreen } from '../screens/DoubtsScreen';
import { ActivitiesScreen } from '../screens/ActivitiesScreen';
import { MaterialsScreen } from '../screens/MaterialsScreen';
import { ManagementScreen } from '../screens/ManagementScreen';
import { AdminBottomNav, TeacherCreateActivityButton } from '../components/AdminBottomNav';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

const Stack = createNativeStackNavigator<RootStackParamList>();

const withStaffNav = (
  Screen: React.ComponentType<any>,
  activeTab: 'Home' | 'Workspace' | 'Profile',
  isTeacher: boolean
): React.ComponentType<any> => {
  const StaffScreen: React.FC<any> = (props) => (
    <View style={{ flex: 1, backgroundColor: Colors.white }}>
      <Screen {...props} />
      <AdminBottomNav
        activeTab={activeTab}
        isTeacher={isTeacher}
        navigation={
          props.navigation as NativeStackNavigationProp<RootStackParamList>
        }
      />
      {isTeacher && activeTab === 'Home' ? (
        <TeacherCreateActivityButton
          navigation={
            props.navigation as NativeStackNavigationProp<RootStackParamList>
          }
        />
      ) : null}
    </View>
  );
  return StaffScreen;
};

const LoadingScreen: React.FC = () => (
  <View style={{ flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
    <ActivityIndicator size="large" color={Colors.primary} />
  </View>
);

export const RootNavigator: React.FC = () => {
  const admin = useAdminAuth();
  const superAdmin = useSuperAdminAuth();
  const loading = admin.loading || superAdmin.loading;
  const isTeacher = admin.user?.role === 'TEACHER';

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.surface },
        animation: 'slide_from_right',
        animationDuration: 260,
        gestureEnabled: true,
      }}
    >
      {loading ? (
        <Stack.Screen name="Loading" component={LoadingScreen} options={{ animation: 'none' }} />
      ) : superAdmin.isAuthenticated ? (
        <Stack.Group>
          <Stack.Screen
            name="SuperAdminHome"
            component={SuperAdminHomeScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen name="Management" component={ManagementScreen} />
          <Stack.Screen
            name="SuperAdminCreateOrganisation"
            component={SuperAdminCreateOrganisationScreen}
          />
        </Stack.Group>
      ) : !admin.isAuthenticated ? (
        <Stack.Group>
          <Stack.Screen name="Login" component={AdminLoginScreen} options={{ animation: 'none' }} />
          <Stack.Screen name="Signup" component={AdminSignupScreen} />
          <Stack.Screen name="SuperAdminLogin" component={SuperAdminLoginScreen} />
        </Stack.Group>
      ) : (
        <Stack.Group>
          <Stack.Screen
            name="Home"
            component={withStaffNav(
              isTeacher ? TeacherHomeScreen : AdminHomeScreen,
              'Home',
              isTeacher
            )}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen name="AddAccount" component={withStaffNav(AddAccountScreen, 'Workspace', isTeacher)} />
          <Stack.Screen name="EditProfile" component={withStaffNav(EditProfileScreen, 'Profile', isTeacher)} />
          <Stack.Screen name="Attendance" component={withStaffNav(AttendanceUploadScreen, 'Workspace', isTeacher)} />
          <Stack.Screen name="Announcements" component={withStaffNav(AnnouncementsScreen, 'Workspace', isTeacher)} />
          <Stack.Screen name="Doubts" component={withStaffNav(DoubtsScreen, 'Workspace', isTeacher)} />
          <Stack.Screen name="Activities" component={withStaffNav(ActivitiesScreen, 'Workspace', isTeacher)} />
          <Stack.Screen name="Materials" component={withStaffNav(MaterialsScreen, 'Workspace', isTeacher)} />
          {!isTeacher ? <Stack.Screen name="BulkImport" component={withStaffNav(BulkImportScreen, 'Workspace', false)} /> : null}
          {!isTeacher ? <Stack.Screen name="Management" component={withStaffNav(ManagementScreen, 'Workspace', false)} /> : null}
          {!isTeacher ? <Stack.Screen name="Results" component={withStaffNav(ResultsScreen, 'Workspace', false)} /> : null}
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
};

export default RootNavigator;
