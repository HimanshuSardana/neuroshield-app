import React, { useRef, useState, useCallback } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  ScrollView,
  Dimensions,
  Pressable,
  StyleSheet,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";
import Shield from "iconsax-react-native/dist/cjs/Shield";
import Bluetooth from "iconsax-react-native/dist/cjs/Bluetooth";
import Flash from "iconsax-react-native/dist/cjs/Flash";
import Discover from "iconsax-react-native/dist/cjs/Discover";
import User from "iconsax-react-native/dist/cjs/User";
import People from "iconsax-react-native/dist/cjs/People";
import ShieldTick from "iconsax-react-native/dist/cjs/ShieldTick";
import { useOnboarding } from "../context/OnboardingContext";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

/* ------------------------------------------------------------------ */
/*  Slide data                                                         */
/* ------------------------------------------------------------------ */

const SLIDES = [
  {
    key: "intro",
    title: "Meet NeuroShield",
    subtitle:
      "Your AI-powered companion for brain health.\nWear it, and let AI do the rest.",
    variant: "image" as const,
  },
  {
    key: "how",
    title: "How It Works",
    subtitle:
      "Simply wear the device. Our AI reads your\nbrainwaves and gives you clear, actionable\nresults — in your language.",
    variant: "steps" as const,
    steps: [
      { icon: Bluetooth, label: "Wear" },
      { icon: Flash, label: "Connect" },
      { icon: Discover, label: "Understand" },
    ],
  },
  {
    key: "role",
    title: "Who Are You?",
    subtitle: null,
    variant: "role" as const,
  },
  {
    key: "done",
    title: "You're All Set",
    subtitle:
      "NeuroShield is ready to help.\nYour brain health journey starts now.",
    variant: "done" as const,
  },
] as const;

/* ------------------------------------------------------------------ */
/*  Role card                                                          */
/* ------------------------------------------------------------------ */

function RoleCard({
  selected,
  icon: Icon,
  title,
  subtitle,
  onPress,
}: {
  selected: boolean;
  icon: typeof User;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        s.roleCard,
        selected ? s.roleCardSelected : s.roleCardDefault,
      ]}
    >
      {/* radio dot */}
      <View
        style={[
          s.radioOuter,
          selected ? s.radioOuterSelected : s.radioOuterDefault,
        ]}
      >
        {selected && <View style={s.radioInner} />}
      </View>

      {/* icon */}
      <View
        style={[
          s.roleIcon,
          selected ? s.roleIconBgSelected : s.roleIconBgDefault,
        ]}
      >
        <Icon size={28} color={selected ? "#0D9488" : "#A3A3A3"} variant="Bold" />
      </View>

      {/* text */}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626" }}>
          {title}
        </Text>
        <Text style={{ fontSize: 14, color: "#737373", marginTop: 2 }}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/*  Screen                                                             */
/* ------------------------------------------------------------------ */

export default function OnboardingScreen() {
  const { role, selectRole, completeOnboarding } = useOnboarding();
  const scrollRef = useRef<ScrollView>(null);
  const [current, setCurrent] = useState(0);

  const onMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      setCurrent(
        Math.round(e.nativeEvent.contentOffset.x / SCREEN_W)
      );
    },
    []
  );

  const goTo = (idx: number) => {
    scrollRef.current?.scrollTo({ x: idx * SCREEN_W, animated: true });
    setCurrent(idx);
  };

  const isLast = current === SLIDES.length - 1;
  const canContinue =
    current < SLIDES.length - 1 &&
    (current !== 2 || role !== null);

  const handleButtonPress = async () => {
    if (isLast) {
      await completeOnboarding();
      router.replace("/(auth)/signup");
    } else {
      goTo(current + 1);
    }
  };

  const btnEnabled = canContinue || isLast;

  /* -------------------------------------------------------------- */
  /*  Slide bodies                                                   */
  /* -------------------------------------------------------------- */

  const renderImageSlide = () => (
    <View style={s.slideBody}>
      <View style={s.heroImageBox}>
        <Shield size={96} color="#0D9488" variant="Bulk" />
      </View>
    </View>
  );

  const renderStepsSlide = () => {
    const steps = SLIDES[1].steps!;
    return (
      <View style={[s.slideBody, { justifyContent: "center" }]}>
        <View style={s.stepsRow}>
          {steps.map((st, i) => {
            const Icon = st.icon;
            return (
              <React.Fragment key={st.label}>
                <View style={{ alignItems: "center" }}>
                  <View style={s.stepCircle}>
                    <Icon size={30} color="#0D9488" variant="Bold" />
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: "500", color: "#404040", marginTop: 10 }}>
                    {st.label}
                  </Text>
                </View>
                {i < steps.length - 1 && (
                  <View style={s.stepConnector} />
                )}
              </React.Fragment>
            );
          })}
        </View>
      </View>
    );
  };

  const renderRoleSlide = () => (
    <View style={[s.slideBody, { justifyContent: "center" }]}>
      <RoleCard
        selected={role === "patient"}
        icon={User}
        title="I'm a Patient"
        subtitle="Track my own brain health"
        onPress={() => selectRole("patient")}
      />
      <RoleCard
        selected={role === "caregiver"}
        icon={People}
        title="I'm a Caregiver"
        subtitle="Monitor someone I care for"
        onPress={() => selectRole("caregiver")}
      />
    </View>
  );

  const renderDoneSlide = () => (
    <View style={[s.slideBody, { justifyContent: "center", alignItems: "center" }]}>
      <View style={s.doneCircle}>
        <ShieldTick size={64} color="#0D9488" variant="Bold" />
      </View>
    </View>
  );

  const slideBodies = [
    renderImageSlide,
    renderStepsSlide,
    renderRoleSlide,
    renderDoneSlide,
  ];

  /* -------------------------------------------------------------- */
  /*  Render                                                         */
  /* -------------------------------------------------------------- */

  return (
    <View style={s.root}>
      {/* ---------- scrollable slides ---------- */}
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onMomentumScrollEnd}
          scrollEventThrottle={16}
        >
          {SLIDES.map((slide, i) => (
            <View key={slide.key} style={{ width: SCREEN_W, height: "100%" }}>
              {/* header text */}
              <View style={s.slideHeader}>
                {(slide.variant === "image" || slide.variant === "done") && (
                  <View style={s.headerIconCircle}>
                    {slide.variant === "image" ? (
                      <Shield size={24} color="#0D9488" variant="Bold" />
                    ) : (
                      <ShieldTick size={24} color="#0D9488" variant="Bold" />
                    )}
                  </View>
                )}
                <Text style={s.slideTitle}>{slide.title}</Text>
                {slide.subtitle && (
                  <Text style={s.slideSubtitle}>{slide.subtitle}</Text>
                )}
              </View>

              {/* slide body */}
              {slideBodies[i]()}
            </View>
          ))}
        </ScrollView>
      </View>

      {/* ---------- bottom controls ---------- */}
      <View style={s.bottomBar}>
        {/* dots */}
        <View style={s.dotsRow}>
          {SLIDES.map((sl, i) => (
            <View
              key={sl.key}
              style={[
                s.dot,
                {
                  width: i === current ? 24 : 8,
                  backgroundColor: i === current ? "#0D9488" : "#D1D5DB",
                },
              ]}
            />
          ))}
        </View>

        {/* button */}
        <Pressable
          onPress={handleButtonPress}
          disabled={!btnEnabled}
          style={[
            s.btn,
            { backgroundColor: btnEnabled ? "#0D9488" : "#D1D5DB" },
          ]}
        >
          <Text style={{ fontSize: 18, fontWeight: "600", color: btnEnabled ? "#FFFFFF" : "#9CA3AF" }}>
            {isLast ? "Get Started" : "Continue"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFFFFF" },

  /* slides */
  slideHeader: {
    marginTop: SCREEN_H * 0.1,
    alignItems: "center",
    paddingHorizontal: 32,
  },
  headerIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#CCFBF1",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  slideTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#262626",
    textAlign: "center",
    marginBottom: 12,
  },
  slideSubtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: "#737373",
    textAlign: "center",
    marginBottom: 24,
  },

  /* slide body */
  slideBody: {
    flex: 1,
    paddingHorizontal: 32,
    alignItems: "center",
  },

  /* hero image placeholder */
  heroImageBox: {
    width: "100%",
    height: 260,
    borderRadius: 24,
    backgroundColor: "#F0FDFA",
    alignItems: "center",
    justifyContent: "center",
  },

  /* steps */
  stepsRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    justifyContent: "space-between",
  },
  stepCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F0FDFA",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: "#99F6E4",
    marginHorizontal: 8,
    marginBottom: 24,
  },

  /* role cards */
  roleCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 20,
    paddingVertical: 20,
    marginBottom: 16,
  },
  roleCardSelected: { borderColor: "#0D9488", backgroundColor: "#F0FDFA" },
  roleCardDefault: { borderColor: "#E5E5E5", backgroundColor: "#FFFFFF" },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  radioOuterSelected: { borderColor: "#0D9488", backgroundColor: "#0D9488" },
  radioOuterDefault: { borderColor: "#D4D4D4", backgroundColor: "transparent" },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#FFFFFF" },
  roleIcon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  roleIconBgSelected: { backgroundColor: "#CCFBF1" },
  roleIconBgDefault: { backgroundColor: "#F5F5F5" },

  /* done */
  doneCircle: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: "#F0FDFA",
    alignItems: "center",
    justifyContent: "center",
  },

  /* bottom bar */
  bottomBar: {
    paddingHorizontal: 32,
    paddingTop: 16,
    paddingBottom: 48,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    gap: 8,
  },
  dot: { height: 8, borderRadius: 4 },
  btn: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    paddingVertical: 20,
  },
});
