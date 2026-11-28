import PageShell from '../components/PageShell';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import { useStore } from '../context/StoreContext';

export default function SectionsPage() {
  const { sectionsError } = useStore();

  return (
    <PageShell centerLogo={true}>
      {sectionsError && (
        <div
          dir="ltr"
          className="mt-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-latin"
        >
          Supabase sections error ({sectionsError})
        </div>
      )}
      <div className="mt-2">
        <BottomSectionCards includeMugs={true} />
      </div>
      <BottomFooterBar />
    </PageShell>
  );
}
