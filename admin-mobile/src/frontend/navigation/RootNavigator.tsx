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

const Stack = createNativeStackNavigator<RootStackParamList>();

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
            component={isTeacher ? TeacherHomeScreen : AdminHomeScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen name="AddAccount" component={AddAccountScreen} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          <Stack.Screen name="Attendance" component={AttendanceUploadScreen} />
          <Stack.Screen name="Announcements" component={AnnouncementsScreen} />
          <Stack.Screen name="Doubts" component={DoubtsScreen} />
          <Stack.Screen name="Activities" component={ActivitiesScreen} />
          <Stack.Screen name="Materials" component={MaterialsScreen} />
          {!isTeacher ? <Stack.Screen name="Management" component={ManagementScreen} /> : null}
          {!isTeacher ? <Stack.Screen name="Results" component={ResultsScreen} /> : null}
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
};

export default RootNavigator;
