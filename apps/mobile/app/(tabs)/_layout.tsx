import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, type } from '../../src/theme';
import { useT } from '../../src/i18n';
import { ActiveOrderFloatingBubble } from '../../src/components/ActiveOrderFloatingBubble';

export default function TabLayout() {
  const pathname = usePathname();
  const t = useT();
  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.teal,
          tabBarInactiveTintColor: colors.grey,
          tabBarStyle: {
            backgroundColor: colors.white,
            borderTopColor: colors.divider,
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
          // type.caption задає також колір, тому беремо лише шрифт і розмір
          tabBarLabelStyle: {
            fontFamily: type.caption.fontFamily,
            fontSize: type.caption.fontSize,
          },
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.discover'),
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
            title: t('tabs.browse'),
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
            title: t('tabs.favourites'),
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
            title: t('tabs.profile'),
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
