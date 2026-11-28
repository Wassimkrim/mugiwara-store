import PageShell from '../components/PageShell';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';

export default function SectionsPage() {
  return (
    <PageShell centerLogo={true}>
      <div className="mt-2">
        <BottomSectionCards includeMugs={true} />
      </div>
      <BottomFooterBar />
    </PageShell>
  );
}
