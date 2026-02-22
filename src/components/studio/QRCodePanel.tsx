import { useStudioStore } from '@/store/useStudioStore';

export function QRCodePanel() {
  const qr = useStudioStore((s) => s.spec.tracks.qrCode);
  const update = useStudioStore((s) => s.updateQR);

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-base font-semibold text-studio-text px-4 pt-4 pb-2">QR code</h2>
      <div className="border-b border-studio-border mx-4 mb-4" />
      <div className="px-4 space-y-4">
        <label className="flex items-center gap-3 cursor-pointer">
          <button
            onClick={() => update({ enabled: !qr.enabled })}
            className={`relative w-10 h-5 rounded-full transition-colors ${qr.enabled ? 'bg-studio-accent' : 'bg-studio-surface'}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-studio-text transition-transform ${qr.enabled ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
          <span className="text-sm text-studio-text">Show QR code</span>
        </label>

        {qr.enabled && (
          <div>
            <label className="text-sm font-medium text-studio-text block mb-2">Target URL</label>
            <input
              type="text"
              value={qr.targetUrl}
              onChange={(e) => update({ targetUrl: e.target.value })}
              className="w-full h-9 px-3 text-sm rounded bg-studio-surface border border-studio-border text-studio-text"
            />
          </div>
        )}
      </div>
    </div>
  );
}
