import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { useAuth } from '../hooks/useAuth';
import { useAppSelector } from '../store';
import Colors from '../constants/colors';
import { MAIN_TAB_ID } from './routes';
import { MainTabs } from './MainTabs';

import { LoginScreen } from '../screens/LoginScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { StudentOnboardingScreen } from '../screens/StudentOnboardingScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const LoadingScreen: React.FC = () => (
  <View
    style={{
      flex: 1,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <ActivityIndicator size="large" color={Colors.primary} />
  </View>
);

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isOnboarded, loading: authLoading } = useAuth();
  const profileIsOnboarded = useAppSelector((state) => state.student.profile?.isOnboarded);

  const needsOnboarding = isAuthenticated && !(profileIsOnboarded || isOnboarded);

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.white },
        animation: 'fade',
      }}
    >
      {authLoading ? (
        <Stack.Screen
          name="Loading"
          component={LoadingScreen}
          options={{ animation: 'none' }}
        />
      ) : !isAuthenticated ? (
        <>
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ animation: 'fade' }}
          />
          <Stack.Screen
            name="ForgotPassword"
            component={ForgotPasswordScreen}
            options={{ animation: 'slide_from_right' }}
          />
        </>
      ) : needsOnboarding ? (
        <Stack.Screen
          name="StudentOnboarding"
          component={StudentOnboardingScreen}
          options={{ animation: 'fade' }}
        />
      ) : (
        <Stack.Screen
          name="Main"
          component={MainTabs}
          options={{ animation: 'fade' }}
        />
      )}
    </Stack.Navigator>
  );
};

export { MAIN_TAB_ID };
