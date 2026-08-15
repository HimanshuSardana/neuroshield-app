import { Redirect, Slot } from "expo-router";
import { useOnboarding } from "../context/OnboardingContext";
import { useAuth } from "../context/AuthContext";
import { View, ActivityIndicator } from "react-native";

export default function Index() {
  const { isLoading: onboardingLoading, isComplete: onboardingComplete } = useOnboarding();
  const { isLoading: authLoading, isAuthenticated } = useAuth();

  // Show loading while contexts are initializing
  if (onboardingLoading || authLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#FAFAFA" }}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  // Not done onboarding → show onboarding
  if (!onboardingComplete) {
    return <Redirect href="/(onboarding)" />;
  }

  // Onboarding done but not authenticated → show auth
  if (!isAuthenticated) {
    return <Redirect href="/(auth)/signup" />;
  }

  // Authenticated → show main app
  return <Redirect href="/(main)" />;
}
