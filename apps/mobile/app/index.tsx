import { Redirect } from "expo-router";
import { useOnboarding } from "../context/OnboardingContext";
import { useAuth } from "../context/AuthContext";

export default function Index() {
  const { isLoading: onboardingLoading, isComplete: onboardingComplete } = useOnboarding();
  const { isLoading: authLoading, isAuthenticated } = useAuth();

  if (onboardingLoading || authLoading) return null;

  // Not done onboarding → show onboarding
  if (!onboardingComplete) {
    return <Redirect href="/(onboarding)" />;
  }

  // Onboarding done but not authenticated → show auth
  if (!isAuthenticated) {
    return <Redirect href="/(auth)" />;
  }

  // Authenticated → show main app
  return <Redirect href="/(main)" />;
}
