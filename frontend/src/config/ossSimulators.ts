/**
 * Telecom tab → OSS subsection cards. Add one entry per atlas OSS family.
 */
import type { SimulatorDef } from './simulators';

export interface OssSimulatorDef extends SimulatorDef {
  telecomLayer: 'oss';
  atlasSlug?: string;
  systemKey?: string;
}

export const OSS_SIMULATORS: OssSimulatorDef[] = [];

export const OSS_LAYER_SIMULATOR: OssSimulatorDef = {
  id: 'oss',
  service: 'oss',
  name: 'OSS (all families)',
  short: 'OSS',
  description:
    'Operations support: FM/PM, KPI warehouse, inventory, transport NMS, trouble tickets and change — generate from the full OSS backbone catalog.',
  apiPath: '/api/v1/oss-simulator',
  domain: 'telecom',
  logo: 'oss',
  actions: [],
  backbone: true,
  telecomLayer: 'oss',
};