import { useStudioStore, SCENE_GRADIENTS } from '@/store/useStudioStore';
import { SectionId } from '@/types/projectSpec';
import {
  Images,
  MonitorSmartphone,
  LayoutList,
  QrCode,
  Music,
  Mic,
  SlidersHorizontal,
} from 'lucide-react';

const NAV_ITEMS: { id: SectionId; label: string; icon: React.ElementType }[] = [
  { id: 'slideshow', label: 'Slideshow', icon: Images },
  { id: 'banner', label: 'Bottom\nbanner', icon: MonitorSmartphone },
  { id: 'end', label: 'End\nscreen', icon: LayoutList },
  { id: 'qr', label: 'QR code', icon: QrCode },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'voice', label: 'Voice &\nScript', icon: Mic },
  { id: 'ai', label: 'AI Input\nSettings', icon: SlidersHorizontal },
];

export function IconNav() {
  const { selectedSection } = useStudioStore((s) => s.ui);
  const setSection = useStudioStore((s) => s.setSection);

  return (
    <nav className="flex flex-col w-[88px] min-w-[88px] border-r border-studio-border bg-studio-bg">
      {NAV_ITEMS.map((item) => {
        const active = selectedSection === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setSection(item.id)}
            className={`flex flex-col items-center justify-center gap-1 py-3 px-1 text-[11px] leading-tight transition-colors border-l-2 ${
              active
                ? 'border-studio-accent bg-studio-surface text-studio-text'
                : 'border-transparent text-studio-text-muted hover:text-studio-text hover:bg-studio-surface-hover'
            }`}
          >
            <item.icon className="w-5 h-5" />
            <span className="whitespace-pre-wrap text-center">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
