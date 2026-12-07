import React from 'react';
import { ActivityIndicator, StatusBar, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme, Theme as NavTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AppProvider, useApp } from './src/store';
import Icon from './src/icons';
import { Toast } from './src/components';
import type { IconName } from './src/types';
import Auth from './src/screens/Auth';
import Home from './src/screens/Home';
import Library from './src/screens/Library';
import Search from './src/screens/Search';
import Loans from './src/screens/Loans';
import Stats from './src/screens/Stats';
import Social from './src/screens/Social';
import Profile from './src/screens/Profile';

const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<string, IconName> = {
  'Início': 'home',
  Biblioteca: 'book',
  Buscar: 'search',
  Empréstimos: 'swap',
  Stats: 'stats',
  Social: 'users',
  Perfil: 'user',
};

function Root() {
  const { ready, token, theme, mode } = useApp();
  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: theme.bg }}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }
  if (!token) return <Auth />;
  const navTheme: NavTheme = {
    ...DefaultTheme,
    dark: mode === 'dark',
    colors: { ...DefaultTheme.colors, background: theme.bg, card: theme.modal, text: theme.text, border: theme.border, primary: theme.accent },
  };
  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: { backgroundColor: theme.modal, borderTopColor: theme.border, height: 64, paddingBottom: 8, paddingTop: 6 },
          tabBarActiveTintColor: theme.accent2,
          tabBarInactiveTintColor: theme.muted,
          tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
          tabBarIcon: ({ color }) => <Icon name={TAB_ICONS[route.name] ?? 'home'} size={22} color={color} />,
        })}
      >
        <Tab.Screen name="Início" component={Home} />
        <Tab.Screen name="Biblioteca" component={Library} />
        <Tab.Screen name="Buscar" component={Search} />
        <Tab.Screen name="Empréstimos" component={Loans} />
        <Tab.Screen name="Stats" component={Stats} />
        <Tab.Screen name="Social" component={Social} />
        <Tab.Screen name="Perfil" component={Profile} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

function Shell() {
  const { theme } = useApp();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top', 'left', 'right']}>
      <StatusBar barStyle={theme.mode === 'dark' ? 'light-content' : 'dark-content'} />
      <Root />
      <Toast />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}
