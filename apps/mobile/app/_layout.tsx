import { Stack } from "expo-router";
import { View, ActivityIndicator } from "react-native";
import { OnboardingProvider, useOnboarding } from "../context/OnboardingContext";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { LanguageProvider } from "../context/LanguageContext";

function RootLayoutInner() {
  const { isLoading: onboardingLoading } = useOnboarding();
  const { isLoading: authLoading } = useAuth();

  if (onboardingLoading || authLoading) {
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
    <AuthProvider>
      <LanguageProvider>
        <OnboardingProvider>
          <RootLayoutInner />
        </OnboardingProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}
