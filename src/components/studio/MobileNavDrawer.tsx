import { useStudioStore } from '@/store/useStudioStore';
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
  { id: 'slideshow', label: 'Slides', icon: Images },
  { id: 'banner', label: 'Banner', icon: MonitorSmartphone },
  { id: 'end', label: 'End', icon: LayoutList },
  { id: 'qr', label: 'QR', icon: QrCode },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'ai', label: 'AI', icon: SlidersHorizontal },
];

interface MobileNavDrawerProps {
  onOpenPanel: () => void;
}

export function MobileNavDrawer({ onOpenPanel }: MobileNavDrawerProps) {
  const selectedSection = useStudioStore((s) => s.ui.selectedSection);
  const setSection = useStudioStore((s) => s.setSection);

  return (
    <nav className="flex md:hidden overflow-x-auto border-t border-studio-border bg-studio-bg px-1 py-1 gap-0.5 shrink-0">
      {NAV_ITEMS.map((item) => {
        const active = selectedSection === item.id;
        return (
          <button
            key={item.id}
            onClick={() => {
              setSection(item.id);
              onOpenPanel();
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-2 px-2.5 text-[10px] leading-tight rounded-md transition-colors min-w-[48px] ${
              active
                ? 'bg-studio-surface-active text-studio-accent'
                : 'text-studio-text-muted active:bg-studio-surface-hover'
            }`}
          >
            <item.icon className="w-4 h-4" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
