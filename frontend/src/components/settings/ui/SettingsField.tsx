const SettingField: React.FC<{
  label: string;
  description?: string;
  children: React.ReactNode;
}> = ({ label, description, children }) => (
  <div className="flex items-center justify-between py-2 lg:py-3.5 border-b border-[var(--app-rule)] last:border-0">
    <div className="flex flex-col">
      <span className="text-sm font-medium text-[var(--app-text)]">{label}</span>
      {description && (
        <span className="text-xs text-[var(--app-muted)] mt-0.5">{description}</span>
      )}
    </div>
    <div className="ml-4 shrink-0">{children}</div>
  </div>
);

export default SettingField;
