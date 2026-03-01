import { useStudioStore, SCENE_GRADIENTS } from '@/store/useStudioStore';
import { ChevronUp, ChevronDown, Pencil } from 'lucide-react';
import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getCurrentProjectId, uploadProjectAsset } from '@/lib/api';
import { toast } from 'sonner';
import type { SceneTransition } from '@/types/projectSpec';

const TRANSITION_OPTIONS: Array<{ value: SceneTransition; label: string }> = [
  { value: 'fade', label: 'Fade' },
  { value: 'slide-left', label: 'Slide Left' },
  { value: 'slide-right', label: 'Slide Right' },
  { value: 'zoom', label: 'Zoom In' },
  { value: 'none', label: 'Cut (None)' },
];

export function SlideshowPanel() {
  const spec = useStudioStore((s) => s.spec);
  const scenes = useStudioStore((s) => s.spec.scenes);
  const selectedSceneId = useStudioStore((s) => s.ui.selectedSceneId);
  const currentTimeSec = useStudioStore((s) => s.ui.currentTimeSec);
  const { setSelectedScene, setCurrentTime, setSpec, updateScene, reorderScene } = useStudioStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const changingId = useRef<string>('');
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId') || getCurrentProjectId();
  const [uploadingSceneId, setUploadingSceneId] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const sceneId = changingId.current;
    if (file && sceneId) {
      if (!projectId) {
        toast.error('Generate a project first before uploading images.');
      } else {
        setUploadingSceneId(sceneId);
        try {
          const uploaded = await uploadProjectAsset(projectId, file, 'image');
          updateScene(sceneId, { imageUrl: uploaded.url, label: file.name.replace(/\.[^.]+$/, '') || 'Uploaded image' });
          toast.success('Scene image uploaded');
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Image upload failed');
        } finally {
          setUploadingSceneId(null);
        }
      }
    }
    e.target.value = '';
  };

  const handleDurationChange = (id: string, newDur: number) => {
    const clampedDuration = Math.max(2, Math.min(59, newDur));
    const scenesCopy = [...scenes];
    const idx = scenesCopy.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const oldDur = scenesCopy[idx].endSec - scenesCopy[idx].startSec;
    const diff = clampedDuration - oldDur;
    // adjust this scene and all subsequent
    scenesCopy[idx] = { ...scenesCopy[idx], endSec: scenesCopy[idx].startSec + clampedDuration };
    for (let i = idx + 1; i < scenesCopy.length; i++) {
      scenesCopy[i] = { ...scenesCopy[i], startSec: scenesCopy[i].startSec + diff, endSec: scenesCopy[i].endSec + diff };
    }
    const previousScenesEnd = scenes.length > 0 ? scenes[scenes.length - 1]!.endSec : 0;
    const currentEndTailSec = Math.max(0, spec.format.durationSec - previousScenesEnd);
    const newScenesEnd = scenesCopy.length > 0 ? scenesCopy[scenesCopy.length - 1]!.endSec : 0;

    setSpec({
      ...spec,
      format: {
        ...spec.format,
        durationSec: newScenesEnd + currentEndTailSec,
      },
      scenes: scenesCopy,
    });
    if (currentTimeSec > newScenesEnd + currentEndTailSec) {
      setCurrentTime(newScenesEnd + currentEndTailSec);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-base font-semibold text-studio-text px-4 pt-4 pb-2">Slideshow</h2>
      <div className="border-b border-studio-border mx-4 mb-3" />
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
      <div className="flex-1 overflow-y-auto studio-scrollbar px-4 space-y-2 pb-4">
        {scenes.map((scene, i) => {
          const active = scene.id === selectedSceneId;
          const dur = scene.endSec - scene.startSec;
          return (
            <div
              key={scene.id}
              onClick={() => setSelectedScene(scene.id)}
              className={`flex items-start gap-2 lg:gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                active ? 'bg-studio-surface-active border border-studio-border-active' : 'bg-studio-surface hover:bg-studio-surface-hover border border-transparent'
              }`}
            >
              {/* Thumbnail */}
              <div className="relative w-[84px] h-[48px] lg:w-[100px] lg:h-[56px] rounded overflow-hidden flex-shrink-0">
                {scene.imageUrl ? (
                  <img src={scene.imageUrl} alt={scene.label} className="w-full h-full object-cover" />
                ) : (
                  <div
                    className="w-full h-full"
                    style={{ background: SCENE_GRADIENTS[i % SCENE_GRADIENTS.length] }}
                  />
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    changingId.current = scene.id;
                    fileRef.current?.click();
                  }}
                  className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 hover:opacity-100 transition-opacity"
                >
                  <Pencil className="w-3.5 h-3.5 mr-1 text-studio-text" />
                  <span className="text-xs text-studio-text font-medium">
                    {uploadingSceneId === scene.id ? 'Uploading...' : 'Change'}
                  </span>
                </button>
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0 pr-1">
                <p className="text-sm font-medium text-studio-text">Image #{i + 1}</p>
                <p className="text-xs text-studio-text-muted">
                  from {scene.startSec} to {scene.endSec} seconds
                </p>
                {active && (
                  <p className="text-xs text-studio-accent mt-0.5">Currently visible</p>
                )}
                <div className="grid grid-cols-[60px_minmax(0,1fr)_12px] items-center gap-1 mt-1">
                  <label className="text-[10px] text-studio-text-dim">Duration:</label>
                  <input
                    type="number"
                    min={2}
                    max={59}
                    value={dur}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => handleDurationChange(scene.id, parseInt(e.target.value, 10) || 2)}
                    className="w-full max-w-[88px] h-5 text-xs bg-studio-surface border border-studio-border rounded px-1 text-studio-text"
                  />
                  <span className="text-[10px] text-studio-text-dim">s</span>
                </div>
                <div className="grid grid-cols-[60px_minmax(0,1fr)] items-center gap-1 mt-1.5">
                  <label className="text-[10px] text-studio-text-dim">Transition:</label>
                  <select
                    value={scene.transition ?? 'fade'}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateScene(scene.id, { transition: e.target.value as SceneTransition })}
                    className="w-full min-w-0 max-w-[140px] h-6 text-xs bg-studio-surface border border-studio-border rounded px-1 text-studio-text"
                  >
                    {TRANSITION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Reorder */}
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  onClick={(e) => { e.stopPropagation(); reorderScene(scene.id, 'up'); }}
                  disabled={i === 0}
                  className="p-0.5 rounded hover:bg-studio-surface-hover disabled:opacity-30 text-studio-text-muted"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); reorderScene(scene.id, 'down'); }}
                  disabled={i === scenes.length - 1}
                  className="p-0.5 rounded hover:bg-studio-surface-hover disabled:opacity-30 text-studio-text-muted"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
