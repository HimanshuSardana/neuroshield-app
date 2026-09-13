import { Tabs, router } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useEffect } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";

function TabIcon({ icon, color, focused }: { icon: string; color: string; focused: boolean }) {
  return (
    <View style={{ alignItems: "center", justifyContent: "center", width: 28, height: 28 }}>
      <MaterialCommunityIcons name={icon as any} size={24} color={color} />
    </View>
  );
}

export default function MainLayout() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  // All hooks must be called unconditionally before any early return.
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/(auth)/login");
    }
  }, [isAuthenticated, isLoading]);

  // Don't render Tabs while loading OR while unauthenticated.
  // The redirect useEffect navigates to login; we just need to avoid
  // mounting the Tabs + their children during that transition.
  if (isLoading || !isAuthenticated) return null;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, focused }) => <TabIcon icon="home" color={color} focused={focused} />,
        }}
      />
      {user?.role !== "caregiver" && (
        <Tabs.Screen
          name="devices"
          options={{
            title: "Devices",
            tabBarIcon: ({ color, focused }) => <TabIcon icon="bluetooth" color={color} focused={focused} />,
          }}
        />
      )}
      <Tabs.Screen
        name="profile"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, focused }) => <TabIcon icon="cog" color={color} focused={focused} />,
        }}
      />
      {/* Patient detail / add screens are pushed onto the stack, never shown as tabs. */}
      <Tabs.Screen name="patients" options={{ href: null }} />
    </Tabs>
  );
}
