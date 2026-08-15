import { Redirect } from "expo-router";

export default function AuthIndex() {
  // Default to signup screen
  return <Redirect href="/(auth)/signup" />;
}
