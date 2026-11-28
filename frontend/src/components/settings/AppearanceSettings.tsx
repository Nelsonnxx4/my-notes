import { Sun, Moon, Monitor } from "lucide-react";

import {
  useAppearance,
  type Theme,
  type FontSize,
} from "@/contexts/AppearanceContext";
import SettingField from "./ui/SettingsField";
import Toggle from "./ui/Toggle";

const AppearanceSettings: React.FC = () => {
  const {
    theme,
    setTheme,
    fontSize,
    setFontSize,
    compactMode,
    setCompactMode,
    showWordCount,
    setShowWordCount,
    lineNumbers,
    setLineNumbers,
  } = useAppearance();

  const themes: { id: Theme; label: string; icon: React.ElementType }[] = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ];

  const sizes: { id: FontSize; label: string }[] = [
    { id: "sm", label: "S" },
    { id: "md", label: "M" },
    { id: "lg", label: "L" },
  ];

  return (
    <div className="w-full  space-y-6">
      <div>
        <h3 className="text-base font-semibold text-[var(--app-text)] mb-3">Theme</h3>
        <div className="grid grid-cols-3 gap-2">
          {themes.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`flex flex-col items-center gap-2 py-3 px-2 rounded-xl border text-sm font-medium transition-all
                ${
                  theme === id
                    ? "border-[var(--app-focus)] bg-[var(--app-focus-soft)] text-[var(--app-text)]"
                    : "border-[var(--app-control)] text-[var(--app-muted)] hover:bg-[var(--app-raised)]"
                }`}
              type="button"
              aria-pressed={theme === id}
              onClick={() => setTheme(id)}
            >
              <Icon size={18} strokeWidth={1.5} />
              {label}
              {theme === id && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--app-positive)]" />
              )}
            </button>
          ))}
        </div>
      </div>

      <hr className="border-[var(--app-rule)]" />

      <div>
        <h3 className="text-base font-semibold text-[var(--app-text)] mb-3">
          Font size
        </h3>
        <div className="flex gap-2">
          {sizes.map(({ id, label }) => (
            <button
              key={id}
              className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-all
                ${
                  fontSize === id
                    ? "border-[var(--app-focus)] bg-[var(--app-focus-soft)] text-[var(--app-text)]"
                    : "border-[var(--app-control)] text-[var(--app-muted)] hover:bg-[var(--app-raised)]"
                }`}
              type="button"
              aria-label={id === "sm" ? "Small" : id === "md" ? "Medium" : "Large"}
              aria-pressed={fontSize === id}
              onClick={() => setFontSize(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-[var(--app-muted)] mt-2">
          Applies to the note editor.
        </p>
      </div>

      <hr className="border-[var(--app-rule)]" />

      <div>
        <h3 className="text-base font-semibold text-[var(--app-text)] mb-1">Editor</h3>
        <div className="divide-y divide-[var(--app-rule)]">
          <SettingField
            description="Reduce spacing between note cards"
            label="Compact mode"
          >
            <Toggle label="Compact mode" enabled={compactMode} onChange={setCompactMode} />
          </SettingField>
          <SettingField
            description="Show word and character count while editing"
            label="Word count"
          >
            <Toggle label="Word count" enabled={showWordCount} onChange={setShowWordCount} />
          </SettingField>
          <SettingField
            description="Show line count in the editor footer"
            label="Line numbers"
          >
            <Toggle label="Line numbers" enabled={lineNumbers} onChange={setLineNumbers} />
          </SettingField>
        </div>
      </div>
    </div>
  );
};

export default AppearanceSettings;
