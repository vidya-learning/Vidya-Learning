import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import Colors from '../constants/colors';

import { AdminLoginScreen } from '../screens/AdminLoginScreen';
import { AdminSignupScreen } from '../screens/AdminSignupScreen';
import { AdminHomeScreen } from '../screens/AdminHomeScreen';
import { TeacherHomeScreen } from '../screens/TeacherHomeScreen';
import { AddAccountScreen } from '../screens/AddAccountScreen';
import { BulkAccountsScreen } from '../screens/BulkAccountsScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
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
  const loading = admin.loading;
  const email = (admin.user?.email ?? '').trim().toLowerCase();
  const isTeacher =
    !email.startsWith('principal@') &&
    (admin.user?.role === 'TEACHER' || email.startsWith('teacher'));

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.surface },
        animation: 'default',
      }}
    >
      {loading ? (
        <Stack.Screen name="Loading" component={LoadingScreen} options={{ animation: 'none' }} />
      ) : !admin.isAuthenticated ? (
        <Stack.Group>
          <Stack.Screen name="Login" component={AdminLoginScreen} options={{ animation: 'none' }} />
          <Stack.Screen name="Signup" component={AdminSignupScreen} />
        </Stack.Group>
      ) : (
        <Stack.Group>
          <Stack.Screen
            name="Home"
            component={isTeacher ? TeacherHomeScreen : AdminHomeScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen name="AddAccount" component={AddAccountScreen} />
          <Stack.Screen name="BulkAccounts" component={BulkAccountsScreen} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          <Stack.Screen name="Announcements" component={AnnouncementsScreen} />
          <Stack.Screen name="Results" component={ResultsScreen} />
          <Stack.Screen name="Doubts" component={DoubtsScreen} />
          <Stack.Screen name="Activities" component={ActivitiesScreen} />
          <Stack.Screen name="Materials" component={MaterialsScreen} />
          <Stack.Screen name="Management" component={ManagementScreen} />
          {isTeacher ? <Stack.Screen name="Attendance" component={AttendanceUploadScreen} /> : null}
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
};

export default RootNavigator;

