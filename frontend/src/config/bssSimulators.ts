/**
 * BSS product-branded simulators (13 atlas subsystems).
 */
import type { SimulatorDef } from './simulators';

export type BssGroupId = 'commercial' | 'usage_money' | 'engagement_digital';

export interface BssSimulatorDef extends SimulatorDef {
  atlasSlug: string;
  systemKey: string;
  bssGroup: BssGroupId;
  vendorProduct: string;
  coreObjects: string[];
  /** Table / File / Stream only — no TMF APIs on simulators. */
  surfaces: ('Table' | 'File' | 'Stream')[];
}

export const BSS_GROUP_LABELS: Record<BssGroupId, string> = {
  commercial: 'Commercial & catalog',
  usage_money: 'Usage & money',
  engagement_digital: 'Engagement & digital',
};

const API = '/api/v1/bss-simulator/subsystems';

function bss(
  id: string,
  slug: string,
  systemKey: string,
  name: string,
  short: string,
  description: string,
  group: BssGroupId,
  vendorProduct: string,
  coreObjects: string[],
  surfaces: BssSimulatorDef['surfaces'],
  logo: string,
): BssSimulatorDef {
  return {
    id,
    service: `bss-${slug}`,
    name,
    short,
    description,
    apiPath: `${API}/${slug}`,
    domain: 'telecom',
    logo,
    actions: [],
    backbone: true,
    telecomLayer: 'bss',
    atlasSlug: slug,
    systemKey: systemKey,
    bssGroup: group,
    vendorProduct,
    coreObjects,
    surfaces,
  };
}

export const BSS_SIMULATORS: BssSimulatorDef[] = [
  bss(
    'bss-crm',
    'crm_customer_master',
    'CRM / customer master',
    'CRM / customer master',
    'CRM',
    'Customer Information Management — Account, Contact, segment, tenure, KYC and hierarchy.',
    'commercial',
    'Salesforce Communications Cloud',
    ['Customer', 'Account', 'Contact', 'Segment', 'Tenure', 'KYC', 'Household / business hierarchy'],
    ['Table', 'File', 'Stream'],
    'salesforce',
  ),
  bss(
    'bss-catalog',
    'product_catalog',
    'Product catalog',
    'Product catalog',
    'Catalog',
    'Plans, offers, bundles, prices, eligibility and product specifications.',
    'commercial',
    'Salesforce EPC',
    ['Plan', 'Offer', 'Bundle', 'Price', 'Eligibility rule', 'Product specification'],
    ['Table', 'File'],
    'salesforce',
  ),
  bss(
    'bss-orders',
    'order_management',
    'Order management',
    'Order management',
    'Orders',
    'Product orders, lines, actions, channel and lifecycle timestamps.',
    'commercial',
    'Salesforce Industries OM',
    ['Product order', 'Order line', 'Order action', 'Channel', 'Order status', 'Lifecycle timestamps'],
    ['Table', 'Stream'],
    'salesforce',
  ),
  bss(
    'bss-subscriptions',
    'subscriptions_installed_base',
    'Subscriptions / installed base',
    'Subscriptions',
    'Subs',
    'Installed products, MSISDN/IMSI, contracts, instalments and agreements.',
    'commercial',
    'Salesforce Asset',
    ['Installed product', 'MSISDN/IMSI', 'Contract end', 'Device instalments', 'Agreement'],
    ['Table'],
    'salesforce',
  ),
  bss(
    'bss-ocs',
    'online_charging_ocs_ccs_chf',
    'Online charging (OCS / CCS / CHF)',
    'OCS',
    'OCS',
    'Prepaid balance, rated EDR, buckets, fair usage and throttle actions.',
    'usage_money',
    'OCS / CHF',
    ['Prepaid balance', 'Recharge', 'Rated EDR', 'Fair-usage bucket', 'Throttle action'],
    ['File', 'Stream'],
    'bss',
  ),
  bss(
    'bss-mediation',
    'mediation',
    'Mediation',
    'Mediation',
    'Mediation',
    'Normalised usage records with source node and record type.',
    'usage_money',
    'Mediation hub',
    ['Normalised usage record', 'Source node', 'Record type'],
    ['File', 'Stream'],
    'bss',
  ),
  bss(
    'bss-billing',
    'billing_invoicing',
    'Billing / invoicing',
    'Billing',
    'Billing',
    'Invoices, cycles, charge lines, tax, adjustments, disputes and credits.',
    'usage_money',
    'Salesforce Billing',
    ['Invoice', 'Bill cycle', 'Charge lines', 'Tax', 'Adjustment', 'Dispute', 'Credit'],
    ['Table', 'File'],
    'salesforce',
  ),
  bss(
    'bss-payments',
    'payments_and_collections',
    'Payments and collections',
    'Payments',
    'Payments',
    'Payments, methods, results, dunning and invoice allocation.',
    'usage_money',
    'Salesforce Billing',
    ['Payment', 'Payment method', 'Dunning stage', 'Allocation to invoice'],
    ['Table', 'File'],
    'salesforce',
  ),
  bss(
    'bss-care',
    'customer_care_complaints',
    'Customer care / complaints',
    'Care',
    'Care',
    'Cases, channels, categories, repeat contacts and resolution status.',
    'engagement_digital',
    'Salesforce Service Cloud',
    ['Case / interaction', 'Channel', 'Category', 'Repeat contact count', 'Resolution status'],
    ['Table'],
    'salesforce',
  ),
  bss(
    'bss-campaign',
    'campaign_offers',
    'Campaign / offers',
    'Campaign',
    'Campaign',
    'Campaigns, offers, responses, channels and contact fatigue.',
    'engagement_digital',
    'Salesforce Marketing Cloud',
    ['Campaign', 'Offer', 'Offer instance', 'Channel', 'Response', 'Contact fatigue'],
    ['Table', 'File'],
    'salesforce',
  ),
  bss(
    'bss-cdp',
    'customer_data_platform_event_hub',
    'Customer data platform / event hub',
    'CDP',
    'CDP',
    'Unified profiles, behavioural events, identity keys and consent.',
    'engagement_digital',
    'Salesforce Data Cloud',
    ['Unified profile', 'Behavioural event', 'Identity graph keys', 'Consent flags', 'Engagement metrics'],
    ['Table', 'File', 'Stream'],
    'salesforce',
  ),
  bss(
    'bss-mnp',
    'mnp_port_out',
    'MNP / port-out',
    'MNP',
    'MNP',
    'Port-out requests, MSISDN, operators, windows and validation status.',
    'engagement_digital',
    'Clearinghouse MNP',
    ['Port-out request', 'MSISDN', 'Donor/recipient operator', 'Porting window', 'Validation', 'Status'],
    ['File'],
    'bss',
  ),
  bss(
    'bss-digital',
    'digital_app_web',
    'Digital (app / web)',
    'Digital',
    'Digital',
    'Sessions, screens, actions, funnel steps and duration.',
    'engagement_digital',
    'Digital analytics',
    ['Session', 'Screen / page', 'Action', 'Funnel steps', 'Session duration'],
    ['File', 'Stream'],
    'salesforce',
  ),
];

export function bssSimBySlug(slug?: string | null): BssSimulatorDef | undefined {
  return BSS_SIMULATORS.find(s => s.atlasSlug === slug);
}