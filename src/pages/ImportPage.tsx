import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  Link2,
  Camera,
  Scan,
  Check,
  Loader2,
  Sparkles,
  ImagePlus,
  FileSearch,
  X,
  Info,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { Recipe } from '../types';
import {
  ImportUrlResult,
  createId,
  importRecipeFromPhoto,
  importRecipeFromUrl,
} from '../services/recipeService';
import { RecipeCover } from '../components/RecipeCover';

interface ImportPageProps {
  activeUser: string;
  onBack: () => void;
  onAddRecipe: (recipe: Recipe) => void;
  onEditDraft: (recipe: Recipe) => void;
}

export const ImportPage: React.FC<ImportPageProps> = ({
  activeUser,
  onBack,
  onAddRecipe,
  onEditDraft,
}) => {
  const [url, setUrl] = useState('');
  const [mode, setMode] = useState<'url' | 'photo'>('url');
  const [loading, setLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importResult, setImportResult] = useState<ImportUrlResult | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const previewRef = useRef<HTMLElement | null>(null);

  const detectedRecipe = importResult?.recipe ?? null;

  const scrollToPreview = () => {
    setTimeout(() => {
      previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) {
      setUrlError('Collez d’abord le lien d’une recette (ex. Marmiton, 750g ou blog).');
      return;
    }

    setUrlError(null);
    setImportResult(null);
    setPhotoPreview(null);
    setLoading(true);
    setMode('url');

    try {
      const result = await importRecipeFromUrl(cleaned, activeUser);
      setImportResult(result);
      scrollToPreview();
    } catch (err) {
      setUrlError(
        err instanceof Error
          ? err.message
          : 'Impossible d’analyser ce lien. Vérifiez l’adresse et réessayez.'
      );
    } finally {
      setLoading(false);
    }
  };

  const processImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setPhotoError('Veuillez sélectionner un fichier image (JPG, PNG, WEBP…).');
      return;
    }

    setPhotoError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      setPhotoPreview(dataUrl);
      setUrlError(null);
      setImportResult(null);
      setMode('photo');
      setLoading(true);
      try {
        const result = await importRecipeFromPhoto(dataUrl, file.name, activeUser);
        setImportResult(result);
        scrollToPreview();
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Allow selecting the same file again if needed
    e.target.value = '';
    processImageFile(file);
  };

  const handleClearPhoto = () => {
    setPhotoPreview(null);
    setPhotoError(null);
    if (importResult?.recipe.source === 'Photo scannée') {
      setImportResult(null);
    }
  };

  const handleClearUrl = () => {
    setUrl('');
    setUrlError(null);
    setImportResult(null);
  };

  return (
    <div className="px-5 pt-safe pb-28 space-y-5 animate-screen">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Retour"
          className="w-9 h-9 rounded-full hover:bg-white flex items-center justify-center text-ink-900 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-[18px] font-extrabold text-ink-900 tracking-tight">
          Importer une recette
        </h1>
        <button
          type="button"
          onClick={onBack}
          className="text-[13.5px] font-bold text-coral-500 hover:text-coral-600 px-1"
        >
          Annuler
        </button>
      </header>

      {/* Segmented tabs */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-white/90 border border-mint-100 shadow-card">
        <button
          type="button"
          onClick={() => setMode('url')}
          className={`py-2 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all ${
            mode === 'url'
              ? 'bg-coral-50 text-coral-600 shadow-sm'
              : 'text-ink-500 hover:text-ink-900'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          Lien web
        </button>
        <button
          type="button"
          onClick={() => setMode('photo')}
          className={`py-2 rounded-xl text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-all ${
            mode === 'photo'
              ? 'bg-coral-50 text-coral-600 shadow-sm'
              : 'text-ink-500 hover:text-ink-900'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          Photo / Scan
        </button>
      </div>

      {/* Card 1: Importer via un lien web */}
      <section
        className={`bg-white rounded-[26px] p-4 shadow-soft border transition-all space-y-3 ${
          mode === 'url' ? 'border-coral-200/70' : 'border-white opacity-95'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-mint-50 text-ink-900 flex items-center justify-center shrink-0">
            <Link2 className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-bold text-ink-900 leading-tight">
              Importer via un lien web
            </h2>
            <p className="text-[11px] text-ink-500">
              Sites de recettes (Marmiton, 750g, blogs…) ou liens Pinterest (pin.it)
            </p>
          </div>
        </div>

        <form onSubmit={handleImportUrl} className="space-y-3">
          <div className="relative">
            <Link2 className="w-4 h-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={url}
              onFocus={() => setMode('url')}
              onChange={(e) => {
                setUrl(e.target.value);
                if (urlError) setUrlError(null);
              }}
              placeholder="Coller un lien (Marmiton, 750g...)"
              className="w-full h-12 pl-10 pr-10 rounded-2xl border border-gray-200 bg-[#FAFDFC] text-[13.5px] text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-coral-400/40 focus:border-coral-400 transition-all"
            />
            {url && (
              <button
                type="button"
                onClick={handleClearUrl}
                aria-label="Effacer le lien"
                className="w-6 h-6 rounded-full bg-gray-100 hover:bg-gray-200 text-ink-500 flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {urlError && (
            <p className="text-[11.5px] font-semibold text-red-500 px-1">{urlError}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-2xl bg-coral-500 hover:bg-coral-600 disabled:opacity-70 text-white font-bold text-[14.5px] shadow-coral flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
          >
            {loading && mode === 'url' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyse du lien en cours...
              </>
            ) : (
              'Importer la recette'
            )}
          </button>
        </form>
      </section>

      {/* Card 2: Scanner / Importer une photo */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 px-0.5">
          <Camera className="w-[18px] h-[18px] text-ink-900 shrink-0" />
          <div>
            <h2 className="text-[15px] font-bold text-ink-900 leading-tight">
              Importer / Prendre en photo
            </h2>
            <p className="text-[11px] text-ink-500">
              Depuis votre galerie, vos fichiers, l’appareil photo ou par glisser-déposer
            </p>
          </div>
        </div>

        {/* Camera input (opens camera directly on mobile) */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Gallery / File input (opens photo library or file explorer) */}
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
            setMode('photo');
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) processImageFile(file);
          }}
          className={`w-full rounded-[26px] border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition-all bg-white/85 ${
            isDragging
              ? 'border-coral-500 bg-coral-50/70 scale-[1.01]'
              : mode === 'photo'
              ? 'border-coral-300'
              : 'border-mint-200'
          }`}
        >
          {photoPreview ? (
            <div className="space-y-3.5 w-full">
              <div className="relative w-32 h-32 mx-auto rounded-2xl overflow-hidden shadow-sm ring-4 ring-mint-100">
                <img
                  src={photoPreview}
                  alt="Aperçu de la photo"
                  className="w-full h-full object-cover"
                />
                {loading && (
                  <div className="absolute inset-0 bg-ink-900/45 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
                {!loading && (
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    aria-label="Retirer la photo"
                    className="w-6 h-6 rounded-full bg-ink-900/70 hover:bg-ink-900 text-white flex items-center justify-center absolute top-1.5 right-1.5 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('photo');
                    galleryInputRef.current?.click();
                  }}
                  className="h-10 px-3 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 shadow-coral transition-colors"
                >
                  <ImagePlus className="w-4 h-4 shrink-0" />
                  Importer une photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('photo');
                    cameraInputRef.current?.click();
                  }}
                  className="h-10 px-3 rounded-2xl bg-white hover:bg-mint-50 border border-mint-200 text-ink-900 text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Camera className="w-4 h-4 text-mint-600 shrink-0" />
                  Reprendre
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full space-y-4">
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-mint-50 text-ink-500 flex items-center justify-center mb-2.5">
                  <Scan className="w-8 h-8" strokeWidth={1.6} />
                </div>
                <p className="text-[14.5px] font-bold text-ink-900">
                  {isDragging ? 'Déposez votre image ici' : 'Ajouter une photo de recette'}
                </p>
                <p className="text-[12px] text-ink-500 mt-0.5 max-w-[270px]">
                  Importez une image depuis votre appareil ou prenez une photo directement
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('photo');
                    galleryInputRef.current?.click();
                  }}
                  className="h-11 px-3 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-[13px] font-bold flex items-center justify-center gap-1.5 shadow-coral transition-all active:scale-[0.98]"
                >
                  <ImagePlus className="w-4 h-4 shrink-0" />
                  Importer photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('photo');
                    cameraInputRef.current?.click();
                  }}
                  className="h-11 px-3 rounded-2xl bg-white hover:bg-mint-50 border border-mint-200 text-ink-900 text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
                >
                  <Camera className="w-4 h-4 text-mint-600 shrink-0" />
                  Appareil photo
                </button>
              </div>
            </div>
          )}
        </div>

        {photoError && (
          <p className="text-[11.5px] font-semibold text-red-500 px-1">{photoError}</p>
        )}
      </section>

      {/* Card 3: Aperçu de l'importation */}
      <section ref={previewRef} className="space-y-2.5 scroll-mt-6">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-bold text-ink-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-coral-500" />
            Aperçu de l’importation
          </h2>
          {detectedRecipe && importResult && (
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                importResult.mode === 'extracted'
                  ? 'bg-pastel-mint text-pastel-mint-text'
                  : 'bg-coral-50 text-coral-600'
              }`}
            >
              {importResult.mode === 'extracted' ? 'Extrait' : 'À compléter'}
            </span>
          )}
        </div>

        <div className="bg-white rounded-[26px] p-4 shadow-soft border border-white space-y-4">
          {loading ? (
            <div className="space-y-3 py-2">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-2xl animate-shimmer shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 rounded-lg animate-shimmer" />
                  <div className="h-3 w-1/2 rounded-lg animate-shimmer" />
                </div>
              </div>
              <div className="flex gap-2">
                <div className="h-7 w-28 rounded-full animate-shimmer" />
                <div className="h-7 w-24 rounded-full animate-shimmer" />
              </div>
            </div>
          ) : detectedRecipe && importResult ? (
            <div key={detectedRecipe.id} className="space-y-3.5 animate-pop">
              {/* Status banner */}
              <div
                className={`rounded-2xl px-3 py-2.5 flex items-start gap-2 text-[11.5px] leading-snug ${
                  importResult.mode === 'extracted'
                    ? 'bg-pastel-mint/70 text-pastel-mint-text'
                    : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                }`}
              >
                {importResult.mode === 'extracted' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{importResult.notice}</span>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="w-[68px] h-[68px] rounded-2xl overflow-hidden shrink-0 shadow-sm">
                  <RecipeCover
                    image={detectedRecipe.image}
                    title={detectedRecipe.title}
                    category={detectedRecipe.category}
                    className="w-full h-full object-cover"
                    iconClassName="w-7 h-7"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[15.5px] font-extrabold text-ink-900 leading-tight line-clamp-2">
                    {detectedRecipe.title}
                  </h3>
                  <p className="text-[12px] text-ink-500 mt-0.5">
                    {detectedRecipe.source} · {detectedRecipe.prepTime + (detectedRecipe.cookTime ?? 0)} min ·{' '}
                    {detectedRecipe.category}
                  </p>
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pastel-mint text-pastel-mint-text text-[11px] font-bold">
                      <Check className="w-3 h-3" strokeWidth={2.8} />
                      {detectedRecipe.ingredients.length} Ingrédient
                      {detectedRecipe.ingredients.length > 1 ? 's' : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pastel-sky text-pastel-sky-text text-[11px] font-bold">
                      <Check className="w-3 h-3" strokeWidth={2.8} />
                      {detectedRecipe.steps.length} Étape
                      {detectedRecipe.steps.length > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
              </div>

              {detectedRecipe.description && importResult.mode !== 'slug' && (
                <p className="text-[12px] text-ink-600 leading-relaxed line-clamp-3 bg-mint-50/70 rounded-2xl px-3 py-2">
                  {detectedRecipe.description}
                </p>
              )}

              {detectedRecipe.sourceUrl && (
                <a
                  href={detectedRecipe.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-mint-600 hover:underline truncate max-w-full"
                >
                  <ExternalLink className="w-3 h-3 shrink-0" />
                  <span className="truncate">{detectedRecipe.sourceUrl}</span>
                </a>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => onEditDraft(detectedRecipe)}
                  className="h-11 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 text-ink-900 text-[13.5px] font-bold transition-colors"
                >
                  Modifier
                </button>
                <button
                  type="button"
                  onClick={() => onAddRecipe({ ...detectedRecipe, id: createId('imp') })}
                  className="h-11 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-[13.5px] font-bold shadow-coral transition-colors active:scale-[0.98]"
                >
                  Ajouter au carnet
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3.5 py-1">
              <span className="w-11 h-11 rounded-2xl bg-mint-50 text-mint-600 flex items-center justify-center shrink-0">
                <FileSearch className="w-5 h-5" strokeWidth={1.9} />
              </span>
              <div className="space-y-1">
                <p className="text-[13.5px] font-bold text-ink-900">
                  En attente d’une importation
                </p>
                <p className="text-[12px] text-ink-500 leading-relaxed">
                  Dès que vous soumettez un lien web ou une photo, un aperçu détaillé (titre, durée, ingrédients et étapes détectés) apparaîtra ici pour vous permettre de le modifier ou de l’enregistrer dans votre carnet.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
