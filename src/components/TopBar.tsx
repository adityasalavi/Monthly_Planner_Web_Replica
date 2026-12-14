export type ActiveSection = 'create' | 'register' | 'library' | 'annual';

interface TopBarProps {
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
  hasActivePlan: boolean;
  savedPlansCount: number;
  onStartNewPlan: () => void;
}

export function TopBar({
  activeSection,
  onNavigate,
  hasActivePlan,
  savedPlansCount,
  onStartNewPlan,
}: TopBarProps) {
  const navItems: { id: ActiveSection; label: string; disabled?: boolean }[] = [
    { id: 'create', label: 'नियोजन निर्मिती' },
    { id: 'register', label: '१० स्तंभी तक्ता', disabled: !hasActivePlan },
    {
      id: 'library',
      label: savedPlansCount > 0 ? `जतन नियोजने (${savedPlansCount})` : 'जतन नियोजने',
    },
    { id: 'annual', label: 'वार्षिक संदर्भ' },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-300/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('create')}
          className="font-display text-left text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Smart Monthly Planner AI
        </button>

        <nav
          aria-label="मुख्य विभाग"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  item.disabled
                    ? 'cursor-not-allowed text-slate-300'
                    : isActive
                      ? 'text-blue-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-blue-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartNewPlan}
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            नवीन नियोजन
          </button>
        </div>
      </div>

      {/* Mobile compact navigation */}
      <nav
        aria-label="मोबाईल विभाग"
        className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2 text-xs font-medium"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              onClick={() => onNavigate(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 ${
                item.disabled
                  ? 'text-slate-300'
                  : isActive
                    ? 'text-blue-700 font-semibold underline underline-offset-4'
                    : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
