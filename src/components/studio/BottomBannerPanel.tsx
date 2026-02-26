import { useStudioStore } from '@/store/useStudioStore';
import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { getCurrentProjectId, uploadProjectAsset } from '@/lib/api';
import { toast } from 'sonner';

export function BottomBannerPanel() {
  const banner = useStudioStore((s) => s.spec.tracks.bottomBanner);
  const update = useStudioStore((s) => s.updateBanner);
  const fileRef = useRef<HTMLInputElement>(null);
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId') || getCurrentProjectId();
  const [uploading, setUploading] = useState(false);

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!projectId) {
        toast.error('Generate a project first before uploading a logo.');
      } else {
        setUploading(true);
        try {
          const uploaded = await uploadProjectAsset(projectId, file, 'logo');
          update({ logoUrl: uploaded.url });
          toast.success('Logo uploaded');
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Logo upload failed');
        } finally {
          setUploading(false);
        }
      }
    }
    e.target.value = '';
  };

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-base font-semibold text-studio-text px-4 pt-4 pb-2">Bottom banner</h2>
      <div className="border-b border-studio-border mx-4 mb-4" />
      <div className="flex-1 overflow-y-auto studio-scrollbar px-4 space-y-4 pb-4">
        {/* Logo */}
        <div>
          <label className="text-sm font-medium text-studio-text block mb-2">Logo</label>
          <div className="flex items-center gap-3">
            {banner.logoUrl ? (
              <img src={banner.logoUrl} className="w-10 h-10 rounded bg-studio-surface object-contain" />
            ) : (
              <div className="w-10 h-10 rounded bg-studio-surface flex items-center justify-center">
                <Upload className="w-4 h-4 text-studio-text-muted" />
              </div>
            )}
            <div className="flex-1">
              <p className="text-xs text-studio-text-muted">You can upload your own logo.</p>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogo} />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="px-3 py-1.5 text-xs rounded bg-studio-surface hover:bg-studio-surface-hover text-studio-text border border-studio-border transition-colors"
            >
              {uploading ? 'Uploading...' : 'Upload logo'}
            </button>
          </div>
        </div>

        <FieldInput label="Company name" value={banner.companyName} onChange={(v) => update({ companyName: v })} />
        <FieldInput label="Address" value={banner.address} onChange={(v) => update({ address: v })} required />
        <FieldInput label="Phone Number" value={banner.phone} onChange={(v) => update({ phone: v })} required />
        <FieldInput label="Website URL" value={banner.websiteUrl} onChange={(v) => update({ websiteUrl: v })} />

        <div>
          <label className="text-sm font-medium text-studio-text block mb-2">Accent color</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={banner.accentColor}
              onChange={(e) => update({ accentColor: e.target.value })}
              className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
            />
            <input
              type="text"
              value={banner.accentColor}
              onChange={(e) => update({ accentColor: e.target.value })}
              className="flex-1 h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldInput({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  const missing = required && !value.trim();
  return (
    <div>
      <label className="text-sm font-medium text-studio-text block mb-2">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text placeholder:text-studio-text-dim"
      />
      {missing && (
        <p className="flex items-center gap-1 mt-1 text-xs text-studio-danger">
          <span className="w-2 h-2 rounded-full bg-studio-danger inline-block" />
          Information missing.
        </p>
      )}
    </div>
  );
}
