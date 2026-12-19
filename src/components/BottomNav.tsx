import React from 'react';
import { Home, LayoutGrid, ScanLine, User } from 'lucide-react';
import { TabRoute } from '../types';

interface BottomNavProps {
  activeTab: TabRoute;
  pendingInvitesCount?: number;
  onSelect: (tab: TabRoute) => void;
}

/** Icône casserole fumante fidèle à la maquette Kabaka */
function CookingPotGlyph({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Steam lines */}
      <path
        d="M12.5 11.5c0-1.9 1.6-2.1 1.6-4S12.5 5.4 12.5 4.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M18 11c0-2.1 1.6-2.3 1.6-4.4S18 4.4 18 3.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M23.5 11.5c0-1.9 1.6-2.1 1.6-4s-1.6-2.1-1.6-3"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Pot lid rim */}
      <rect x="8" y="14" width="20" height="2.4" rx="1.2" fill="currentColor" />
      {/* Handles */}
      <rect x="4.5" y="18.2" width="4.5" height="2.8" rx="1.4" fill="currentColor" />
      <rect x="27" y="18.2" width="4.5" height="2.8" rx="1.4" fill="currentColor" />
      {/* Pot body */}
      <path
        d="M8.5 17.8h19v6.7a6.5 6.5 0 0 1-6.5 6.5h-6a6.5 6.5 0 0 1-6.5-6.5v-6.7Z"
        fill="currentColor"
      />
    </svg>
  );
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  pendingInvitesCount = 0,
  onSelect,
}) => {
  const navItems: { id: TabRoute; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Accueil', icon: <Home className="w-[22px] h-[22px]" strokeWidth={activeTab === 'home' ? 2.3 : 1.8} /> },
    { id: 'planning', label: 'Planning', icon: <LayoutGrid className="w-[22px] h-[22px]" strokeWidth={activeTab === 'planning' ? 2.3 : 1.8} /> },
    { id: 'import', label: 'Importer', icon: <ScanLine className="w-[22px] h-[22px]" strokeWidth={activeTab === 'import' ? 2.3 : 1.8} /> },
    { id: 'profile', label: 'Cercle', icon: <User className="w-[22px] h-[22px]" strokeWidth={activeTab === 'profile' ? 2.3 : 1.8} /> },
  ];

  const leftItems = navItems.slice(0, 2);
  const rightItems = navItems.slice(2, 4);

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 pointer-events-none flex justify-center px-3 pb-safe">
      <nav
        aria-label="Navigation principale"
        className="pointer-events-auto relative w-full max-w-[440px] bg-white/95 backdrop-blur-md rounded-[28px] shadow-nav border border-[#F5DFCC]/60 h-[66px] px-3 flex items-center justify-between"
      >
        {/* Left Tabs */}
        <div className="flex items-center flex-1 justify-around">
          {leftItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 w-16 h-12 rounded-2xl transition-all duration-200 ${
                  active ? 'text-[#8E0E0E]' : 'text-[#8C837E] hover:text-[#1F1815]'
                }`}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
              >
                {item.icon}
                {item.id === 'profile' && pendingInvitesCount > 0 && (
                  <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-[#8E0E0E] text-white text-[9.5px] font-extrabold flex items-center justify-center ring-2 ring-white">
                    {pendingInvitesCount}
                  </span>
                )}
                <span className={`text-[10px] font-semibold tracking-tight ${active ? 'opacity-100' : 'opacity-80'}`}>
                  {item.label}
                </span>
                {active && (
                  <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[#8E0E0E]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Center Floating Bordeaux Button (Casserole) */}
        <div className="relative flex flex-col items-center justify-center w-[74px] shrink-0">
          <button
            type="button"
            onClick={() => onSelect('add')}
            aria-label="Ajouter une recette"
            className={`absolute -top-[34px] w-[62px] h-[62px] rounded-full flex items-center justify-center text-white transition-all duration-200 active:scale-95 ring-[5px] ring-[#FAF6F0] shadow-bordeaux ${
              activeTab === 'add'
                ? 'bg-[#730B0B] scale-105'
                : 'bg-[#8E0E0E] hover:bg-[#730B0B] hover:scale-105'
            }`}
          >
            <CookingPotGlyph className="w-[30px] h-[30px]" />
          </button>
          <span className={`mt-7 text-[10px] font-semibold ${activeTab === 'add' ? 'text-[#8E0E0E]' : 'text-[#8C837E]'}`}>
            Ajouter
          </span>
        </div>

        {/* Right Tabs */}
        <div className="flex items-center flex-1 justify-around">
          {rightItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 w-16 h-12 rounded-2xl transition-all duration-200 ${
                  active ? 'text-[#8E0E0E]' : 'text-[#8C837E] hover:text-[#1F1815]'
                }`}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
              >
                {item.icon}
                {item.id === 'profile' && pendingInvitesCount > 0 && (
                  <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-[#8E0E0E] text-white text-[9.5px] font-extrabold flex items-center justify-center ring-2 ring-white">
                    {pendingInvitesCount}
                  </span>
                )}
                <span className={`text-[10px] font-semibold tracking-tight ${active ? 'opacity-100' : 'opacity-80'}`}>
                  {item.label}
                </span>
                {active && (
                  <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[#8E0E0E]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
