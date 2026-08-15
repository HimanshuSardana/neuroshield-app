import { Tabs, router } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { useEffect } from "react";
import { View, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Home from "iconsax-react-native/dist/cjs/Home";
import Document from "iconsax-react-native/dist/cjs/Document";
import Graph from "iconsax-react-native/dist/cjs/Graph";
import Setting from "iconsax-react-native/dist/cjs/Setting";
import Bluetooth from "iconsax-react-native/dist/cjs/Bluetooth";

function TabIcon({ icon: Icon, color, focused }: { icon: any; color: string; focused: boolean }) {
  return (
    <View style={{ alignItems: "center", justifyContent: "center", width: 28, height: 28 }}>
      <Icon size={24} color={color} variant={focused ? "Bulk" : "Linear"} />
    </View>
  );
}

export default function MainLayout() {
  const { isAuthenticated, isLoading } = useAuth();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/(auth)/login");
    }
  }, [isAuthenticated, isLoading]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0D9488",
        tabBarInactiveTintColor: "#A3A3A3",
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopColor: "#F5F5F5",
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 8,
          elevation: 8,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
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
          tabBarIcon: ({ color, focused }) => <TabIcon icon={Home} color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="records"
        options={{
          title: "Sessions",
          tabBarIcon: ({ color, focused }) => <TabIcon icon={Document} color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="devices"
        options={{
          title: "Neuro",
          tabBarIcon: ({ color, focused }) => <TabIcon icon={Graph} color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="pair"
        options={{
          title: "Pair",
          tabBarIcon: ({ color, focused }) => <TabIcon icon={Bluetooth} color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, focused }) => <TabIcon icon={Setting} color={color} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
