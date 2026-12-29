import { Tabs, TabsContent } from '@/components/ui/tabs';
import { PageTabsBar, useUrlTab, type TabSection } from '@/components/ds/PageTabs';
import BillingPage from '@/pages/BillingPage';
import TablesPage from '@/pages/TablesPage';
import ApisPage from '@/pages/ApisPage';

const DATA_SECTIONS: TabSection[] = [
  { label: 'Billing', icon: 'receipt', items: [{ value: 'billing', label: 'Billing feeds' }] },
  { label: 'Tables', icon: 'table', items: [{ value: 'tables', label: 'All tables' }] },
  { label: 'Vendor APIs', icon: 'plug', items: [{ value: 'apis', label: 'API workbench' }] },
];

const DATA_TABS = new Set(['billing', 'tables', 'apis']);

export default function DataPage() {
  const [rawTab, setTab] = useUrlTab('billing');
  const tab = DATA_TABS.has(rawTab) ? rawTab : 'billing';

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-col">
      <PageTabsBar
        title="Data Plane"
        description="Billing replicas, cross-system tables, and vendor-style APIs for connector testing."
        sections={DATA_SECTIONS}
        value={tab}
        onChange={setTab}
      />
      <TabsContent value="billing" className="mt-0 min-h-0 flex-1">
        <BillingPage embedded />
      </TabsContent>
      <TabsContent value="tables" className="mt-0 min-h-0 flex-1">
        <TablesPage embedded />
      </TabsContent>
      <TabsContent value="apis" className="mt-0 min-h-0 flex-1">
        <ApisPage embedded />
      </TabsContent>
    </Tabs>
  );
}