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
import { EditProfileScreen } from '../screens/EditProfileScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const LoadingScreen: React.FC = () => (
  <View style={{ flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
    <ActivityIndicator size="large" color={Colors.primary} />
  </View>
);

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, loading, user } = useAdminAuth();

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
        </Stack.Group>
      ) : (
        <Stack.Group>
          <Stack.Screen
            name="Home"
            component={user?.role === 'TEACHER' ? TeacherHomeScreen : AdminHomeScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen name="AddAccount" component={AddAccountScreen} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
};

export default RootNavigator;
