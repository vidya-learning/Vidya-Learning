import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import { useSuperAdminAuth } from '../../backend/hooks/useSuperAdminAuth';
import Colors from '../constants/colors';
import { SuperAdminLoginScreen } from '../screens/SuperAdminLoginScreen';
import { SuperAdminHomeScreen } from '../screens/SuperAdminHomeScreen';
import { SuperAdminOrganisationsScreen } from '../screens/SuperAdminOrganisationsScreen';
import { SuperAdminCreateOrganisationScreen } from '../screens/SuperAdminCreateOrganisationScreen';
import { SuperAdminEditOrganisationScreen } from '../screens/SuperAdminEditOrganisationScreen';
import { PlatformManagementScreen } from '../screens/PlatformManagementScreen';
const Stack = createNativeStackNavigator<RootStackParamList>();
const LoadingScreen: React.FC = () => <View style={{flex:1,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={Colors.primary}/></View>;
export const RootNavigator: React.FC = () => {
 const auth = useSuperAdminAuth();
 return <Stack.Navigator screenOptions={{headerShown:false,contentStyle:{backgroundColor:Colors.surface}}}>
 {auth.loading ? <Stack.Screen name="Loading" component={LoadingScreen}/> : auth.isAuthenticated ? <>
 <Stack.Screen name="SuperAdminHome" component={SuperAdminHomeScreen}/>
 <Stack.Screen name="SuperAdminOrganisations" component={SuperAdminOrganisationsScreen}/>
 <Stack.Screen name="SuperAdminCreateOrganisation" component={SuperAdminCreateOrganisationScreen}/>
 <Stack.Screen name="SuperAdminEditOrganisation" component={SuperAdminEditOrganisationScreen}/>
 <Stack.Screen name="PlatformManagement" component={PlatformManagementScreen}/>
 </> : <Stack.Screen name="SuperAdminLogin" component={SuperAdminLoginScreen}/> }
 </Stack.Navigator>;
};
export default RootNavigator;
