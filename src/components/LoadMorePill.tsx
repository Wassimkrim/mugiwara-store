import { useStore } from '../context/StoreContext';

interface LoadMorePillProps {
  onClick: () => void;
  visible: boolean;
}

export default function LoadMorePill({ onClick, visible }: LoadMorePillProps) {
  const { settings } = useStore();
  if (!visible) return null;

  return (
    <div className="mt-4 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        className="mgw-liquid-glass mgw-pill-float mgw-shine-sweep min-w-[145px] min-h-[40px] rounded-full px-8 py-2 font-arabic text-sm text-white bg-[#7CA7BD]/70 hover:bg-[#7CA7BD]/90 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00AEEF]"
      >
        {settings.interface_texts?.load_more_btn || 'عرض المزيد'}
      </button>
    </div>
  );
}
