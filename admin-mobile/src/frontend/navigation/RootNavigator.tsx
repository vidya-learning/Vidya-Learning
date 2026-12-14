import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import { useAdminAuth } from '../../backend/hooks/useAdminAuth';
import Colors from '../constants/colors';

import { AdminLoginScreen } from '../screens/AdminLoginScreen';
import { AdminSignupScreen } from '../screens/AdminSignupScreen';
import { AdminHomeScreen } from '../screens/AdminHomeScreen';
import { TeacherLoginScreen } from '../screens/TeacherLoginScreen';
import { TeacherSignupScreen } from '../screens/TeacherSignupScreen';
import { TeacherHomeScreen } from '../screens/TeacherHomeScreen';
import { AttendanceUploadScreen } from '../screens/AttendanceUploadScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const LoadingScreen: React.FC = () => (
  <View style={{ flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
    <ActivityIndicator size="large" color={Colors.primary} />
  </View>
);

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, loading, user } = useAdminAuth();
  const isTeacher = user?.role === 'TEACHER';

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
      ) : !isAuthenticated ? (
        <Stack.Group>
          <Stack.Screen name="Login" component={AdminLoginScreen} options={{ animation: 'none' }} />
          <Stack.Screen name="Signup" component={AdminSignupScreen} />
          <Stack.Screen name="TeacherLogin" component={TeacherLoginScreen} options={{ animation: 'none' }} />
          <Stack.Screen name="TeacherSignup" component={TeacherSignupScreen} />
        </Stack.Group>
      ) : isTeacher ? (
        <Stack.Group>
          <Stack.Screen name="TeacherHome" component={TeacherHomeScreen} options={{ animation: 'fade' }} />
          <Stack.Screen name="Attendance" component={AttendanceUploadScreen} />
        </Stack.Group>
      ) : (
        <Stack.Group>
          <Stack.Screen name="Home" component={AdminHomeScreen} options={{ animation: 'fade' }} />
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
};

export default RootNavigator;
