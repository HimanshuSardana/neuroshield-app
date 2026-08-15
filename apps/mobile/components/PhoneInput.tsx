import React, { useState, useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
} from "react-native";
import BottomSheet, { BottomSheetBackdrop, BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { GestureHandlerRootView } from "react-native-gesture-handler";

export interface Country {
  code: string;
  name: string;
  dialCode: string;
  flag: string;
}

const COUNTRIES: Country[] = [
  { code: "IN", name: "India", dialCode: "+91", flag: "🇮🇳" },
  { code: "US", name: "United States", dialCode: "+1", flag: "🇺🇸" },
  { code: "GB", name: "United Kingdom", dialCode: "+44", flag: "🇬🇧" },
  { code: "AE", name: "UAE", dialCode: "+971", flag: "🇦🇪" },
  { code: "SA", name: "Saudi Arabia", dialCode: "+966", flag: "🇸🇦" },
  { code: "SG", name: "Singapore", dialCode: "+65", flag: "🇸🇬" },
  { code: "AU", name: "Australia", dialCode: "+61", flag: "🇦🇺" },
  { code: "CA", name: "Canada", dialCode: "+1", flag: "🇨🇦" },
  { code: "DE", name: "Germany", dialCode: "+49", flag: "🇩🇪" },
  { code: "FR", name: "France", dialCode: "+33", flag: "🇫🇷" },
  { code: "JP", name: "Japan", dialCode: "+81", flag: "🇯🇵" },
  { code: "CN", name: "China", dialCode: "+86", flag: "🇨🇳" },
  { code: "BR", name: "Brazil", dialCode: "+55", flag: "🇧🇷" },
  { code: "RU", name: "Russia", dialCode: "+7", flag: "🇷🇺" },
  { code: "KR", name: "South Korea", dialCode: "+82", flag: "🇰🇷" },
  { code: "IT", name: "Italy", dialCode: "+39", flag: "🇮🇹" },
  { code: "ES", name: "Spain", dialCode: "+34", flag: "🇪🇸" },
  { code: "NL", name: "Netherlands", dialCode: "+31", flag: "🇳🇱" },
  { code: "SE", name: "Sweden", dialCode: "+46", flag: "🇸🇪" },
  { code: "CH", name: "Switzerland", dialCode: "+41", flag: "🇨🇭" },
  { code: "MY", name: "Malaysia", dialCode: "+60", flag: "🇲🇾" },
  { code: "TH", name: "Thailand", dialCode: "+66", flag: "🇹🇭" },
  { code: "PH", name: "Philippines", dialCode: "+63", flag: "🇵🇭" },
  { code: "ID", name: "Indonesia", dialCode: "+62", flag: "🇮🇩" },
  { code: "NG", name: "Nigeria", dialCode: "+234", flag: "🇳🇬" },
  { code: "ZA", name: "South Africa", dialCode: "+27", flag: "🇿🇦" },
  { code: "KE", name: "Kenya", dialCode: "+254", flag: "🇰🇪" },
  { code: "EG", name: "Egypt", dialCode: "+20", flag: "🇪🇬" },
  { code: "PK", name: "Pakistan", dialCode: "+92", flag: "🇵🇰" },
  { code: "BD", name: "Bangladesh", dialCode: "+880", flag: "🇧🇩" },
  { code: "LK", name: "Sri Lanka", dialCode: "+94", flag: "🇱🇰" },
  { code: "NP", name: "Nepal", dialCode: "+977", flag: "🇳🇵" },
  { code: "NZ", name: "New Zealand", dialCode: "+64", flag: "🇳🇿" },
  { code: "IE", name: "Ireland", dialCode: "+353", flag: "🇮🇪" },
  { code: "PT", name: "Portugal", dialCode: "+351", flag: "🇵🇹" },
  { code: "PL", name: "Poland", dialCode: "+48", flag: "🇵🇱" },
  { code: "TR", name: "Turkey", dialCode: "+90", flag: "🇹🇷" },
];

interface PhoneInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export default function PhoneInput({
  value,
  onChangeText,
  placeholder = "98765 43210",
  autoFocus,
}: PhoneInputProps) {
  const [selectedCountry, setSelectedCountry] = useState<Country>(COUNTRIES[0]);
  const [showPicker, setShowPicker] = useState(false);
  const [search, setSearch] = useState("");
  const bottomSheetRef = useRef<BottomSheet>(null);

  // Extract the number part (without country code)
  const numberPart = value.replace(selectedCountry.dialCode, "").replace(/^\s+/, "");

  const handleNumberChange = (text: string) => {
    // Only allow digits and spaces
    const cleaned = text.replace(/[^0-9\s]/g, "");
    onChangeText(selectedCountry.dialCode + cleaned);
  };

  const handleCountrySelect = (country: Country) => {
    setSelectedCountry(country);
    setSearch("");
    // Re-format with new country code
    onChangeText(country.dialCode + numberPart);
    bottomSheetRef.current?.close();
  };

  const handleOpenPicker = () => {
    setShowPicker(true);
    bottomSheetRef.current?.expand();
  };

  const handleClosePicker = () => {
    bottomSheetRef.current?.close();
    setTimeout(() => {
      setShowPicker(false);
      setSearch("");
    }, 300);
  };

  const filteredCountries = useMemo(() => 
    COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.dialCode.includes(search) ||
        c.code.toLowerCase().includes(search.toLowerCase())
    ),
    [search]
  );

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
      />
    ),
    []
  );

  const snapPoints = useMemo(() => ["70%"], []);

  return (
    <View>
      {/* Phone Input */}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: "#F5F5F5",
          borderRadius: 12,
          borderWidth: 1,
          borderColor: "#E5E5E5",
          overflow: "hidden",
        }}
      >
        {/* Country Code Selector */}
        <Pressable
          onPress={handleOpenPicker}
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 12,
            paddingVertical: 16,
            backgroundColor: "#EEEEEE",
            borderRightWidth: 1,
            borderRightColor: "#E5E5E5",
            minWidth: 100,
          }}
        >
          <Text style={{ fontSize: 20, marginRight: 6 }}>{selectedCountry.flag}</Text>
          <Text style={{ fontSize: 15, fontWeight: "600", color: "#262626" }}>
            {selectedCountry.dialCode}
          </Text>
          <Text style={{ fontSize: 10, color: "#737373", marginLeft: 4 }}>▼</Text>
        </Pressable>

        {/* Phone Number Input */}
        <TextInput
          value={numberPart}
          onChangeText={handleNumberChange}
          placeholder={placeholder}
          placeholderTextColor="#A3A3A3"
          keyboardType="phone-pad"
          autoFocus={autoFocus}
          style={{
            flex: 1,
            paddingHorizontal: 16,
            paddingVertical: 16,
            fontSize: 16,
            color: "#262626",
          }}
        />
      </View>

      {/* Bottom Sheet */}
      {showPicker && (
        <BottomSheet
          ref={bottomSheetRef}
          index={0}
          snapPoints={snapPoints}
          onClose={handleClosePicker}
          enablePanDownToClose
          backdropComponent={renderBackdrop}
          backgroundStyle={{
            backgroundColor: "#FFFFFF",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
          }}
          handleIndicatorStyle={{
            backgroundColor: "#D1D5DB",
            width: 40,
          }}
          handleStyle={{
            paddingTop: 12,
          }}
        >
          <View style={{ flex: 1 }}>
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingHorizontal: 20,
                marginBottom: 16,
              }}
            >
              <Text style={{ fontSize: 18, fontWeight: "600", color: "#262626" }}>
                Select Country
              </Text>
              <Pressable onPress={handleClosePicker}>
                <Text style={{ fontSize: 16, color: "#0D9488", fontWeight: "600" }}>
                  Done
                </Text>
              </Pressable>
            </View>

            {/* Search */}
            <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
              <BottomSheetTextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search country..."
                placeholderTextColor="#A3A3A3"
                style={{
                  backgroundColor: "#F5F5F5",
                  borderRadius: 10,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  fontSize: 16,
                  color: "#262626",
                }}
              />
            </View>

            {/* Country List */}
            <FlatList
              data={filteredCountries}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => handleCountrySelect(item)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 20,
                    paddingVertical: 14,
                    borderBottomWidth: 1,
                    borderBottomColor: "#F5F5F5",
                    backgroundColor: selectedCountry.code === item.code ? "#F0FDFA" : "#FFFFFF",
                  }}
                >
                  <Text style={{ fontSize: 28, marginRight: 14 }}>{item.flag}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: "500", color: "#262626" }}>
                      {item.name}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 16, color: "#737373", fontWeight: "500" }}>
                    {item.dialCode}
                  </Text>
                  {selectedCountry.code === item.code && (
                    <Text style={{ fontSize: 18, color: "#0D9488", marginLeft: 10 }}>✓</Text>
                  )}
                </Pressable>
              )}
              ListEmptyComponent={
                <View style={{ padding: 40, alignItems: "center" }}>
                  <Text style={{ fontSize: 16, color: "#737373" }}>No countries found</Text>
                </View>
              }
            />
          </View>
        </BottomSheet>
      )}
    </View>
  );
}
