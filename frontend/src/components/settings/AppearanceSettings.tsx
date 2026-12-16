import { useAppearance, type FontSize, type Theme } from "@/contexts/AppearanceContext";
import SettingField from "./ui/SettingsField";
import Toggle from "./ui/Toggle";

const sizes: { id: FontSize; label: string }[] = [
  { id: "sm", label: "Small" }, { id: "md", label: "Medium" }, { id: "lg", label: "Large" },
];

const ThemePreview = ({ dark }: { dark: boolean }) => {
  return (
    <span aria-hidden="true" className={"mt-2 flex aspect-[1.85] overflow-hidden rounded-md border " + (dark ? "border-[#3d3e46] bg-ink" : "border-[#d7dbd8] bg-paper")}>
      <span className={"flex w-[27%] flex-col gap-1.5 px-[5%] py-[7%] " + (dark ? "bg-[#2c2d35] text-[#6e707a]" : "bg-white text-[#c8cdca]")}>
        <span className="size-2.5 rounded-full bg-current" />
        <span className="h-1.5 rounded-full bg-primary" /><span className="h-1 rounded bg-current" /><span className="h-1 w-2/3 rounded bg-current" />
      </span>
      <span className={"m-[6%] flex-1 rounded-sm p-[6%] " + (dark ? "bg-[#282931] text-[#50525d]" : "bg-white text-[#dce0dd]")}>
        <span className="mb-2 block h-1.5 w-3/5 rounded bg-current" />
        <span className="mb-1 block h-1 rounded bg-current" /><span className="block h-1 w-4/5 rounded bg-current" />
      </span>
    </span>
  );
};

const AppearanceSettings = ({ editor }: { editor: boolean }) => {
  const appearance = useAppearance();

  const themeRadio = (id: Theme) => {
    return <input type="radio" name="workspace-theme" checked={appearance.theme === id} onChange={() => appearance.setTheme(id)} className="size-4 shrink-0 accent-[var(--app-focus)]" />;
  };

  if (editor) return (
    <>
      <fieldset className="border-b border-[var(--app-rule)] pb-6">
        <legend className="mb-3 text-sm font-semibold">Editor font size</legend>
        <div className="flex flex-wrap gap-2">
          {sizes.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={appearance.fontSize === id} onClick={() => appearance.setFontSize(id)}
              className={"min-h-11 rounded-lg border px-4 text-sm " + (appearance.fontSize === id ? "border-[var(--app-focus)] bg-[var(--app-focus-soft)] font-semibold" : "border-[var(--app-control)]")}>{label}</button>
          ))}
        </div>
      </fieldset>
      <SettingField label="Word count" description="Show word and character counts while writing.">
        <Toggle label="Word count" enabled={appearance.showWordCount} onChange={appearance.setShowWordCount} />
      </SettingField>
      <SettingField label="Line count" description="Show the number of lines in the editor footer.">
        <Toggle label="Line count" enabled={appearance.lineNumbers} onChange={appearance.setLineNumbers} />
      </SettingField>
      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Language</legend>
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={appearance.spellCheck}
            onChange={event => appearance.setSpellCheck(event.target.checked)}
            className="size-4 shrink-0 accent-[var(--app-focus)]" />
          Check spelling while typing
        </label>
      </fieldset>
    </>
  );

  return (
    <>
      <fieldset className="border-b border-[var(--app-rule)] pb-6">
        <legend className="text-sm font-semibold">Workspace theme</legend>
        <label className="my-2 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
          {themeRadio("system")}Use system settings
        </label>
        <div className="grid max-w-lg grid-cols-2 gap-3 sm:gap-4">
          {(["light", "dark"] as const).map(id => (
            <label key={id} className={"min-w-0 cursor-pointer rounded-xl border p-2.5 " + (appearance.theme === id ? "border-[var(--app-focus)] bg-[var(--app-focus-soft)]" : "border-[var(--app-control)]")}>
              <span className="flex items-center gap-2 text-sm font-medium">{themeRadio(id)}{id === "light" ? "Light mode" : "Dark mode"}</span>
              <ThemePreview dark={id === "dark"} />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="my-5">
        <legend className="mb-2 text-sm font-semibold">Mobile navigation position</legend>
        <div className="flex flex-wrap gap-2">
          {(["bottom", "side"] as const).map(position => (
            <label key={position} className={"flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm " + (appearance.mobileNavPosition === position ? "border-[var(--app-focus)] bg-[var(--app-focus-soft)]" : "border-[var(--app-control)]")}>
              <input type="radio" name="mobile-navigation-position" checked={appearance.mobileNavPosition === position}
                onChange={() => appearance.setMobileNavPosition(position)} className="size-4 accent-[var(--app-focus)]" />
              {position === "bottom" ? "Bottom" : "Left side"}
            </label>
          ))}
        </div>
      </fieldset>
      <SettingField label="Compact mode" description="Reduce the space between note cards.">
        <Toggle label="Compact mode" enabled={appearance.compactMode} onChange={appearance.setCompactMode} />
      </SettingField>
    </>
  );
};

export default AppearanceSettings;
