import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ds/Icon';
import { errorText } from '@/core/format';
import { request } from '@/services/api';

const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) });
import type { SimulatorDef } from '@/config/simulators';
import { bssSimBySlug } from '@/config/bssSimulators';

type Connectivity = {
  connected?: boolean;
  seeded?: boolean;
  artifact_counts?: { tables?: number; files?: number; streams?: number };
};

export function BssIntegrationPanel({ sim }: { sim: SimulatorDef }) {
  const meta = sim.atlasSlug ? bssSimBySlug(sim.atlasSlug) : undefined;
  const [busy, setBusy] = React.useState(false);
  const [conn, setConn] = React.useState<Connectivity | null>(null);

  const base = sim.apiPath;

  const refresh = React.useCallback(async () => {
    try {
      const r = await request<Connectivity>(`${base}/oauth/connectivity`);
      setConn(r);
    } catch {
      setConn(null);
    }
  }, [base]);

  React.useEffect(() => {
    if (meta) void refresh();
  }, [meta, refresh]);

  if (!meta) return null;

  const connect = async () => {
    setBusy(true);
    try {
      await request(`${base}/oauth/save-direct-tokens`, post({
        client_id: `bss-sim-${meta.atlasSlug}`,
        client_secret: 'sim-secret',
        access_token: 'sim-access-token',
        refresh_token: 'sim-refresh-token',
      }));
      toast.success('Practice tokens saved — OAuth connectivity ready.');
      await refresh();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const ok = conn?.connected && conn?.seeded;

  return (
    <section className="rounded-lg border border-border bg-card p-4" aria-label="Integration">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-md font-medium text-foreground">Integration</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            OAuth and direct-token practice mode for Revup, Ontology and ETL. Redirect URI:{' '}
            <code className="text-xs">http://localhost/callback</code>
          </p>
        </div>
        <Button size="sm" variant={ok ? 'secondary' : 'default'} disabled={busy} onClick={connect}>
          <Icon name={busy ? 'spinner' : ok ? 'check' : 'link'} className={busy ? 'animate-spin' : ''} />
          {ok ? 'Connected' : 'Connect (practice tokens)'}
        </Button>
      </div>
      {conn && (
        <p className="mt-3 text-xs text-muted-foreground">
          Tables {conn.artifact_counts?.tables ?? 0} · Files {conn.artifact_counts?.files ?? 0} · Streams{' '}
          {conn.artifact_counts?.streams ?? 0}
        </p>
      )}
    </section>
  );
}