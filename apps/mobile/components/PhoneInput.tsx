import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  Modal,
  Animated,
  PanResponder,
  Dimensions,
  Keyboard,
} from "react-native";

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

const { height: SCREEN_H } = Dimensions.get("window");
const SHEET_HEIGHT = SCREEN_H * 0.7;
const CLOSE_THRESHOLD = 100;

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
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(false);

  const translateY = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  const numberPart = value.replace(selectedCountry.dialCode, "").replace(/^\s+/, "");

  const handleNumberChange = (text: string) => {
    const cleaned = text.replace(/[^0-9\s]/g, "");
    onChangeText(selectedCountry.dialCode + cleaned);
  };

  const openSheet = () => {
    Keyboard.dismiss();
    setVisible(true);
    translateY.setValue(SHEET_HEIGHT);
    backdropOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 20,
        stiffness: 200,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeSheet = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: SHEET_HEIGHT,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
      setSearch("");
    });
  }, [translateY, backdropOpacity]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: (_, gestureState) => {
        return Math.abs(gestureState.dy) > 5 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx);
      },
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: () => false,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > CLOSE_THRESHOLD || gestureState.vy > 0.5) {
          closeSheet();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 20,
            stiffness: 200,
          }).start();
        }
      },
    })
  ).current;

  const handleCountrySelect = (country: Country) => {
    setSelectedCountry(country);
    onChangeText(country.dialCode + numberPart);
    closeSheet();
  };

  const filteredCountries = useMemo(
    () =>
      COUNTRIES.filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.dialCode.includes(search) ||
          c.code.toLowerCase().includes(search.toLowerCase())
      ),
    [search]
  );

  return (
    <>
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
        <Pressable
          onPress={openSheet}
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
      <Modal visible={visible} transparent animationType="none" onRequestClose={closeSheet}>
        {/* Backdrop */}
        <Pressable style={{ flex: 1 }} onPress={closeSheet}>
          <Animated.View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.5)",
              opacity: backdropOpacity,
            }}
          />
        </Pressable>

        {/* Sheet */}
        <Animated.View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: SHEET_HEIGHT,
            backgroundColor: "#FFFFFF",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            transform: [{ translateY }],
          }}
        >
          {/* Draggable Handle Area */}
          <View
            {...panResponder.panHandlers}
            style={{
              paddingTop: 12,
              paddingBottom: 16,
              alignItems: "center",
              backgroundColor: "#FFFFFF",
            }}
          >
            <View
              style={{
                width: 40,
                height: 5,
                borderRadius: 2.5,
                backgroundColor: "#D1D5DB",
              }}
            />
          </View>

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
            <Pressable onPress={closeSheet}>
              <Text style={{ fontSize: 16, color: "#0D9488", fontWeight: "600" }}>
                Done
              </Text>
            </Pressable>
          </View>

          {/* Search */}
          <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
            <TextInput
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
        </Animated.View>
      </Modal>
    </>
  );
}
