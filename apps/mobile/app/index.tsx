import { Redirect } from "expo-router";
import { useOnboarding } from "../context/OnboardingContext";

export default function Index() {
  const { isLoading, isComplete } = useOnboarding();

  if (isLoading) return null;

  return isComplete ? <Redirect href="/(main)" /> : <Redirect href="/(onboarding)" />;
}
