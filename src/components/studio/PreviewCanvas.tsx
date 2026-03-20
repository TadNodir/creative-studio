import { useStudioStore, SCENE_GRADIENTS } from '@/store/useStudioStore';
import { Globe, Phone, Pause } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Scene, SceneTransition } from '@/types/projectSpec';

const TRANSITION_SEC = 0.45;

function getSceneTransitionStyle(type: SceneTransition | undefined, progress: number, mode: 'incoming' | 'outgoing') {
  const p = Math.max(0, Math.min(1, progress));
  if ((type ?? 'fade') === 'none') {
    return mode === 'incoming'
      ? { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }
      : { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' };
  }

  if (mode === 'outgoing') {
    const opacity = 1 - p * 0.9;
    const scale = 1 + p * 0.02;
    return { opacity, transform: `translate3d(0,0,0) scale(${scale})` };
  }

  switch (type ?? 'fade') {
    case 'slide-left': {
      const x = (1 - p) * 8;
      return { opacity: 0.45 + p * 0.55, transform: `translate3d(${x}%,0,0) scale(1)` };
    }
    case 'slide-right': {
      const x = (1 - p) * -8;
      return { opacity: 0.45 + p * 0.55, transform: `translate3d(${x}%,0,0) scale(1)` };
    }
    case 'zoom': {
      const scale = 1.08 - p * 0.08;
      return { opacity: 0.45 + p * 0.55, transform: `translate3d(0,0,0) scale(${scale})` };
    }
    case 'none':
      return { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' };
    case 'fade':
    default:
      return { opacity: 0.45 + p * 0.55, transform: 'translate3d(0,0,0) scale(1)' };
  }
}

function SceneVisual({
  scene,
  fallbackIndex,
  style,
}: {
  scene: Scene | undefined;
  fallbackIndex: number;
  style?: CSSProperties;
}) {
  const gradient = SCENE_GRADIENTS[Math.max(0, fallbackIndex) % SCENE_GRADIENTS.length];
  return (
    <div className="absolute inset-0" style={style}>
      {scene?.imageUrl ? (
        <img src={scene.imageUrl} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full" style={{ background: gradient }} />
      )}
    </div>
  );
}

function buildQrImageUrl(targetUrl: string): string {
  const data = encodeURIComponent(targetUrl.trim() || 'https://example.com');
  return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=0&format=png&data=${data}`;
}

export function PreviewCanvas() {
  const scenes = useStudioStore((s) => s.spec.scenes);
  const formatDurationSec = useStudioStore((s) => s.spec.format.durationSec);
  const selectedSceneId = useStudioStore((s) => s.ui.selectedSceneId);
  const selectedSection = useStudioStore((s) => s.ui.selectedSection);
  const banner = useStudioStore((s) => s.spec.tracks.bottomBanner);
  const endScreen = useStudioStore((s) => s.spec.tracks.endScreen);
  const qr = useStudioStore((s) => s.spec.tracks.qrCode);
  const music = useStudioStore((s) => s.spec.tracks.music);
  const voice = useStudioStore((s) => s.spec.tracks.voice);
  const isPlaying = useStudioStore((s) => s.ui.isPlaying);
  const currentTimeSec = useStudioStore((s) => s.ui.currentTimeSec);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setCurrentTime = useStudioStore((s) => s.setCurrentTime);

  const totalDuration = Math.max(1, formatDurationSec || 30);
  const scenesTimelineDuration = scenes.length > 0 ? scenes[scenes.length - 1]!.endSec : 0;
  const endStartSec = scenesTimelineDuration;
  const sceneAtCurrentTime = (() => {
    if (scenes.length === 0) return undefined;
    const clamped = Math.max(0, Math.min(currentTimeSec, Math.max(0, endStartSec - 0.0001)));
    return scenes.find((s) => clamped >= s.startSec && clamped < s.endSec) ?? scenes[scenes.length - 1];
  })();
  const selectedScene = scenes.find((s) => s.id === selectedSceneId);
  const scene = (isPlaying ? sceneAtCurrentTime : selectedScene) ?? sceneAtCurrentTime ?? selectedScene ?? scenes[0];
  const sceneIdx = Math.max(0, scenes.findIndex((s) => s.id === scene?.id));
  const clampedPlayTime = Math.max(0, Math.min(currentTimeSec, Math.max(0, endStartSec - 0.0001)));
  const activeIdxByTime = Math.max(
    0,
    scenes.findIndex((s) => clampedPlayTime >= s.startSec && clampedPlayTime < s.endSec),
  );
  const activeSceneByTime = scenes[activeIdxByTime];
  const activeSceneDuration = Math.max(
    0.01,
    (activeSceneByTime?.endSec ?? 0) - (activeSceneByTime?.startSec ?? 0),
  );
  const transitionWindowSec = Math.min(TRANSITION_SEC, activeSceneDuration * 0.45);
  const transitionWindowStart = Math.max(0, activeSceneDuration - transitionWindowSec);
  const timeInActiveScene = activeSceneByTime ? clampedPlayTime - activeSceneByTime.startSec : 0;
  const isEndWindow = currentTimeSec >= endStartSec;
  const isTransitionWindow = isPlaying
    && !isEndWindow
    && activeIdxByTime < scenes.length - 1
    && timeInActiveScene >= transitionWindowStart;
  const transitionProgress = isTransitionWindow
    ? Math.max(0, Math.min(1, (timeInActiveScene - transitionWindowStart) / Math.max(0.01, transitionWindowSec)))
    : 0;
  const outgoingScene = isTransitionWindow ? scenes[activeIdxByTime] : scene;
  const incomingScene = isTransitionWindow ? scenes[activeIdxByTime + 1] : undefined;
  const incomingTransition = incomingScene?.transition ?? 'fade';
  const [isHovered, setIsHovered] = useState(false);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const wasPlayingRef = useRef(false);
  const musicEndedRef = useRef(false);
  const voiceEndedRef = useRef(false);

  const showEndOverlay = endScreen.enabled && (selectedSection === 'end' || isEndWindow);
  const showBannerOverlay = selectedSection !== 'end' && !isEndWindow;
  const showQR = qr.enabled;
  const qrImageUrl = buildQrImageUrl(qr.targetUrl);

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

  useEffect(() => {
    const musicEl = musicAudioRef.current;
    const voiceEl = voiceAudioRef.current;
    if (!musicEl && !voiceEl) return;

    const onMusicEnded = () => {
      musicEndedRef.current = true;
    };
    const onVoiceEnded = () => {
      voiceEndedRef.current = true;
    };

    musicEl?.addEventListener('ended', onMusicEnded);
    voiceEl?.addEventListener('ended', onVoiceEnded);

    return () => {
      musicEl?.removeEventListener('ended', onMusicEnded);
      voiceEl?.removeEventListener('ended', onVoiceEnded);
    };
  }, []);

  useEffect(() => {
    // Only seek while paused (scrubbing). While playing, let audio clock run naturally.
    if (isPlaying) return;
    const tracks = [musicAudioRef.current, voiceAudioRef.current].filter(Boolean) as HTMLAudioElement[];
    for (const el of tracks) {
      if (!Number.isFinite(el.duration) || el.duration === 0) continue;
      const drift = Math.abs(el.currentTime - currentTimeSec);
      if (drift > 0.08) {
        el.currentTime = Math.max(0, currentTimeSec);
      }
    }
  }, [currentTimeSec, isPlaying]);

  useEffect(() => {
    const run = async () => {
      if (!wasPlayingRef.current && isPlaying) {
        musicEndedRef.current = false;
        voiceEndedRef.current = false;
      }

      const playables = [
        {
          el: musicAudioRef.current,
          enabled: Boolean(music.enabled && music.assetUrl),
          volume: Math.max(0, Math.min(1, (music.volume || 0) / 100)),
          endedRef: musicEndedRef,
        },
        {
          el: voiceAudioRef.current,
          enabled: Boolean(voice.enabled && voice.ttsAssetUrl),
          volume: 0.85,
          endedRef: voiceEndedRef,
        },
      ];

      for (const track of playables) {
        if (!track.el) continue;
        track.el.volume = track.volume;
        if (!track.enabled) {
          track.el.pause();
          continue;
        }
        // Seek once when transitioning into playing, or when paused scrub position changed.
        if ((!wasPlayingRef.current && isPlaying) || !isPlaying) {
          track.el.currentTime = Math.max(0, currentTimeSec);
        }
        if (isPlaying) {
          if (track.endedRef.current || track.el.ended) {
            continue;
          }
          if (track.el.paused) {
            try {
              await track.el.play();
            } catch {
              // Ignore autoplay/playback rejections; user can retry via play button.
            }
          }
        } else {
          track.el.pause();
        }
      }
      wasPlayingRef.current = isPlaying;
    };

    void run();
  }, [isPlaying, currentTimeSec, music.enabled, music.assetUrl, music.volume, voice.enabled, voice.ttsAssetUrl]);

  return (
    <div className="flex items-center justify-center flex-1 min-w-0 bg-studio-bg p-2 md:p-3 lg:p-4">
      <div
        className="relative w-full max-w-[820px] lg:max-w-[980px] xl:max-w-[1180px] 2xl:max-w-[1320px] max-h-[calc(100vh-300px)] lg:max-h-[calc(100vh-280px)] xl:max-h-[calc(100vh-250px)] aspect-video rounded-lg overflow-hidden shadow-2xl border border-studio-border"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Scene image */}
        <SceneVisual
          scene={outgoingScene}
          fallbackIndex={Math.max(0, scenes.findIndex((s) => s.id === outgoingScene?.id))}
          style={isTransitionWindow ? getSceneTransitionStyle(incomingTransition, transitionProgress, 'outgoing') : undefined}
        />
        {isTransitionWindow ? (
          <SceneVisual
            scene={incomingScene}
            fallbackIndex={Math.max(0, scenes.findIndex((s) => s.id === incomingScene?.id))}
            style={getSceneTransitionStyle(incomingTransition, transitionProgress, 'incoming')}
          />
        ) : null}

        {/* Play/Pause button overlay — visible on hover or while playing */}
        <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${isHovered || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
          <button
            onClick={handlePlayToggle}
            className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-black/50 flex items-center justify-center backdrop-blur-sm cursor-pointer hover:bg-black/70 transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 text-studio-text" fill="currentColor" />
            ) : (
              <svg className="w-6 h-6 text-studio-text ml-1" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
        </div>

        {/* QR code overlay (normal scenes) */}
        {showQR && !showEndOverlay && (
          <div className="absolute top-3 right-3 w-12 h-12 bg-white rounded-md p-1 shadow-lg">
            <img src={qrImageUrl} alt="QR code" className="w-full h-full object-contain" />
          </div>
        )}

        {/* Bottom banner overlay */}
        {showBannerOverlay && banner.enabled && (
          <div
            className="absolute bottom-0 left-0 right-0 h-12 md:h-14 flex items-center px-2.5 md:px-3 gap-2.5"
            style={{ backgroundColor: banner.accentColor + 'E6' }}
          >
            {banner.logoUrl && (
              <img src={banner.logoUrl} className="w-6 h-6 rounded object-contain bg-white/20" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs md:text-sm font-semibold text-white truncate">{banner.companyName}</div>
              <div className="text-[10px] md:text-[11px] text-white/90 flex items-center gap-2 min-w-0">
                {banner.phone ? (
                  <span className="flex items-center gap-1 shrink-0">
                    <Phone className="w-3 h-3" />
                    <span>{banner.phone}</span>
                  </span>
                ) : null}
                {banner.address ? <span className="truncate">{banner.address}</span> : null}
                {banner.websiteUrl ? (
                  <span className="ml-auto flex items-center gap-1 text-white/85 truncate">
                    <Globe className="w-3 h-3 shrink-0" />
                    <span className="truncate">{banner.websiteUrl}</span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* End screen overlay */}
        {showEndOverlay && endScreen.enabled && (() => {
          const bgUrl = endScreen.backgroundImageUrl || scenes[scenes.length - 1]?.imageUrl;
          return (
            <div className="absolute inset-0 overflow-hidden">
              {/* Background: photo or dark fallback */}
              {bgUrl ? (
                <img src={bgUrl} className="absolute inset-0 w-full h-full object-cover" />
              ) : (
                <div className="absolute inset-0 bg-slate-900" />
              )}
              {/* Darkening overlay */}
              <div className="absolute inset-0 bg-black/48" />
              {/* Centered card */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative bg-white rounded-2xl shadow-2xl flex items-center gap-4 px-7 py-6 w-[88%] max-w-[580px]">
                  {/* QR — top-right corner */}
                  {showQR ? (
                    <div className="absolute top-3 right-3 w-11 h-11 bg-white rounded-lg p-1 border border-gray-200">
                      <img src={qrImageUrl} alt="QR code" className="w-full h-full object-contain" />
                    </div>
                  ) : null}
                  {/* Logo */}
                  <div
                    className="w-14 h-14 shrink-0 rounded-xl overflow-hidden flex items-center justify-center bg-black/5"
                    style={{ border: `2px solid ${endScreen.accentColor}` }}
                  >
                    {endScreen.logoUrl ? (
                      <img src={endScreen.logoUrl} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold" style={{ color: endScreen.accentColor }}>LOGO</span>
                    )}
                  </div>
                  {/* Info */}
                  <div className="flex-1 min-w-0" style={{ paddingRight: showQR ? '52px' : undefined }}>
                    <p className="text-base font-bold text-gray-900 leading-snug">{endScreen.companyName}</p>
                    {endScreen.address ? (
                      <p className="text-xs text-gray-500 mt-0.5">{endScreen.address}</p>
                    ) : null}
                    {endScreen.phone ? (
                      <p className="text-xs text-gray-500 mt-0.5">{endScreen.phone}</p>
                    ) : null}
                    {endScreen.websiteUrl ? (
                      <p className="text-xs font-semibold mt-1" style={{ color: endScreen.accentColor }}>{endScreen.websiteUrl}</p>
                    ) : null}
                    <div className="mt-2 h-0.5 rounded w-1/2" style={{ backgroundColor: endScreen.accentColor }} />
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Progress bar */}
        <div className="absolute bottom-0 left-0 h-1 bg-white/40" style={{ width: `${Math.max(0, Math.min(100, (currentTimeSec / totalDuration) * 100))}%` }} />
      </div>

      {music.enabled && music.assetUrl ? (
        <audio ref={musicAudioRef} src={music.assetUrl} preload="auto" />
      ) : null}
      {voice.enabled && voice.ttsAssetUrl ? (
        <audio ref={voiceAudioRef} src={voice.ttsAssetUrl} preload="auto" />
      ) : null}
    </div>
  );
}
