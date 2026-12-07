import React, { useState } from 'react';
import { Globe, ImagePlus, Link2, Sparkles, Trash2 } from 'lucide-react';
import { useWedding } from '../../context/WeddingContext';
import { extractThemeFromVisionBoard } from '../../lib/aiClient';

async function fileToCompactDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const VisionMoodBoard: React.FC = () => {
  const {
    visionBoard,
    weddingConfig,
    addVisionItem,
    deleteVisionItem,
    saveWeddingConfig,
    isOnline,
  } = useWedding();

  const [title, setTitle] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [editorialSummary, setEditorialSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const dataUrl = await fileToCompactDataUrl(file);
      await addVisionItem({
        title: title.trim() || file.name.replace(/\.[^.]+$/, ''),
        imageUrl: dataUrl,
        palette: [],
        styleTags: [],
        notes: notes.trim() || 'Uploaded inspiration photo',
      });
      setTitle('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUrlAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrlInput.trim()) return;
    setError(null);
    setUploading(true);
    try {
      await addVisionItem({
        title: title.trim() || 'Curated Inspiration',
        imageUrl: imageUrlInput.trim(),
        palette: [],
        styleTags: [],
        notes: notes.trim(),
      });
      setTitle('');
      setImageUrlInput('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save inspiration URL.');
    } finally {
      setUploading(false);
    }
  };

  const handleExtractPalette = async () => {
    if (visionBoard.length === 0) {
      setError('Add at least one inspiration photo before extracting a palette.');
      return;
    }
    if (!isOnline) {
      setError('Theme extraction requires an active connection to reach Gemini Vision.');
      return;
    }

    setError(null);
    setExtracting(true);
    try {
      const result = await extractThemeFromVisionBoard(
        visionBoard.slice(0, 5).map((item) => ({
          url: item.imageUrl,
          title: item.title,
        }))
      );
      setEditorialSummary(result.editorialSummary);
      await saveWeddingConfig({
        activePalette: result.palette,
        themeKeywords: result.styleTags.slice(0, 8),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract theme palette.');
    } finally {
      setExtracting(false);
    }
  };

  const handleTogglePublish = async () => {
    setError(null);
    try {
      await saveWeddingConfig({ publishTheme: !weddingConfig.publishTheme });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update publish setting.');
    }
  };

  const activeSwatches = [
    { label: 'Primary', hex: weddingConfig.activePalette.primaryHex },
    { label: 'Secondary', hex: weddingConfig.activePalette.secondaryHex },
    { label: 'Accent', hex: weddingConfig.activePalette.accentHex },
    { label: 'Surface', hex: weddingConfig.activePalette.surfaceHex },
    { label: 'Ink', hex: weddingConfig.activePalette.inkHex },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E3DDD3] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#6B6259]">
            Art Direction &amp; Live Website Skin
          </p>
          <h2 className="mt-1 font-editorial text-3xl font-medium text-[#241E1A]">
            Vision &amp; Mood Board
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExtractPalette}
            disabled={extracting || visionBoard.length === 0}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#4A5D46] px-4 py-2 text-xs font-semibold text-[#FAF8F4] transition-colors hover:bg-[#3c4d39] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            {extracting ? 'Extracting Palette...' : 'Extract Theme & Palette'}
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={weddingConfig.publishTheme}
            onClick={handleTogglePublish}
            className={`inline-flex min-h-[44px] items-center gap-2.5 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              weddingConfig.publishTheme
                ? 'border-[#4A5D46] bg-[#4A5D46]/10 text-[#4A5D46]'
                : 'border-[#E3DDD3] bg-white text-[#241E1A] hover:bg-[#F2EFE9]'
            }`}
          >
            <Globe className="h-4 w-4" />
            <span>
              Publish Theme to Wedding Website: {weddingConfig.publishTheme ? 'On' : 'Off'}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#A63A32]/30 bg-[#A63A32]/10 px-4 py-3 text-sm text-[#A63A32]"
        >
          {error}
        </div>
      )}

      {/* Active Extracted Palette & Style Tags */}
      <section className="rounded-2xl border border-[#E3DDD3] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-semibold text-[#241E1A]">
              Extracted 5-Color Palette &amp; Style Keywords
            </h3>
            <p className="mt-1 text-xs text-[#6B6259]">
              {editorialSummary ||
                'Toggle "Publish Theme to Wedding Website" to apply these colors and keywords live to /wedding.'}
            </p>
          </div>
          <span className="text-xs font-medium text-[#6B6259]">
            {weddingConfig.publishTheme ? 'Active on /wedding' : 'Using default editorial mood'}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {activeSwatches.map((swatch) => (
            <div
              key={swatch.label}
              className="overflow-hidden rounded-xl border border-[#E3DDD3] bg-[#FAF8F4]"
            >
              <div className="h-14 w-full" style={{ backgroundColor: swatch.hex }} />
              <div className="px-3 py-2">
                <p className="text-xs font-medium text-[#241E1A]">{swatch.label}</p>
                <p className="font-mono-num text-xs text-[#6B6259]">{swatch.hex}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-[#E3DDD3] pt-4">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Style Tags</p>
          <p className="mt-1 text-sm font-medium text-[#241E1A]">
            {weddingConfig.themeKeywords.length > 0
              ? weddingConfig.themeKeywords.join(' · ')
              : 'No style tags extracted yet'}
          </p>
        </div>
      </section>

      {/* Add Inspiration Form */}
      <section className="grid grid-cols-1 gap-6 rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9]/60 p-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h3 className="text-sm font-semibold text-[#241E1A]">Add Inspiration to Board</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#6B6259]">
            Upload floral, stationery, or table-setting photos from your device or paste an image
            URL. Offline additions save locally and sync automatically.
          </p>
          <div className="mt-4 space-y-3">
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Photo title (e.g., Taper Candle Tablescape)"
              className="w-full rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
            <input
              type="text"
              maxLength={600}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional styling notes"
              className="w-full rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <label className="flex min-h-[92px] cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed border-[#C9B99B] bg-white px-4 py-4 text-sm font-medium text-[#241E1A] transition-colors hover:border-[#4A5D46]">
            <ImagePlus className="h-5 w-5 text-[#4A5D46]" />
            <span>{uploading ? 'Processing Photo...' : 'Upload Inspiration Photo'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              disabled={uploading}
              className="sr-only"
            />
          </label>

          <form onSubmit={handleUrlAdd} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#6B6259]" />
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Or paste an https:// image URL..."
                className="w-full rounded-lg border border-[#E3DDD3] bg-white py-2.5 pl-9 pr-3 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={uploading || !imageUrlInput.trim()}
              className="min-h-[42px] rounded-lg border border-[#E3DDD3] bg-white px-4 py-2 text-xs font-semibold text-[#241E1A] transition-colors hover:bg-[#FAF8F4] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Add URL
            </button>
          </form>
        </div>
      </section>

      {/* Mood Board Gallery */}
      {visionBoard.length === 0 ? (
        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-12 text-center">
          <p className="font-editorial text-2xl text-[#241E1A]">Your mood board is empty</p>
          <p className="mt-2 text-sm text-[#6B6259]">
            Upload inspiration photos above and click Extract Theme &amp; Palette.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visionBoard.map((item) => (
            <article
              key={item.id}
              className="overflow-hidden rounded-2xl border border-[#E3DDD3] bg-white"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F2EFE9]">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-editorial text-xl font-medium text-[#241E1A]">
                    {item.title}
                  </h4>
                  <button
                    type="button"
                    onClick={() => void deleteVisionItem(item.id)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B6259] hover:bg-[#F2EFE9] hover:text-[#A63A32]"
                    aria-label={`Remove ${item.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {item.notes && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6B6259]">{item.notes}</p>
                )}
                {item.styleTags.length > 0 && (
                  <p className="mt-3 text-xs text-[#6B6259]">{item.styleTags.join(' · ')}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
