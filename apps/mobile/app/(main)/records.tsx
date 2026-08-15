import React from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Document from "iconsax-react-native/dist/cjs/Document";
import ArrowRight2 from "iconsax-react-native/dist/cjs/ArrowRight2";

const RECORDS = [
  {
    id: "1",
    title: "Daily Check-in",
    date: "Today, 9:00 AM",
    score: 85,
    status: "Normal",
  },
  {
    id: "2",
    title: "Brain Wave Analysis",
    date: "Yesterday, 3:30 PM",
    score: 82,
    status: "Normal",
  },
  {
    id: "3",
    title: "Sleep Quality Report",
    date: "Aug 13, 2026",
    score: 78,
    status: "Mild Concern",
  },
  {
    id: "4",
    title: "Stress Level Assessment",
    date: "Aug 12, 2026",
    score: 90,
    status: "Excellent",
  },
  {
    id: "5",
    title: "Weekly Summary",
    date: "Aug 11, 2026",
    score: 84,
    status: "Normal",
  },
];

export default function RecordsScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFB" }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}>
          <Text style={{ fontSize: 22, fontWeight: "700", color: "#262626" }}>Records</Text>
          <Text style={{ fontSize: 14, color: "#737373", marginTop: 4 }}>Your health history</Text>
        </View>

        {/* Records List */}
        <View style={{ paddingHorizontal: 20 }}>
          {RECORDS.map((record) => (
            <Pressable
              key={record.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: "#FFFFFF",
                borderRadius: 16,
                padding: 16,
                marginBottom: 12,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.03,
                shadowRadius: 4,
                elevation: 1,
              }}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: "#F0FDFA",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <Document size={24} color="#0D9488" variant="Bulk" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: "#262626" }}>{record.title}</Text>
                <Text style={{ fontSize: 13, color: "#737373", marginTop: 2 }}>{record.date}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontSize: 18, fontWeight: "700", color: "#0D9488" }}>{record.score}</Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "500",
                    color: record.status === "Excellent" ? "#16A34A" : record.status === "Mild Concern" ? "#F59E0B" : "#737373",
                    marginTop: 2,
                  }}
                >
                  {record.status}
                </Text>
              </View>
              <ArrowRight2 size={16} color="#D1D5DB" style={{ marginLeft: 12 }} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
