import { Tabs, TabsContent } from '@/components/ui/tabs';
import { PageTabsBar, useUrlTab, type TabSection } from '@/components/ds/PageTabs';

const HELP_SECTIONS: TabSection[] = [
  { label: 'Guide', icon: 'help', items: [{ value: 'overview', label: 'Overview' }] },
];

export default function HelpPage() {
  const [tab, setTab] = useUrlTab('overview');

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-col">
      <PageTabsBar
        title="Help"
        description="How the Enterprise Simulator relates to Nexus Data Plane and connectors."
        sections={HELP_SECTIONS}
        value={tab}
        onChange={setTab}
      />
      <TabsContent value="overview" className="mt-0">
        <div className="page prose prose-sm dark:prose-invert max-w-3xl space-y-4 text-muted-foreground">
          <p>
            Use <strong className="text-foreground">Home</strong> and <strong className="text-foreground">Systems → All systems</strong> to see what is loaded.
            Open a system in <strong className="text-foreground">Systems → Workspace</strong> to load, seed, or reset data.
          </p>
          <p>
            <strong className="text-foreground">Data Plane</strong> covers billing feeds, cross-system tables, and vendor APIs — the same areas Nexus Ontology exposes when sources run in simulator mode.
          </p>
          <p>
            Telco RevUp and other products call simulator HTTP APIs; they do not read simulator storage directly.
          </p>
        </div>
      </TabsContent>
    </Tabs>
  );
}