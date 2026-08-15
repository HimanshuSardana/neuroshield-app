import { Stack } from "expo-router";

export default function DevicesLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#F8FAFB" },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="pair" />
      <Stack.Screen name="[id]" />
    </Stack>
  );
}
