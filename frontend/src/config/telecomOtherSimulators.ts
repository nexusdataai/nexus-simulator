/**
 * Telecom tab → Other subsection (not the top-level Systems "Other" domain).
 */
import type { SimulatorDef } from './simulators';

export interface TelecomOtherSimulatorDef extends SimulatorDef {
  telecomLayer: 'other';
}

/** Add cards here as misc telecom simulators are introduced. */
export const TELECOM_OTHER_SIMULATORS: TelecomOtherSimulatorDef[] = [];