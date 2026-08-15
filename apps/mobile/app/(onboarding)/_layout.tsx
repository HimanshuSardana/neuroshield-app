import { Stack } from "expo-router";
import { View } from "react-native";
import OnboardingScreen from "../../screens/OnboardingScreen";

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
