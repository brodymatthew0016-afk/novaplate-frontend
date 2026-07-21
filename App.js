import React, { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Import screens
import LoginScreen from './screens/LoginScreen';
import LoginFormScreen from './screens/LoginFormScreen';
import SignupScreen from './screens/SignupScreen';
import DashboardScreen from './screens/DashboardScreen';
import MenuSelectionScreen from './screens/MenuSelectionScreen';
import SettingsScreen from './screens/SettingsScreen';
import FoodDetailScreen from './screens/FoodDetailScreen';
import HallMenuScreen from './screens/HallMenuScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error('Error checking auth:', error);
    }
    setIsLoading(false);
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <Text>Loading...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ gestureEnabled: false, animation: 'none' }}>
        {!isAuthenticated ? (
          <>
          
            <Stack.Screen
              name="Login"
              options={{ headerShown: false }}
            >
              {(props) => <LoginScreen {...props} setIsAuthenticated={setIsAuthenticated} />}
            </Stack.Screen>
            <Stack.Screen
              name="LoginForm"
              options={{ headerShown: false }}
            >
              {(props) => <LoginFormScreen {...props} setIsAuthenticated={setIsAuthenticated} />}
            </Stack.Screen>
            <Stack.Screen
              name="Signup"
              options={{ headerShown: false }}
            >
              {(props) => <SignupScreen {...props} setIsAuthenticated={setIsAuthenticated} />}
            </Stack.Screen>
          </>
        ) : (
          <>
            <Stack.Screen
              name="Dashboard"
              options={{ headerShown: false }}
            >
              {(props) => (
                <DashboardScreen
                  {...props}
                  route={{
                    ...props.route,
                    params: {
                      ...props.route?.params,
                      setIsAuthenticated
                    }
                  }}
                />
              )}
            </Stack.Screen>
            <Stack.Screen
              name="MenuSelection"
              component={MenuSelectionScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen name="HallMenu" component={HallMenuScreen} options={{ headerShown: false }} />
            <Stack.Screen name="FoodDetail" component={FoodDetailScreen} options={{ headerShown: false }} />           
            <Stack.Screen
              name="Settings"
              options={{ headerShown: false }}
            >
              {(props) => (
                <SettingsScreen
                  {...props}
                  route={{
                    ...props.route,
                    params: {
                      ...props.route?.params,
                      setIsAuthenticated
                    }
                  }}
                />
              )}
            </Stack.Screen>
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}