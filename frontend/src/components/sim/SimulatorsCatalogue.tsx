import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { InlineError, StatusPill } from '@/components/ds/kit';
import { SystemLogo } from '@/components/ds/SystemLogo';
import { Icon } from '@/components/ds/Icon';
import { compact } from '@/core/format';
import { cn } from '@/core/utils';
import { DOMAINS, SIMULATORS, type DomainId, type SimulatorDef } from '@/config/simulators';
import { BSS_GROUP_LABELS, BSS_SIMULATORS, type BssGroupId } from '@/config/bssSimulators';
import { NSS_SIMULATORS } from '@/config/nssSimulators';
import { OSS_SIMULATORS } from '@/config/ossSimulators';
import { TELECOM_OTHER_SIMULATORS } from '@/config/telecomOtherSimulators';
import {
  isTelecomLayerId,
  TELECOM_LAYER_META,
  TELECOM_LAYER_TABS,
  type TelecomLayerId,
} from '@/config/telecomLayers';
import { useUrlTab } from '@/components/ds/PageTabs';
import { useLoad } from '@/hooks/useLoad';
import { listSimulators, type SimStatus } from '@/services/api';

function statusOf(s?: SimStatus): { word: string; label: string } {
  if (!s) return { word: 'unknown', label: 'No answer' };
  if (!s.enabled) return { word: 'disabled', label: 'Switched off' };
  if (!s.loaded) return { word: 'pending', label: 'Not loaded' };
  return { word: 'healthy', label: 'Loaded' };
}

function capabilityTags(sim: SimulatorDef): { label: string; items: string[] } {
  if (sim.wxcc) {
    return { label: 'Surfaces', items: ['Contact tasks', 'Recordings', 'Admin & diagnostics'] };
  }
  if (sim.telecomLayer === 'bss') {
    const items = BSS_SIMULATORS.find(s => s.id === sim.id)?.surfaces || ['Table', 'File', 'Stream'];
    return { label: 'Surfaces', items };
  }
  if (sim.backbone) {
    return { label: 'Surfaces', items: ['Tables', 'Files', 'REST APIs', 'Event streams'] };
  }
  if (sim.artifacts) {
    return { label: 'Surfaces', items: ['Drive documents', 'Social feeds', 'Scanned uploads'] };
  }
  const actions = sim.actions.map(a => (a === 'load' ? 'Load dump' : a === 'seed' ? 'Seed data' : 'Reset'));
  return { label: 'Actions', items: actions.length ? actions : ['Warehouse tables'] };
}

const TILE = 'bg-foreground text-background';

function SimulatorTile({
  sim,
  st,
  rows,
  loading,
  onOpen,
}: {
  sim: SimulatorDef;
  st: ReturnType<typeof statusOf>;
  rows?: number;
  loading: boolean;
  onOpen: (id: string) => void;
}) {
  const cap = capabilityTags(sim);
  return (
    <Card className="relative overflow-hidden transition-shadow hover:shadow-lg">
      <CardHeader className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <SystemLogo system={sim.logo} size="lg" tile />
          {loading ? (
            <Badge variant="outline" className="text-xs">…</Badge>
          ) : (
            <StatusPill status={st.word}>{st.label}</StatusPill>
          )}
        </div>
        <div>
          <CardTitle className="text-lg">{sim.name}</CardTitle>
          <CardDescription className="mt-2 text-sm">{sim.description}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows != null && rows > 0 && (
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Practice volume</span>
            {' · '}
            <span className="num">{compact(rows)}</span> rows
          </div>
        )}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Icon name="sparkles" className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">{cap.label}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {cap.items.map(item => (
              <Badge key={item} variant="outline" className="text-xs">
                {item}
              </Badge>
            ))}
          </div>
        </div>
        <Button
          variant="secondary"
          className={`w-full border-0 ${TILE} hover:opacity-90`}
          onClick={() => onOpen(sim.id)}
        >
          <Icon name="play" className="mr-2 h-3.5 w-3.5" />
          Open simulator
        </Button>
      </CardContent>
    </Card>
  );
}

function bssByGroup(): Record<BssGroupId, SimulatorDef[]> {
  const grouped: Record<BssGroupId, SimulatorDef[]> = {
    commercial: [],
    usage_money: [],
    engagement_digital: [],
  };
  BSS_SIMULATORS.forEach(sim => {
    grouped[sim.bssGroup].push(sim);
  });
  return grouped;
}

const BSS_GROUP_ORDER: BssGroupId[] = ['commercial', 'usage_money', 'engagement_digital'];

function simsForTelecomLayer(layer: TelecomLayerId): SimulatorDef[] {
  if (layer === 'bss') return [...BSS_SIMULATORS];
  if (layer === 'nss') return [...NSS_SIMULATORS];
  if (layer === 'oss') return [...OSS_SIMULATORS];
  return [...TELECOM_OTHER_SIMULATORS];
}

function TelecomLayerStrip({
  value,
  onChange,
}: {
  value: TelecomLayerId;
  onChange: (id: TelecomLayerId) => void;
}) {
  return (
    <div
      className="flex flex-wrap gap-2"
      role="tablist"
      aria-label="Telecom layer"
    >
      {TELECOM_LAYER_TABS.map(tab => {
        const active = value === tab.id;
        return (
          <Button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            size="sm"
            variant={active ? 'default' : 'outline'}
            className={cn('min-w-[4.5rem] font-medium', active && 'shadow-sm')}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </Button>
        );
      })}
    </div>
  );
}

function BssGroupGrid({
  groupId,
  sims,
  renderSim,
}: {
  groupId: BssGroupId;
  sims: SimulatorDef[];
  renderSim: (sim: SimulatorDef) => React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {BSS_GROUP_LABELS[groupId]}
      </h3>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {sims.map(renderSim)}
      </div>
    </div>
  );
}

function TelecomLayerPanel({
  layer,
  renderSim,
}: {
  layer: TelecomLayerId;
  renderSim: (sim: SimulatorDef) => React.ReactNode;
}) {
  const meta = TELECOM_LAYER_META[layer];
  const sims = simsForTelecomLayer(layer);
  const bssGrouped = React.useMemo(() => bssByGroup(), []);

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-sm text-muted-foreground">{meta.description}</p>

      {layer === 'bss' ? (
        <div className="space-y-10">
          {BSS_GROUP_ORDER.map(gid => {
            const groupSims = bssGrouped[gid];
            if (!groupSims.length) return null;
            return <BssGroupGrid key={gid} groupId={gid} sims={groupSims} renderSim={renderSim} />;
          })}
        </div>
      ) : sims.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {sims.map(renderSim)}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
          <p className="text-sm font-medium text-foreground">Simulators coming soon</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {layer === 'oss' || layer === 'nss'
              ? 'Atlas product families for this layer will appear as separate cards, similar to BSS.'
              : 'Telecom-specific practice systems outside BSS, OSS, and NSS will be listed here.'}
          </p>
        </div>
      )}
    </div>
  );
}

export function SimulatorsCatalogue({
  domain,
  onOpen,
}: {
  domain: DomainId;
  onOpen: (simId: string) => void;
}) {
  const meta = DOMAINS.find(d => d.id === domain);
  const sims = React.useMemo(() => SIMULATORS.filter(s => s.domain === domain), [domain]);
  const { data, error, loading, reload } = useLoad(listSimulators);
  const byService = React.useMemo(() => new Map((data || []).map(s => [String(s.service), s])), [data]);

  const [layerRaw, setLayerRaw] = useUrlTab('bss', 'layer');
  const telecomLayer: TelecomLayerId = isTelecomLayerId(layerRaw) ? layerRaw : 'bss';

  const renderSim = (sim: SimulatorDef) => {
    const st = statusOf(byService.get(sim.service));
    const rows = byService.get(sim.service)?.total_rows;
    return (
      <SimulatorTile key={sim.id} sim={sim} st={st} rows={rows} loading={loading && !data} onOpen={onOpen} />
    );
  };

  return (
    <div className="page space-y-6 pb-24">
      {meta && domain !== 'telecom' && (
        <p className="max-w-3xl text-sm text-muted-foreground">{meta.description}</p>
      )}

      {error && <InlineError onRetry={reload}>Could not load system status. {error}</InlineError>}

      {domain === 'telecom' ? (
        <div className="space-y-6">
          {meta && (
            <p className="max-w-3xl text-sm text-muted-foreground">{meta.description}</p>
          )}
          <TelecomLayerStrip value={telecomLayer} onChange={setLayerRaw} />
          <TelecomLayerPanel layer={telecomLayer} renderSim={renderSim} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {sims.map(renderSim)}
        </div>
      )}
    </div>
  );
}