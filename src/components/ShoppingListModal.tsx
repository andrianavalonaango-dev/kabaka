import React from 'react';
import { X, ShoppingBag, Check, Copy, RotateCcw } from 'lucide-react';
import { ShoppingItem } from '../types';

interface ShoppingListModalProps {
  open: boolean;
  items: ShoppingItem[];
  onClose: () => void;
  onToggleCheck: (key: string) => void;
  onClearChecks: () => void;
  onNotify: (msg: string, tone?: 'coral' | 'mint') => void;
}

export const ShoppingListModal: React.FC<ShoppingListModalProps> = ({
  open,
  items,
  onClose,
  onToggleCheck,
  onClearChecks,
  onNotify,
}) => {
  if (!open) return null;

  const grouped = items.reduce<Record<string, ShoppingItem[]>>((acc, item) => {
    if (!acc[item.aisle]) acc[item.aisle] = [];
    acc[item.aisle].push(item);
    return acc;
  }, {});

  const checkedCount = items.filter((i) => i.checked).length;
  const progress = items.length > 0 ? Math.round((checkedCount / items.length) * 100) : 0;

  const handleCopyList = async () => {
    const lines = Object.entries(grouped).map(
      ([aisle, list]) =>
        `• ${aisle}\n${list.map((i) => `  [${i.checked ? 'x' : ' '}] ${i.displayText}`).join('\n')}`
    );
    const fullText = `Liste de courses Kabaka :\n\n${lines.join('\n\n')}`;
    try {
      await navigator.clipboard.writeText(fullText);
      onNotify('Liste copiée dans le presse-papiers !', 'mint');
    } catch {
      onNotify('Impossible de copier automatiquement', 'coral');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink-900/45 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div className="w-full max-w-[460px] max-h-[88dvh] bg-[#FAF6F0] rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl flex flex-col animate-pop">
        {/* Header */}
        <div className="px-5 pt-5 pb-4 bg-white border-b border-mint-100 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-coral-50 text-coral-500 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[17px] font-extrabold text-ink-900 leading-tight">
                  Liste de courses
                </h2>
                <p className="text-xs text-ink-500">
                  {items.length} ingrédients fusionnés cette semaine
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-mint-50 text-ink-600 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress */}
          {items.length > 0 && (
            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11.5px] font-semibold">
                <span className="text-ink-500">
                  {checkedCount} / {items.length} cochés
                </span>
                <span className="text-mint-600">{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-mint-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-mint-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {items.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-coral-50 text-coral-500 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-6 h-6" strokeWidth={1.9} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-ink-900">Aucun repas planifié</p>
                <p className="text-xs text-ink-500 max-w-[260px] mx-auto leading-relaxed">
                  Ajoutez des plats à votre planning de la semaine pour fusionner automatiquement tous leurs ingrédients ici.
                </p>
              </div>
            </div>
          ) : (
            Object.entries(grouped).map(([aisle, list]) => (
              <div key={aisle} className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-mint-600 px-1">
                  {aisle}
                </h3>
                <div className="bg-white rounded-3xl p-2 border border-mint-100/80 shadow-card divide-y divide-gray-100">
                  {list.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onToggleCheck(item.key)}
                      className="w-full flex items-start gap-3 px-3 py-2.5 text-left hover:bg-mint-50/40 rounded-xl transition-colors"
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          item.checked
                            ? 'bg-mint-500 border-mint-500 text-white'
                            : 'border-gray-300 bg-white'
                        }`}
                      >
                        {item.checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-[13.5px] font-medium leading-snug ${
                            item.checked ? 'line-through text-ink-400' : 'text-ink-900'
                          }`}
                        >
                          {item.displayText}
                        </p>
                        <p className="text-[11px] text-ink-400 truncate mt-0.5">
                          Pour : {item.fromRecipes.join(', ')}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-5 py-4 bg-white border-t border-mint-100 flex items-center gap-2.5 shrink-0 pb-safe">
            <button
              type="button"
              onClick={onClearChecks}
              className="px-4 h-11 rounded-2xl border border-gray-200 text-ink-600 text-xs font-bold flex items-center gap-1.5 hover:bg-gray-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Décocher
            </button>
            <button
              type="button"
              onClick={handleCopyList}
              className="flex-1 h-11 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-coral transition-colors"
            >
              <Copy className="w-4 h-4" />
              Copier la liste
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
