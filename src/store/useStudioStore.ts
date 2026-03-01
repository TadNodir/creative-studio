import { create } from 'zustand';
import { ProjectSpec, SectionId, EditorUIState } from '@/types/projectSpec';

const SCENE_COLORS = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
];

export function createMockSpec(source?: string): ProjectSpec {
  const name = source || 'Demo Business';
  return {
    format: { width: 1920, height: 1080, fps: 30, durationSec: 30 },
    scenes: Array.from({ length: 6 }, (_, i) => ({
      id: `scene-${i + 1}`,
      startSec: i * 4,
      endSec: (i + 1) * 4,
      imageUrl: '',
      label: `Scene ${i + 1}`,
      transition: 'fade',
    })),
    tracks: {
      bottomBanner: {
        enabled: true,
        companyName: name,
        address: '',
        phone: '',
        websiteUrl: 'example.com',
        logoUrl: '',
        accentColor: '#6C3AED',
      },
      endScreen: {
        enabled: true,
        companyName: name,
        address: '',
        phone: '',
        websiteUrl: 'example.com',
        logoUrl: '',
        accentColor: '#0066CC',
      },
      qrCode: { enabled: true, targetUrl: 'https://example.com' },
      music: { enabled: true, category: 'Corporate', trackName: 'Uplifting Dreams', volume: 75 },
      voice: {
        enabled: true,
        voiceId: 'female-warm',
        scriptText: `Discover ${name}! We offer amazing products and services tailored just for you. Visit us today and experience the difference.`,
      },
    },
  };
}

interface StudioStore {
  spec: ProjectSpec;
  ui: EditorUIState;
  setSpec: (spec: ProjectSpec) => void;
  setSection: (s: SectionId) => void;
  setSelectedScene: (id: string) => void;
  setCurrentTime: (t: number) => void;
  setIsPlaying: (p: boolean) => void;
  updateScene: (id: string, patch: Partial<ProjectSpec['scenes'][0]>) => void;
  reorderScene: (id: string, dir: 'up' | 'down') => void;
  updateBanner: (patch: Partial<ProjectSpec['tracks']['bottomBanner']>) => void;
  updateEndScreen: (patch: Partial<ProjectSpec['tracks']['endScreen']>) => void;
  updateQR: (patch: Partial<ProjectSpec['tracks']['qrCode']>) => void;
  updateMusic: (patch: Partial<ProjectSpec['tracks']['music']>) => void;
  updateVoice: (patch: Partial<ProjectSpec['tracks']['voice']>) => void;
}

const initialSpec = createMockSpec();

export const useStudioStore = create<StudioStore>((set) => ({
  spec: initialSpec,
  ui: { selectedSection: 'slideshow', selectedSceneId: initialSpec.scenes[0].id, currentTimeSec: 0, isPlaying: false },
  setSpec: (spec) => set({ spec }),
  setSection: (s) => set((st) => ({ ui: { ...st.ui, selectedSection: s } })),
  setSelectedScene: (id) => set((st) => ({ ui: { ...st.ui, selectedSceneId: id } })),
  setCurrentTime: (t) => set((st) => ({ ui: { ...st.ui, currentTimeSec: t } })),
  setIsPlaying: (p) => set((st) => ({ ui: { ...st.ui, isPlaying: p } })),
  updateScene: (id, patch) =>
    set((st) => ({
      spec: {
        ...st.spec,
        scenes: st.spec.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      },
    })),
  reorderScene: (id, dir) =>
    set((st) => {
      const scenes = [...st.spec.scenes];
      const idx = scenes.findIndex((s) => s.id === id);
      const swap = dir === 'up' ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= scenes.length) return st;
      [scenes[idx], scenes[swap]] = [scenes[swap], scenes[idx]];
      // Recalculate times
      let t = 0;
      for (const sc of scenes) {
        const dur = sc.endSec - sc.startSec;
        sc.startSec = t;
        sc.endSec = t + dur;
        t += dur;
      }
      return { spec: { ...st.spec, scenes } };
    }),
  updateBanner: (patch) =>
    set((st) => ({
      spec: { ...st.spec, tracks: { ...st.spec.tracks, bottomBanner: { ...st.spec.tracks.bottomBanner, ...patch } } },
    })),
  updateEndScreen: (patch) =>
    set((st) => ({
      spec: { ...st.spec, tracks: { ...st.spec.tracks, endScreen: { ...st.spec.tracks.endScreen, ...patch } } },
    })),
  updateQR: (patch) =>
    set((st) => ({
      spec: { ...st.spec, tracks: { ...st.spec.tracks, qrCode: { ...st.spec.tracks.qrCode, ...patch } } },
    })),
  updateMusic: (patch) =>
    set((st) => ({
      spec: { ...st.spec, tracks: { ...st.spec.tracks, music: { ...st.spec.tracks.music, ...patch } } },
    })),
  updateVoice: (patch) =>
    set((st) => ({
      spec: { ...st.spec, tracks: { ...st.spec.tracks, voice: { ...st.spec.tracks.voice, ...patch } } },
    })),
}));

export const SCENE_GRADIENTS = SCENE_COLORS;
