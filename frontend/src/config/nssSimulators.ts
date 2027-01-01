/**
 * Telecom tab → NSS subsection cards. Add one entry per atlas NSS family.
 */
import type { SimulatorDef } from './simulators';

export interface NssSimulatorDef extends SimulatorDef {
  telecomLayer: 'nss';
  atlasSlug?: string;
  systemKey?: string;
}

/** Shown on the catalogue grid under Telecom → NSS. */
export const NSS_SIMULATORS: NssSimulatorDef[] = [];

/** Full-layer NSS backbone (detail route until per-family cards ship). */
export const NSS_LAYER_SIMULATOR: NssSimulatorDef = {
  id: 'nss',
  service: 'nss',
  name: 'NSS (all families)',
  short: 'NSS',
  description:
    'Network switching and core: PGW/SMF, MME/AMF, policy, IMS, signalling and roaming — generate from the full NSS backbone catalog.',
  apiPath: '/api/v1/nss-simulator',
  domain: 'telecom',
  logo: 'nss',
  actions: [],
  backbone: true,
  telecomLayer: 'nss',
};