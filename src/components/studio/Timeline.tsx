import { useStudioStore, SCENE_GRADIENTS } from '@/store/useStudioStore';
import { Play, Pause } from 'lucide-react';
import { useEffect, useRef, useCallback } from 'react';
import { SectionId } from '@/types/projectSpec';

const TRACK_SECTION_MAP: { label: string; trackKey: 'bottomBanner' | 'qrCode' | 'music' | 'voice'; color: string; sectionId: SectionId }[] = [
  { label: 'BOTTOM BANNER', trackKey: 'bottomBanner', color: 'bg-track-banner', sectionId: 'banner' },
  { label: 'QR CODE', trackKey: 'qrCode', color: 'bg-track-qr', sectionId: 'qr' },
  { label: 'MUSIC', trackKey: 'music', color: 'bg-track-music', sectionId: 'music' },
  { label: 'VOICE & SCRIPT', trackKey: 'voice', color: 'bg-track-voice', sectionId: 'voice' },
];

export function Timeline() {
  const scenes = useStudioStore((s) => s.spec.scenes);
  const formatDurationSec = useStudioStore((s) => s.spec.format.durationSec);
  const endScreen = useStudioStore((s) => s.spec.tracks.endScreen);
  const selectedSceneId = useStudioStore((s) => s.ui.selectedSceneId);
  const selectedSection = useStudioStore((s) => s.ui.selectedSection);
  const currentTimeSec = useStudioStore((s) => s.ui.currentTimeSec);
  const isPlaying = useStudioStore((s) => s.ui.isPlaying);
  const setSelectedScene = useStudioStore((s) => s.setSelectedScene);
  const setSection = useStudioStore((s) => s.setSection);
  const setCurrentTime = useStudioStore((s) => s.setCurrentTime);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const tracks = useStudioStore((s) => s.spec.tracks);

  const totalDuration = Math.max(1, formatDurationSec || 30);
  const timelineRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const scenesTimelineDuration = scenes.length > 0 ? scenes[scenes.length - 1]!.endSec : 0;
  const endStartSec = scenesTimelineDuration;

  const sceneByTime = useCallback((time: number) => {
    if (scenes.length === 0) return undefined;
    const clamped = Math.max(0, Math.min(time, Math.max(0, endStartSec - 0.0001)));
    return scenes.find((s) => clamped >= s.startSec && clamped < s.endSec) ?? scenes[scenes.length - 1];
  }, [endStartSec, scenes]);

  // Playback logic
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      const store = useStudioStore.getState();
      const next = store.ui.currentTimeSec + 0.1;
      const total = Math.max(1, store.spec.format.durationSec || 30);
      if (next >= total) {
        store.setCurrentTime(0);
        store.setIsPlaying(false);
      } else {
        store.setCurrentTime(next);
        // Update selected scene based on time
        const endStart = store.spec.scenes.length > 0
          ? store.spec.scenes[store.spec.scenes.length - 1]!.endSec
          : 0;
        const clamped = Math.max(0, Math.min(next, Math.max(0, endStart - 0.0001)));
        const scene = store.spec.scenes.find((s) => clamped >= s.startSec && clamped < s.endSec)
          ?? store.spec.scenes[store.spec.scenes.length - 1];
        if (scene && scene.id !== store.ui.selectedSceneId) {
          store.setSelectedScene(scene.id);
        }
      }
    }, 100);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentTimeSec >= totalDuration) {
        setCurrentTime(0);
      }
      setIsPlaying(true);
    }
  };

  // Draggable playhead
  const getTimeFromX = useCallback((clientX: number) => {
    if (!timelineRef.current) return 0;
    const rect = timelineRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * totalDuration;
  }, [totalDuration]);

  const handleTimelineMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    const t = getTimeFromX(e.clientX);
    setCurrentTime(t);
    setIsPlaying(false);
    const scene = sceneByTime(t) || scenes[scenes.length - 1];
    if (scene) {
      setSelectedScene(scene.id);
      setSection('slideshow');
    }
  };

  const handlePlayheadMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleTimelineMouseDown(e);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const t = getTimeFromX(e.clientX);
      setCurrentTime(t);
      const store = useStudioStore.getState();
      const total = Math.max(1, store.spec.format.durationSec || 30);
      const endStart = store.spec.scenes.length > 0
        ? store.spec.scenes[store.spec.scenes.length - 1]!.endSec
        : 0;
      const clamped = Math.max(0, Math.min(t, Math.max(0, endStart - 0.0001)));
      const scene = store.spec.scenes.find((s) => clamped >= s.startSec && clamped < s.endSec)
        || store.spec.scenes[store.spec.scenes.length - 1];
      if (scene) {
        setSelectedScene(scene.id);
        setSection('slideshow');
      }
    };
    const handleMouseUp = () => {
      isDragging.current = false;
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [getTimeFromX, setCurrentTime, setSelectedScene]);

  const playheadPercent = totalDuration > 0 ? (currentTimeSec / totalDuration) * 100 : 0;
  const isEndWindow = tracks.endScreen.enabled && currentTimeSec >= endStartSec;
  const endThumbWidthPercent = tracks.endScreen.enabled ? ((totalDuration - scenesTimelineDuration) / totalDuration) * 100 : 0;
  const activeSceneAtTime = sceneByTime(currentTimeSec);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="border-t border-studio-border bg-studio-bg px-2 md:px-4 py-2 md:py-3">
      <div className="flex items-start gap-2 md:gap-3">
        {/* Play + time */}
        <div className="flex flex-col items-center gap-0.5 md:gap-1 pt-1 min-w-[40px] md:min-w-[50px]">
          <button
            onClick={handlePlayToggle}
            className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-studio-surface hover:bg-studio-surface-hover flex items-center justify-center transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 md:w-5 md:h-5 text-studio-text" fill="currentColor" />
            ) : (
              <Play className="w-4 h-4 md:w-5 md:h-5 text-studio-text ml-0.5" fill="currentColor" />
            )}
          </button>
          <span className="text-[10px] md:text-xs text-studio-text-muted font-mono">{formatTime(currentTimeSec)}</span>
        </div>

        {/* Timeline content */}
        <div className="flex-1 min-w-0 overflow-hidden">
          <div
            ref={timelineRef}
            className="relative pt-4 md:pt-5 cursor-pointer select-none"
            onMouseDown={handleTimelineMouseDown}
          >
            {/* Global playhead across slides + track rows */}
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-slate-100 z-20"
              style={{ left: `${playheadPercent}%` }}
            >
              <div
                className="absolute -left-3 -right-3 -top-3 -bottom-2 cursor-ew-resize"
                onMouseDown={handlePlayheadMouseDown}
              />
              {/* Top triangle */}
              <div
                className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-[88%] w-0 h-0 border-l-[8px] border-r-[8px] border-b-[12px] border-l-transparent border-r-transparent border-b-slate-100 cursor-ew-resize"
                onMouseDown={handlePlayheadMouseDown}
              />
              <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-2.5 h-1 rounded-sm bg-slate-100 border border-slate-500/70" />
            </div>

            {/* Scene thumbnails */}
            <div
              className="flex relative mb-3 md:mb-4"
            >
            {scenes.map((scene, i) => {
              const active = !isEndWindow && ((isPlaying ? activeSceneAtTime?.id : selectedSceneId) === scene.id);
              return (
                <div
                  key={scene.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedScene(scene.id);
                    setSection('slideshow');
                  }}
                  className={`h-9 md:h-10 lg:h-[52px] box-border rounded cursor-pointer overflow-hidden border-2 transition-colors ${
                    active ? 'border-studio-border-active' : 'border-transparent hover:border-studio-border'
                  }`}
                  style={{ width: `${Math.max(0, ((scene.endSec - scene.startSec) / totalDuration) * 100)}%` }}
                >
                  {scene.imageUrl ? (
                    <img src={scene.imageUrl} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full" style={{ background: SCENE_GRADIENTS[i % SCENE_GRADIENTS.length] }} />
                  )}
                </div>
              );
            })}

            {/* End screen thumbnail (last slide) */}
            {tracks.endScreen.enabled && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setSection('end');
                  setIsPlaying(false);
                  setCurrentTime(endStartSec);
                }}
                className={`h-9 md:h-10 lg:h-[52px] box-border rounded cursor-pointer overflow-hidden border-2 transition-colors ${
                  isEndWindow || selectedSection === 'end'
                    ? 'border-studio-border-active'
                    : 'border-transparent hover:border-studio-border'
                }`}
                style={{ width: `${endThumbWidthPercent}%` }}
              >
                {endScreen.logoUrl ? (
                  <img src={endScreen.logoUrl} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-studio-surface flex items-center justify-center">
                    <span className="text-[9px] md:text-[10px] font-semibold text-studio-text-muted uppercase tracking-wide">End</span>
                  </div>
                )}
              </div>
            )}
            </div>

            {/* Track bars */}
            <div className="space-y-0.5">
              {TRACK_SECTION_MAP.map((track) => {
                const enabled = tracks[track.trackKey].enabled;
                const activeDurationSec =
                  track.trackKey === 'bottomBanner' && tracks.endScreen.enabled
                    ? endStartSec
                    : totalDuration;
                const trackWidthPct = totalDuration > 0 ? (activeDurationSec / totalDuration) * 100 : 100;
                return (
                  <div
                    key={track.label}
                    onClick={() => setSection(track.sectionId)}
                    className="flex items-center gap-0 cursor-pointer"
                  >
                    <div
                      className={`h-3.5 md:h-4 lg:h-5 box-border rounded-sm flex items-center px-1 md:px-1.5 lg:px-2 transition-colors hover:opacity-80 ${
                        enabled ? track.color : 'bg-studio-surface'
                      }`}
                      style={{ width: `${trackWidthPct}%` }}
                    >
                      <span className="text-[9px] md:text-[10px] font-bold text-white truncate">{track.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
