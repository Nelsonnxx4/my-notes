import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark" | "system";
export type FontSize = "sm" | "md" | "lg";
export type GridLayout = "comfortable" | "compact";
type MobileNavPosition = "bottom" | "side";

interface AppearanceState {
  mobileNavPosition: MobileNavPosition;
  theme: Theme;
  fontSize: FontSize;
  compactMode: boolean;
  showWordCount: boolean;
  lineNumbers: boolean;
  spellCheck: boolean;
  gridLayout: GridLayout;
}

interface AppearanceContextValue extends AppearanceState {
  setMobileNavPosition: (position: MobileNavPosition) => void;
  setTheme: (t: Theme) => void;
  setFontSize: (s: FontSize) => void;
  setCompactMode: (v: boolean) => void;
  setShowWordCount: (v: boolean) => void;
  setLineNumbers: (v: boolean) => void;
  setSpellCheck: (v: boolean) => void;
  setGridLayout: (g: GridLayout) => void;
}

export const applyTheme = (t: Theme) => {
  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = t === "dark" || (t === "system" && prefersDark);

  root.classList.toggle("dark", isDark);
  root.setAttribute("data-theme", isDark ? "dark" : "light");
};

const applyThemeWithoutTransitions = (t: Theme) => {
  const root = document.documentElement;

  root.classList.add("theme-switching");
  applyTheme(t);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove("theme-switching"));
  });
};

const applyFontSize = (s: FontSize) => {
  document.documentElement.dataset.editorSize = s;
};

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export const AppearanceProvider = ({ children }: { children: ReactNode }) => {
  const [mobileNavPosition, setMobileNavPositionState] = useState<MobileNavPosition>(
    () => localStorage.getItem("app:mobileNavPosition") === "side" ? "side" : "bottom",
  );
  const setMobileNavPosition = useCallback((position: MobileNavPosition) => {
    setMobileNavPositionState(position);
    localStorage.setItem("app:mobileNavPosition", position);
  }, []);
  const [theme, setThemeState] = useState<Theme>(
    () => (localStorage.getItem("app:theme") as Theme) ?? "light",
  );
  const [fontSize, setFontSizeState] = useState<FontSize>(
    () => (localStorage.getItem("app:fontSize") as FontSize) ?? "md",
  );
  const [compactMode, setCompactModeState] = useState(
    () => localStorage.getItem("app:compactMode") === "true",
  );
  const [showWordCount, setShowWordCountState] = useState(
    () => localStorage.getItem("app:showWordCount") !== "false",
  );
  const [lineNumbers, setLineNumbersState] = useState(
    () => localStorage.getItem("app:lineNumbers") === "true",
  );
  const [spellCheck, setSpellCheckState] = useState(
    () => localStorage.getItem("app:spellCheck") !== "false",
  );
  const [gridLayout, setGridLayoutState] = useState<GridLayout>(
    () =>
      (localStorage.getItem("app:gridLayout") as GridLayout) ?? "comfortable",
  );

  // Apply on mount — index.html script prevents flash, this is a safety net
  useEffect(() => {
    applyTheme(theme);
    applyFontSize(fontSize);
  }, []);

  // React to OS dark-mode changes when theme is "system"
  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => applyThemeWithoutTransitions("system");

    mq.addEventListener("change", handler);

    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    localStorage.setItem("app:theme", t);
    applyThemeWithoutTransitions(t);
  }, []);

  const setFontSize = useCallback((s: FontSize) => {
    setFontSizeState(s);
    localStorage.setItem("app:fontSize", s);
    applyFontSize(s);
  }, []);

  const setCompactMode = useCallback((v: boolean) => {
    setCompactModeState(v);
    localStorage.setItem("app:compactMode", String(v));
  }, []);

  const setShowWordCount = useCallback((v: boolean) => {
    setShowWordCountState(v);
    localStorage.setItem("app:showWordCount", String(v));
  }, []);

  const setLineNumbers = useCallback((v: boolean) => {
    setLineNumbersState(v);
    localStorage.setItem("app:lineNumbers", String(v));
  }, []);

  const setGridLayout = useCallback((g: GridLayout) => {
    setGridLayoutState(g);
    localStorage.setItem("app:gridLayout", g);
  }, []);

  const setSpellCheck = useCallback((enabled: boolean) => {
    setSpellCheckState(enabled);
    localStorage.setItem("app:spellCheck", String(enabled));
  }, []);

  return (
    <AppearanceContext.Provider
      value={{
        mobileNavPosition,
        setMobileNavPosition,
        theme,
        fontSize,
        compactMode,
        showWordCount,
        lineNumbers,
        spellCheck,
        gridLayout,
        setTheme,
        setFontSize,
        setCompactMode,
        setShowWordCount,
        setLineNumbers,
        setSpellCheck,
        setGridLayout,
      }}
    >
      {children}
    </AppearanceContext.Provider>
  );
};

export const useAppearance = () => {
  const ctx = useContext(AppearanceContext);

  if (!ctx)
    throw new Error("useAppearance must be used within AppearanceProvider");

  return ctx;
};
