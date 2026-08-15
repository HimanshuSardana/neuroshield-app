import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Role = "patient" | "caregiver" | null;

type OnboardingCtx = {
  isLoading: boolean;
  isComplete: boolean;
  role: Role;
  currentSlide: number;
  setCurrentSlide: (n: number) => void;
  selectRole: (r: Role) => void;
  completeOnboarding: () => Promise<void>;
};

const Ctx = createContext<OnboardingCtx>({
  isLoading: true,
  isComplete: false,
  role: null,
  currentSlide: 0,
  setCurrentSlide: () => {},
  selectRole: () => {},
  completeOnboarding: async () => {},
});

const KEY_DONE = "neuroshield_onboarding_done";
const KEY_ROLE = "neuroshield_user_role";

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isComplete, setIsComplete] = useState(false);
  const [role, setRole] = useState<Role>(null);
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const result = await AsyncStorage.multiGet([KEY_DONE, KEY_ROLE]);
        const map: Record<string, string | null> = {};
        for (const [k, v] of result) map[k] = v;
        if (map[KEY_DONE] === "true") {
          setIsComplete(true);
          setRole((map[KEY_ROLE] as Role) || null);
        }
      } catch {}
      setIsLoading(false);
    })();
  }, []);

  const selectRole = (r: Role) => setRole(r);

  const completeOnboarding = async () => {
    await AsyncStorage.multiSet([
      [KEY_DONE, "true"],
      [KEY_ROLE, role ?? ""],
    ]);
    setIsComplete(true);
  };

  return (
    <Ctx.Provider
      value={{
        isLoading,
        isComplete,
        role,
        currentSlide,
        setCurrentSlide,
        selectRole,
        completeOnboarding,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useOnboarding = () => useContext(Ctx);
