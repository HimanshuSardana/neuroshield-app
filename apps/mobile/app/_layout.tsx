import { Stack } from "expo-router";
import { View, ActivityIndicator } from "react-native";
import { OnboardingProvider, useOnboarding } from "../context/OnboardingContext";

function RootLayoutInner() {
  const { isLoading } = useOnboarding();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#FAFAFA" }}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <OnboardingProvider>
      <RootLayoutInner />
    </OnboardingProvider>
  );
}
