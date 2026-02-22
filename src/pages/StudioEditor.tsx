import { IconNav } from '@/components/studio/IconNav';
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

const PANELS: Record<string, React.FC> = {
  slideshow: SlideshowPanel,
  banner: BottomBannerPanel,
  end: EndScreenPanel,
  qr: QRCodePanel,
  music: MusicPanel,
  voice: VoicePanel,
  ai: AIInputPanel,
};

const StudioEditor = () => {
  const selectedSection = useStudioStore((s) => s.ui.selectedSection);
  const PanelComponent = PANELS[selectedSection] || SlideshowPanel;

  return (
    <div className="dark h-screen flex flex-col bg-studio-bg overflow-hidden">
      <TopBar />

      <div className="flex flex-1 min-h-0">
        {/* Icon nav */}
        <IconNav />

        {/* Left panel */}
        <div className="w-[340px] min-w-[340px] border-r border-studio-border bg-studio-bg overflow-hidden flex flex-col">
          <PanelComponent />
        </div>

        {/* Center: preview */}
        <PreviewCanvas />
      </div>

      {/* Timeline */}
      <Timeline />
    </div>
  );
};

export default StudioEditor;
