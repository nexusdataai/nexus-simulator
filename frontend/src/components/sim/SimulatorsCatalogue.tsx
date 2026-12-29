import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { InlineError, StatusPill } from '@/components/ds/kit';
import { SystemLogo } from '@/components/ds/SystemLogo';
import { Icon } from '@/components/ds/Icon';
import { compact } from '@/core/format';
import { DOMAINS, SIMULATORS, type DomainId, type SimulatorDef } from '@/config/simulators';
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

  return (
    <div className="page space-y-6 pb-24">
      {meta && (
        <p className="max-w-3xl text-sm text-muted-foreground">{meta.description}</p>
      )}

      {error && <InlineError onRetry={reload}>Could not load system status. {error}</InlineError>}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {sims.map(sim => {
          const st = statusOf(byService.get(sim.service));
          const rows = byService.get(sim.service)?.total_rows;
          const cap = capabilityTags(sim);

          return (
            <Card key={sim.id} className="relative overflow-hidden transition-shadow hover:shadow-lg">
              <CardHeader className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <SystemLogo system={sim.logo} size="lg" tile />
                  {loading && !data ? (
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
        })}
      </div>
    </div>
  );
}