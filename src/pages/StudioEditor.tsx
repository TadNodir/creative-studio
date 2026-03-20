import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IconNav } from '@/components/studio/IconNav';
import { MobileNavDrawer } from '@/components/studio/MobileNavDrawer';
import { SlideshowPanel } from '@/components/studio/SlideshowPanel';
import { BottomBannerPanel } from '@/components/studio/BottomBannerPanel';
import { EndScreenPanel } from '@/components/studio/EndScreenPanel';
import { QRCodePanel } from '@/components/studio/QRCodePanel';
import { MusicPanel } from '@/components/studio/MusicPanel';
import { VoicePanel } from '@/components/studio/VoicePanel';
import { AIInputPanel } from '@/components/studio/AIInputPanel';
import { PreviewCanvas } from '@/components/studio/PreviewCanvas';
import { Timeline } from '@/components/studio/Timeline';
import { TopBar } from '@/components/studio/TopBar';
import { useStudioStore } from '@/store/useStudioStore';
import { useIsMobile } from '@/hooks/use-mobile';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { X } from 'lucide-react';
import { getCurrentProjectId, getProject, getStockMusicUrls, setCurrentProjectId } from '@/lib/api';
import { toast } from 'sonner';

const PANELS: Record<string, React.FC> = {
  slideshow: SlideshowPanel,
  banner: BottomBannerPanel,
  end: EndScreenPanel,
  qr: QRCodePanel,
  music: MusicPanel,
  voice: VoicePanel,
  ai: AIInputPanel,
};

const PANEL_TITLES: Record<string, string> = {
  slideshow: 'Slideshow',
  banner: 'Bottom Banner',
  end: 'End Screen',
  qr: 'QR Code',
  music: 'Music',
  voice: 'Voice & Script',
  ai: 'AI Input Settings',
};

const StudioEditor = () => {
  const selectedSection = useStudioStore((s) => s.ui.selectedSection);
  const setSpec = useStudioStore((s) => s.setSpec);
  const updateMusic = useStudioStore((s) => s.updateMusic);
  const PanelComponent = PANELS[selectedSection] || SlideshowPanel;
  const isMobile = useIsMobile();
  const [panelOpen, setPanelOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const currentProjectId = searchParams.get('projectId') || getCurrentProjectId();
  const lastLoadedProjectIdRef = useRef<string | null>(null);

  // Bootstrap music assetUrl as soon as the editor loads, not only when
  // the Music panel is first opened.
  useEffect(() => {
    const music = useStudioStore.getState().spec.tracks.music;
    if (music.category === 'Uploaded' || music.assetUrl) return;
    getStockMusicUrls()
      .then((urls) => {
        const current = useStudioStore.getState().spec.tracks.music;
        if (!current.assetUrl && current.category !== 'Uploaded' && urls[current.category]) {
          updateMusic({ assetUrl: urls[current.category] });
        }
      })
      .catch(() => undefined);
  }, [updateMusic]);

  useEffect(() => {
    if (!currentProjectId) return;
    setCurrentProjectId(currentProjectId);
    if (!searchParams.get('projectId')) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('projectId', currentProjectId);
        return next;
      }, { replace: true });
    }
    if (lastLoadedProjectIdRef.current === currentProjectId) return;
    lastLoadedProjectIdRef.current = currentProjectId;
    void getProject(currentProjectId)
      .then((project) => setSpec(project.spec))
      .catch((error) => {
        lastLoadedProjectIdRef.current = null;
        toast.error(error instanceof Error ? error.message : 'Failed to load project');
      });
  }, [currentProjectId, searchParams, setSearchParams, setSpec]);

  if (isMobile) {
    return (
      <div className="dark h-[100dvh] flex flex-col bg-studio-bg overflow-hidden">
        <TopBar />

        {/* Preview takes remaining space */}
        <div className="flex-1 min-h-0">
          <PreviewCanvas />
        </div>

        {/* Compact timeline */}
        <Timeline />

        {/* Bottom tab nav */}
        <MobileNavDrawer onOpenPanel={() => setPanelOpen(true)} />

        {/* Panel as bottom sheet */}
        <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
          <SheetContent side="bottom" className="h-[70dvh] rounded-t-2xl bg-studio-bg border-studio-border p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>{PANEL_TITLES[selectedSection] || 'Settings'}</SheetTitle>
            </SheetHeader>
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-studio-text-dim" />
            </div>
            <div className="flex-1 overflow-y-auto h-[calc(70dvh-40px)]">
              <PanelComponent />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    );
  }

  return (
    <div className="dark h-screen flex flex-col bg-studio-bg overflow-hidden">
      <TopBar />

      <div className="flex flex-1 min-h-0">
        {/* Icon nav */}
        <IconNav />

        {/* Left panel */}
        <div className="w-[280px] lg:w-[300px] xl:w-[340px] min-w-[260px] border-r border-studio-border bg-studio-bg overflow-hidden flex flex-col">
          <PanelComponent />
        </div>

        {/* Center: preview */}
        <div className="flex-1 min-w-0 flex">
          <PreviewCanvas />
        </div>
      </div>

      {/* Timeline */}
      <Timeline />
    </div>
  );
};

export default StudioEditor;
