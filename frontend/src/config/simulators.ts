/**
 * The simulated systems this service hosts.
 * `id` is the URL segment (/simulators/:id), `service` is the key the backend
 * uses in /api/v1/simulators, `apiPath` is the system's own API root.
 */
export type DomainId = 'supply-chain' | 'telecom' | 'other';

export type SimAction = 'load' | 'seed' | 'reset';

export interface SimulatorDef {
  id: string;
  service: string;
  name: string;
  /** Short name for tight places (chips, table cells). */
  short: string;
  description: string;
  apiPath: string;
  domain: DomainId;
  /** Key understood by <SystemLogo>. */
  logo: string;
  /** Data actions the system supports. Telecom systems use the backbone generator instead. */
  actions: SimAction[];
  /** Telecom layers are generated from the Telco AI Backbone atlas. */
  backbone?: boolean;
  /** Google Drive, social listening and uploads (not warehouse tables). */
  artifacts?: boolean;
  /** Webex Contact Center task/recording simulator (WXCC API shape). */
  wxcc?: boolean;
  /** BSS atlas slug when this card is a product-branded subsystem. */
  atlasSlug?: string;
  /** Filter backbone catalog to this commercial system name. */
  systemKey?: string;
  /** Telecom tab subsection: BSS, NSS, or OSS. */
  telecomLayer?: 'bss' | 'oss' | 'nss' | 'other';
}

export const DOMAINS: { id: DomainId; title: string; description: string }[] = [
  { id: 'supply-chain', title: 'Supply chain', description: 'ERP, CPQ, CRM and external feeds for planning and fulfilment.' },
  { id: 'telecom', title: 'Telecom', description: 'Organised as BSS, OSS, NSS, and Other — product simulators from the Telco AI Backbone (tables, files, streams; ontology maps to TMF).' },
  { id: 'other', title: 'Other', description: 'Contact-center and telco practice systems used by RevUp and journey testing.' },
];

import { BSS_SIMULATORS } from './bssSimulators';
import { NSS_LAYER_SIMULATOR, NSS_SIMULATORS } from './nssSimulators';
import { OSS_LAYER_SIMULATOR, OSS_SIMULATORS } from './ossSimulators';
import { TELECOM_OTHER_SIMULATORS } from './telecomOtherSimulators';

const _CORE_SIMULATORS: SimulatorDef[] = [
  { id: 'sfdc', service: 'sfdc', name: 'Salesforce', short: 'Salesforce', description: 'CRM objects: accounts, opportunities, campaigns and the full sObject catalog.', apiPath: '/api/v1/sfdc-simulator', domain: 'supply-chain', logo: 'salesforce', actions: ['load', 'reset'] },
  { id: 'oracle-erp', service: 'oracle', name: 'Oracle ERP', short: 'Oracle', description: 'Finance and operations: receivables, customers and purchase orders.', apiPath: '/api/v1/oracle-erp-simulator', domain: 'supply-chain', logo: 'oracle', actions: ['load', 'reset'] },
  { id: 'sap', service: 'sap', name: 'SAP S/4HANA', short: 'SAP', description: 'Supply chain operations: materials, deliveries, production and inventory.', apiPath: '/api/v1/sap-simulator', domain: 'supply-chain', logo: 'sap', actions: ['load', 'reset'] },
  { id: 'external', service: 'external', name: 'External sources', short: 'External', description: 'Google Drive documents, social listening feeds and scanned uploads — before ontology mapping.', apiPath: '/api/v1/external-simulator', domain: 'supply-chain', logo: 'external', actions: ['seed', 'reset'], artifacts: true },
  { id: 'tpm', service: 'tpm', name: 'TPM (Trade CPQ)', short: 'TPM', description: 'Trade promotion management behind sell-side CPQ: quotes, offerings, price books and rules.', apiPath: '/api/v1/tpm-simulator', domain: 'supply-chain', logo: 'tpm', actions: ['seed', 'load', 'reset'] },
  { id: 'sourcing', service: 'sourcing', name: 'Sourcing (Buy CPQ)', short: 'Sourcing', description: 'SAP Ariba style sourcing behind buy-side CPQ: RFx events, vendor quotes and should-cost models.', apiPath: '/api/v1/sourcing-simulator', domain: 'supply-chain', logo: 'sourcing', actions: ['seed', 'load', 'reset'] },
  {
    id: 'wxcc',
    service: 'wxcc',
    name: 'Webex Contact Center',
    short: 'WXCC',
    description: 'Simulated Webex CC tasks, recordings and admin flows for Telco RevUp call-processing journeys.',
    apiPath: '/api/v1/simulator',
    domain: 'other',
    logo: 'webex',
    actions: [],
    wxcc: true,
  },
];

export const SIMULATORS: SimulatorDef[] = [
  ..._CORE_SIMULATORS.filter(s => s.domain === 'supply-chain'),
  ...BSS_SIMULATORS,
  ...NSS_SIMULATORS,
  NSS_LAYER_SIMULATOR,
  ...OSS_SIMULATORS,
  OSS_LAYER_SIMULATOR,
  ...TELECOM_OTHER_SIMULATORS,
  ..._CORE_SIMULATORS.filter(s => s.domain === 'other'),
];

export const DEFAULT_SIM = SIMULATORS[0].id;

export function simById(id?: string | null): SimulatorDef | undefined {
  return SIMULATORS.find(s => s.id === id);
}

/** Find a system by the backend's service key ("oracle", "sfdc", ...). */
export function simByService(service?: string | null): SimulatorDef | undefined {
  const key = String(service || '').toLowerCase();
  return SIMULATORS.find(s => s.service === key || s.id === key);
}

export function simName(service?: string | null): string {
  return simByService(service)?.name || String(service || '');
}
