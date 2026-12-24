import { useState } from "react";
import { Archive, Cloud, Search, SlidersHorizontal, UserRound, X } from "lucide-react";
import { useLocation, useOutletContext } from "react-router-dom";
import { SpiralNotebook } from "trazo-stickers";

import AccountSettings from "@/components/settings/AccountSettings";
import AppearanceSettings from "@/components/settings/AppearanceSettings";
import DataSettings from "@/components/settings/DataSettings";
import SyncSettings from "@/components/settings/SyncSettings";
import { AccountPreferences, DeviceSessions } from "@/components/settings/AccountPreferences";

const sections = [
  { id: "application", group: "Preferences", label: "Application", icon: SlidersHorizontal, terms: "appearance theme light dark system compact mode spacing note cards mobile navigation navbar position left side bottom" },
  { id: "editor", group: "Preferences", label: "Editor", icon: SlidersHorizontal, terms: "notes writing font size small medium large word count characters line numbers language check spelling while typing spellcheck background colour color line spacing template suggestions delete confirm keyboard shortcuts" },
  { id: "notifications", group:"Preferences", label:"Notifications", icon:SlidersHorizontal, terms:"browser email reminders banners alerts invitations hide content" },
  { id: "ai", group:"Preferences", label:"AI & Voice", icon:SlidersHorizontal, terms:"assistant writing transcription recording memo microphone editor" },
  { id: "privacy", group:"Preferences", label:"Privacy & Sharing", icon:SlidersHorizontal, terms:"permissions invitations access voice audio devices sessions sign out everywhere" },
  { id: "account", group: "Account", label: "Account", icon: UserRound, terms: "profile display name email login sign out" },
  { id: "sync", group: "Sync", label: "Sync", icon: Cloud, terms: "cloud devices refresh automatically sync now" },
  { id: "data", group: "Data", label: "Data", icon: Archive, terms: "storage export download markdown text json delete notes" },
] as const;

type Section = typeof sections[number]["id"];
const navigationButton = "flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-[var(--app-focus)]";

const SettingsPage = () => {
  const { closeSettings } = useOutletContext<{ closeSettings: () => void }>();
  const location = useLocation();
  const [selected, setSelected] = useState<Section>(location.state?.section === "account" ? "account" : "application");
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matches = sections.filter(({ group, label, terms }) =>
    query.split(/\s+/).every(word => (group + " " + label + " " + terms).toLowerCase().includes(word)),
  );
  const active = matches.find(section => section.id === selected) ?? matches[0];
  const groups = matches.filter((section, index) => matches.findIndex(other => other.group === section.group) === index);
  const preferences = active?.group === "Preferences";

  return (
    <div className="flex h-full flex-col bg-[var(--app-surface)] text-[var(--app-text)]">
      <header className="flex items-center justify-between px-4 pt-[max(.75rem,env(safe-area-inset-top))] pb-2 md:px-7 md:pt-5 md:pb-5">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true"><SpiralNotebook size={32} /></span>
          <h1 className="text-xl font-semibold tracking-tight lg:text-2xl">Settings</h1>
        </div>
        <button type="button" aria-label="Close settings" onClick={closeSettings} className="grid size-11 place-items-center rounded-full text-[var(--app-muted)] hover:bg-[var(--app-raised)]"><X size={20} /></button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside className="shrink-0 border-b border-[var(--app-rule)] px-4 pb-2 md:w-[13rem] md:overflow-y-auto md:border-r md:border-b-0 md:px-4 md:pb-6 lg:w-[15rem] lg:px-6">
          <label className="flex h-11 items-center gap-2 rounded-lg bg-[var(--app-raised)] px-3.5 focus-within:bg-[var(--app-focus-soft)]">
            <Search size={16} aria-hidden="true" className="shrink-0 text-[var(--app-muted)]" />
            <input aria-label="Search settings" type="search" placeholder="Search settings" value={search} onChange={event => setSearch(event.target.value)} className="min-w-0 flex-1 bg-transparent text-base caret-[var(--app-focus)] focus-visible:outline-none! placeholder:text-[var(--app-muted)] md:text-sm" />
          </label>
          <nav aria-label="Settings categories" className="mt-2 grid grid-cols-4 gap-1 md:mt-4 md:flex md:flex-col">
            {groups.map(({ id, group, icon: Icon }) => (
              <button type="button" key={group} data-category={group} aria-current={active?.group === group ? "true" : undefined} onClick={() => setSelected(id)}
                className={navigationButton + " settings-category max-md:flex-col max-md:justify-center max-md:gap-1 max-md:px-0.5 max-md:py-1.5 max-md:text-xs" + (active?.group === group ? " text-[var(--app-focus)] font-semibold" : "")}>
                <Icon aria-hidden="true" size={17} /><span>{group}</span>
              </button>
            ))}
          </nav>
        </aside>
        {active ? (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
            {preferences && (
              <nav aria-label="Preference sections" className="flex shrink-0 gap-1 overflow-x-auto border-b border-[var(--app-rule)] px-4 py-2 lg:w-44 lg:flex-col lg:border-0 lg:px-3 lg:py-0">
                {matches.filter(section => section.group === "Preferences").map(({ id, label }) => (
                  <button type="button" key={id} aria-current={active.id === id ? "page" : undefined} onClick={() => setSelected(id)} className={navigationButton + (active.id === id ? " bg-[var(--app-active)]" : " text-[var(--app-muted)] hover:bg-[var(--app-raised)]")}>{label}</button>
                ))}
              </nav>
            )}
            <section key={active.id} aria-label={active.label} className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-[var(--mobile-gutter,1.25rem)] pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] md:px-8 lg:pt-1">
              <h2 className="mb-5 text-xl font-semibold tracking-tight">{active.id === "application" ? "Appearance" : active.label}</h2>
              {(active.id==="application" || active.id==="editor") && <AppearanceSettings editor={active.id === "editor"} />}
              {preferences && active.id!=="application" && <AccountPreferences section={active.id}/>}
              {active.id==="privacy" && <DeviceSessions/>}
              {active.id === "account" && <AccountSettings />}
              {active.id === "sync" && <SyncSettings />}
              {active.id === "data" && <DataSettings />}
            </section>
          </div>
        ) : (
          <div role="status" className="flex-1 px-6 py-10 text-sm">
            <SpiralNotebook aria-hidden="true" size={56} className="mb-3" /><p className="font-semibold">No settings found</p>
            <button type="button" className="mt-2 min-h-11 text-[var(--app-focus)] underline" onClick={() => setSearch("")}>Clear search</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
