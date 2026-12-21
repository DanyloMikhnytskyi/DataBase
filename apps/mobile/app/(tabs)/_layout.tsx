import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { fonts } from '../../src/theme';
import { ActiveOrderFloatingBubble } from '../../src/components/ActiveOrderFloatingBubble';

export default function TabLayout() {
  const pathname = usePathname();
  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: '#006253',
          tabBarInactiveTintColor: '#8E8E93',
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            borderTopColor: '#F0F2F1',
            borderTopWidth: 1,
            height: Platform.OS === 'ios' ? 84 : 64,
            paddingBottom: Platform.OS === 'ios' ? 24 : 8,
            paddingTop: 8,
            elevation: 8,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.05,
            shadowRadius: 6,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontFamily: fonts.medium,
          },
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Start',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'compass' : 'compass-outline'}
                size={24}
                color={color as string}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="browse"
          options={{
            title: 'Szukaj i mapa',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'map' : 'map-outline'}
                size={23}
                color={color as string}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="favorites"
          options={{
            title: 'Ulubione',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'heart' : 'heart-outline'}
                size={24}
                color={color as string}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profil',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'person' : 'person-outline'}
                size={23}
                color={color as string}
              />
            ),
          }}
        />
      </Tabs>

      {/* Плаваючий круглий віджет активного замовлення поверх усіх 4 вкладок */}
      {pathname !== '/profile' && <ActiveOrderFloatingBubble />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
});
