import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone } from 'lucide-react';
import { useInstallPrompt } from '../hooks/useInstallPrompt';

export const InstallPromptBanner: React.FC = () => {
  const { canInstallAndroid, canShowIOSGuide, isDismissed, promptInstall, dismissBanner } =
    useInstallPrompt();
  const [showIOSModal, setShowIOSModal] = useState(false);

  if (isDismissed || (!canInstallAndroid && !canShowIOSGuide)) {
    return null;
  }

  return (
    <>
      <div className="bg-white/90 backdrop-blur-sm border border-mint-200 rounded-2xl px-3.5 py-2.5 flex items-center gap-3 shadow-card animate-screen">
        <div className="w-9 h-9 rounded-xl bg-coral-50 text-coral-500 flex items-center justify-center shrink-0">
          <Smartphone className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[12.5px] font-bold text-ink-900 leading-tight">
            Installer Kabaka
          </p>
          <p className="text-[11px] text-ink-500 truncate">
            Accès rapide & recettes hors ligne
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (canInstallAndroid) {
              void promptInstall();
            } else {
              setShowIOSModal(true);
            }
          }}
          className="px-3 py-1.5 rounded-full bg-coral-500 hover:bg-coral-600 text-white text-[11.5px] font-semibold flex items-center gap-1.5 transition-colors shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Installer
        </button>
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Fermer"
          className="text-ink-400 hover:text-ink-600 p-1 rounded-full shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {showIOSModal && (
        <div className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-xl animate-pop space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <img src="/apple-touch-icon.png" alt="Kabaka" className="w-11 h-11 rounded-2xl shadow-sm" />
                <div>
                  <h3 className="text-base font-bold text-ink-900">Installer sur iPhone</h3>
                  <p className="text-xs text-ink-500">En 2 gestes depuis Safari</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                className="p-1.5 rounded-full bg-mint-50 text-ink-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-ink-600">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-mint-50">
                <div className="w-8 h-8 rounded-xl bg-white text-coral-500 flex items-center justify-center shadow-sm shrink-0">
                  <Share className="w-4 h-4" />
                </div>
                <p className="text-[13px] leading-snug">
                  Appuyez sur le bouton <span className="font-semibold text-ink-900">Partager</span> en bas de Safari.
                </p>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-mint-50">
                <div className="w-8 h-8 rounded-xl bg-white text-mint-600 flex items-center justify-center shadow-sm shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <p className="text-[13px] leading-snug">
                  Sélectionnez <span className="font-semibold text-ink-900">Sur l’écran d’accueil</span> puis <span className="font-semibold text-ink-900">Ajouter</span>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="w-full py-3 rounded-2xl bg-coral-500 text-white font-semibold text-sm hover:bg-coral-600 transition-colors"
            >
              Compris !
            </button>
          </div>
        </div>
      )}
    </>
  );
};
