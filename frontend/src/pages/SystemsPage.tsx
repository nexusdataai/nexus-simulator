import * as React from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { cn } from '@/core/utils';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/ds/kit';
import { Icon, type IconName } from '@/components/ds/Icon';
import { confirmDialog } from '@/components/ds/confirm';
import { TableList, type TableListRow } from '@/components/sim/TableList';
import { RowsSheet } from '@/components/sim/RowsSheet';
import { SystemFacts, SystemHeader } from '@/components/sim/SystemHeader';
import { BackbonePanel } from '@/components/sim/BackbonePanel';
import { ExternalSourcesPanel } from '@/components/sim/ExternalSourcesPanel';
import { SimulatorsCatalogue } from '@/components/sim/SimulatorsCatalogue';
import { WXCCSimulatorPanel } from '@/components/wxcc-simulator';
import { DOMAINS, simById, type DomainId, type SimAction, type SimulatorDef } from '@/config/simulators';
import { useLoad } from '@/hooks/useLoad';
import { errorText } from '@/core/format';
import { systemApi } from '@/services/api';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { PageTabsBar, useUrlTab, type TabSection } from '@/components/ds/PageTabs';

const LEGACY_TABS = new Set(['workspace', 'catalog']);

/** One section per domain → single tab row (no nested “Ecosystem” strip). */
const SYSTEMS_SECTIONS: TabSection[] = DOMAINS.map(d => ({
  label: d.title,
  items: [{ value: d.id, label: d.title }],
}));

const ACTIONS: Record<SimAction, { label: string; icon: IconName; title: (n: string) => string; description: string; confirm: string; done: string; destructive?: boolean }> = {
  load: {
    label: 'Load data', icon: 'download',
    title: n => `Load ${n} data?`,
    description: 'This loads the saved data dump into the simulator on the server. Anyone using this system will see the reloaded data.',
    confirm: 'Load data', done: 'Data loaded.',
  },
  seed: {
    label: 'Seed data', icon: 'sparkles',
    title: n => `Seed ${n} with fresh data?`,
    description: 'This generates a new set of practice data for this system on the server.',
    confirm: 'Seed data', done: 'Fresh data seeded.',
  },
  reset: {
    label: 'Reset', icon: 'trash',
    title: n => `Reset ${n}?`,
    description: 'This clears the data this system holds in memory on the server. Load or seed it again to bring data back.',
    confirm: 'Reset system', done: 'System reset.', destructive: true,
  },
};

/* ------------------------------------------------------- standard system */

function SystemPanel({ sim }: { sim: SimulatorDef }) {
  const api = React.useMemo(() => systemApi(sim.apiPath), [sim.apiPath]);
  const status = useLoad(api.status, [api]);
  const objects = useLoad(api.objects, [api]);
  const [busy, setBusy] = React.useState<SimAction | null>(null);
  const [openTable, setOpenTable] = React.useState<TableListRow | null>(null);

  const refresh = () => { status.reload(); objects.reload(); };

  const act = async (kind: SimAction) => {
    const a = ACTIONS[kind];
    const ok = await confirmDialog({ title: a.title(sim.name), description: a.description, confirmLabel: a.confirm, destructive: a.destructive });
    if (!ok) return;
    setBusy(kind);
    try {
      const r = await api[kind]();
      toast.success(typeof r?.message === 'string' ? r.message : `${sim.name}: ${a.done}`);
      refresh();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <SystemHeader
        sim={sim}
        status={status.data}
        loading={status.loading}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={refresh} disabled={status.loading || objects.loading}>
              <Icon name="refresh" className={cn((status.loading || objects.loading) && 'animate-spin')} /> Refresh
            </Button>
            {sim.actions.map(kind => {
              const a = ACTIONS[kind];
              const working = busy === kind;
              return (
                <Button
                  key={kind}
                  size="sm"
                  variant={kind === 'reset' ? 'outline' : 'default'}
                  disabled={busy !== null}
                  onClick={() => act(kind)}
                  className={cn(kind === 'reset' && 'text-destructive hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive')}
                >
                  <Icon name={working ? 'spinner' : a.icon} className={cn(working && 'animate-spin')} /> {a.label}
                </Button>
              );
            })}
          </>
        }
      />

      {status.error && <InlineError onRetry={status.reload}>Could not load the status. {status.error}</InlineError>}
      <SystemFacts status={status.data} />

      <section aria-label="Tables" className="space-y-3">
        <h2 className="text-md font-medium text-foreground">Tables</h2>
        {objects.error && <InlineError onRetry={objects.reload}>Could not load the tables. {objects.error}</InlineError>}
        <TableList rows={objects.data || []} loading={objects.loading} onOpen={setOpenTable} emptyText="This system has no tables yet. Load or seed data to fill it." />
      </section>

      <RowsSheet
        open={!!openTable}
        onOpenChange={o => { if (!o) setOpenTable(null); }}
        schema={openTable?.schemaName}
        table={openTable?.tableName}
        context={sim.name}
        source={api}
      />
    </div>
  );
}

function SimulatorWorkspace({ sim, onBack }: { sim: SimulatorDef; onBack: () => void }) {
  const domainTitle = DOMAINS.find(d => d.id === sim.domain)?.title ?? 'Systems';

  return (
    <div className="page space-y-4 pb-12">
      <Button variant="outline" size="sm" className="gap-2" onClick={onBack}>
        <Icon name="chevron-left" className="h-4 w-4" />
        Back to {domainTitle}
      </Button>

      {sim.wxcc ? (
        <div key={sim.id} className="min-w-0 space-y-4">
          <SystemHeader sim={sim} status={null} loading={false} actions={null} />
          <WXCCSimulatorPanel />
        </div>
      ) : sim.backbone ? (
        <BackbonePanel key={sim.id} sim={sim} />
      ) : sim.artifacts ? (
        <ExternalSourcesPanel key={sim.id} sim={sim} api={systemApi(sim.apiPath)} />
      ) : (
        <SystemPanel key={sim.id} sim={sim} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export default function SystemsPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [pageTab, setPageTabRaw] = useUrlTab('supply-chain');
  const sim = id ? simById(id) : undefined;

  const setPageTab = React.useCallback((v: string) => {
    if (LEGACY_TABS.has(v)) {
      setPageTabRaw('supply-chain');
      return;
    }
    setPageTabRaw(v);
  }, [setPageTabRaw]);

  React.useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && LEGACY_TABS.has(t)) setPageTabRaw('supply-chain');
  }, [setPageTabRaw]);

  const handleTabChange = (value: string) => {
    if (id) {
      nav(value === 'supply-chain' ? '/simulators' : `/simulators?tab=${value}`);
      return;
    }
    setPageTab(value);
  };

  const openSimulator = (simId: string) => {
    const def = simById(simId);
    const tab = def?.domain ?? pageTab;
    const params = new URLSearchParams();
    if (tab !== 'supply-chain') params.set('tab', tab);
    if (tab === 'telecom' && def?.telecomLayer) params.set('layer', def.telecomLayer);
    const qs = params.toString() ? `?${params.toString()}` : '';
    nav(`/simulators/${simId}${qs}`);
  };

  const backToCatalog = () => {
    const tab = sim?.domain ?? pageTab;
    if (tab === 'supply-chain') {
      nav('/simulators');
      return;
    }
    const params = new URLSearchParams({ tab });
    if (tab === 'telecom' && sim?.telecomLayer) params.set('layer', sim.telecomLayer);
    nav(`/simulators?${params.toString()}`);
  };

  if (id && !sim) {
    return <Navigate to="/simulators" replace />;
  }

  const activeTab = (sim?.domain ?? pageTab) as DomainId;

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange} className="flex min-h-full flex-col">
      <PageTabsBar
        title="Systems"
        description="Pick an ecosystem tab, then open a simulator to load data, browse tables, and exercise APIs."
        sections={SYSTEMS_SECTIONS}
        value={activeTab}
        onChange={handleTabChange}
      />
      {DOMAINS.map(domain => (
        <TabsContent key={domain.id} value={domain.id} className="mt-0 flex min-h-0 flex-1 flex-col">
          {sim ? (
            <SimulatorWorkspace sim={sim} onBack={backToCatalog} />
          ) : (
            <SimulatorsCatalogue domain={domain.id} onOpen={openSimulator} />
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}