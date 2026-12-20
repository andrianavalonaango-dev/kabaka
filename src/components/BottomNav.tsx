import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { BookPlus, Home, ImagePlus, LayoutGrid, Plus, Sparkles, User, X } from 'lucide-react';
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
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const navItems: { id: TabRoute; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Accueil', icon: <Home className="w-[22px] h-[22px]" strokeWidth={activeTab === 'home' ? 2.3 : 1.8} /> },
    { id: 'planning', label: 'Planning', icon: <LayoutGrid className="w-[22px] h-[22px]" strokeWidth={activeTab === 'planning' ? 2.3 : 1.8} /> },
    { id: 'suggestion', label: 'Idées', icon: <Sparkles className="w-[22px] h-[22px]" strokeWidth={activeTab === 'suggestion' ? 2.3 : 1.8} /> },
    { id: 'profile', label: 'Cercle', icon: <User className="w-[22px] h-[22px]" strokeWidth={activeTab === 'profile' ? 2.3 : 1.8} /> },
  ];

  const leftItems = navItems.slice(0, 2);
  const rightItems = navItems.slice(2);
  const addMenu = addMenuOpen && typeof document !== 'undefined'
    ? createPortal(
        <>
          <button type="button" aria-label="Fermer le menu" onClick={() => setAddMenuOpen(false)} className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <div role="dialog" aria-modal="true" aria-label="Ajouter au carnet" className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] left-1/2 z-50 max-h-[calc(100dvh-8rem)] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 overflow-y-auto rounded-[24px] border border-[#F5DFCC] bg-white p-3 shadow-nav md:bottom-auto md:top-1/2 md:-translate-y-1/2">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-sm font-extrabold text-[#1F1815]">Ajouter au carnet</p>
              <button type="button" onClick={() => setAddMenuOpen(false)} aria-label="Fermer" className="rounded-full p-1.5 text-[#8C837E] hover:bg-[#FFF2E6]"><X className="h-4 w-4" /></button>
            </div>
            <button type="button" onClick={() => { setAddMenuOpen(false); onSelect('add'); }} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-[#FFF2E6]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8E0E0E] text-white"><BookPlus className="h-5 w-5" /></span>
              <span><span className="block text-sm font-bold text-[#1F1815]">Nouvelle recette</span><span className="text-xs text-[#8C837E]">Écrire les ingrédients et les étapes</span></span>
            </button>
            <button type="button" onClick={() => { setAddMenuOpen(false); onSelect('import'); }} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-[#FFF2E6]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2E6] text-[#8E0E0E]"><ImagePlus className="h-5 w-5" /></span>
              <span><span className="block text-sm font-bold text-[#1F1815]">Importer (lien / photo)</span><span className="text-xs text-[#8C837E]">Extraire une recette existante</span></span>
            </button>
          </div>
        </>,
        document.body
      )
    : null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 pointer-events-none flex justify-center px-3 pb-safe">
      {addMenu}
      <nav
        aria-label="Navigation principale"
        className="pointer-events-auto relative grid h-[66px] w-full max-w-[440px] grid-cols-5 items-center rounded-[28px] border border-[#F5DFCC]/60 bg-white/95 px-2 shadow-nav backdrop-blur-md"
      >
        {leftItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 h-12 rounded-2xl transition-all duration-200 ${
                  active ? 'text-[#8E0E0E]' : 'text-[#8C837E] hover:text-[#1F1815]'
                }`}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
              >
                {item.icon}
                {item.id === 'profile' && pendingInvitesCount > 0 && <span className="absolute right-1 top-1 min-w-[16px] h-4 rounded-full bg-[#8E0E0E] px-1 text-[9.5px] font-extrabold text-white ring-2 ring-white">{pendingInvitesCount}</span>}
                <span className={`text-[10px] font-semibold tracking-tight ${active ? 'opacity-100' : 'opacity-80'}`}>
                  {item.label}
                </span>
                {active && (
                  <span className="absolute bottom-0 h-1 w-6 rounded-full bg-[#8E0E0E]/10" />
                )}
              </button>
            );
          })}

        <div className="relative flex h-full items-center justify-center">
          <button
            type="button"
            onClick={() => setAddMenuOpen((open) => !open)}
            aria-label={addMenuOpen ? 'Fermer le menu ajouter' : 'Ajouter une recette ou importer'}
            aria-expanded={addMenuOpen}
            className="flex h-[54px] w-[54px] items-center justify-center rounded-full border-[4px] border-white bg-[#8E0E0E] text-white shadow-[0_5px_14px_rgba(142,14,14,0.24)] transition-transform active:scale-95"
          >
            {addMenuOpen ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" strokeWidth={2.5} />}
          </button>
        </div>

        {rightItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 h-12 rounded-2xl transition-all duration-200 ${
                  active ? 'text-[#8E0E0E]' : 'text-[#8C837E] hover:text-[#1F1815]'
                }`}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
              >
                {item.icon}
                {item.id === 'profile' && pendingInvitesCount > 0 && <span className="absolute right-1 top-1 min-w-[16px] h-4 rounded-full bg-[#8E0E0E] px-1 text-[9.5px] font-extrabold text-white ring-2 ring-white">{pendingInvitesCount}</span>}
                <span className={`text-[10px] font-semibold tracking-tight ${active ? 'opacity-100' : 'opacity-80'}`}>
                  {item.label}
                </span>
                {active && (
                  <span className="absolute bottom-0 h-1 w-6 rounded-full bg-[#8E0E0E]/10" />
                )}
              </button>
            );
          })}
      </nav>
    </div>
  );
};
