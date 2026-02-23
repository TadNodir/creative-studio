import { X, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStudioStore } from '@/store/useStudioStore';
import { saveProjectSpec, exportVideo } from '@/lib/api';
import { toast } from 'sonner';
import { useState } from 'react';

export function TopBar() {
  const navigate = useNavigate();
  const spec = useStudioStore((s) => s.spec);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveProjectSpec('demo', spec);
      toast.success('Project saved successfully!');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    const url = await exportVideo('demo');
    toast.success(
      <div className="flex items-center gap-2">
        <span>Export ready!</span>
        <button
          onClick={() => { navigator.clipboard.writeText(url); toast.info('URL copied!'); }}
          className="text-xs underline"
        >
          Copy URL
        </button>
      </div>
    );
  };

  return (
    <div className="h-12 flex items-center justify-between px-2 md:px-4 border-b border-studio-border bg-studio-bg">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded bg-studio-accent flex items-center justify-center">
          <span className="text-xs font-bold text-white">V</span>
        </div>
        <span className="text-sm font-semibold text-studio-text hidden sm:inline">Studio</span>
      </div>

      <div className="flex items-center gap-1.5 md:gap-2">
        <button
          onClick={handleExport}
          className="px-2 md:px-3 py-1.5 text-xs rounded bg-studio-surface hover:bg-studio-surface-hover text-studio-text border border-studio-border transition-colors flex items-center gap-1"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Export</span>
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-2.5 md:px-4 py-1.5 text-xs rounded bg-studio-cta hover:bg-studio-cta-hover text-white font-medium transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving...' : <><span className="hidden sm:inline">Save and continue</span><span className="sm:hidden">Save</span></>}
        </button>
        <button
          onClick={() => navigate('/studio')}
          className="p-1.5 rounded hover:bg-studio-surface-hover text-studio-text-muted transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
