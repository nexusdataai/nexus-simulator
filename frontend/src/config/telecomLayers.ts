/** Subsections inside the Telecom systems tab. */

export type TelecomLayerId = 'bss' | 'oss' | 'nss' | 'other';

export const TELECOM_LAYER_TABS: { id: TelecomLayerId; label: string }[] = [
  { id: 'bss', label: 'BSS' },
  { id: 'oss', label: 'OSS' },
  { id: 'nss', label: 'NSS' },
  { id: 'other', label: 'Other' },
];

export const TELECOM_LAYER_META: Record<
  TelecomLayerId,
  { title: string; description: string }
> = {
  bss: {
    title: 'BSS',
    description:
      'Business support systems — product-branded simulators for CRM, catalog, billing, charging, care, and digital channels.',
  },
  oss: {
    title: 'OSS',
    description:
      'Operations support — fault, performance, inventory, transport, and trouble tickets. Per-product OSS simulators will be added here.',
  },
  nss: {
    title: 'NSS',
    description:
      'Network switching and core — mobility, policy, gateways, IMS, and roaming. Per-product NSS simulators will be added here.',
  },
  other: {
    title: 'Other',
    description:
      'Additional telecom practice systems that sit outside BSS, OSS, and NSS (integrations and specialised simulators).',
  },
};

export function isTelecomLayerId(v: string): v is TelecomLayerId {
  return TELECOM_LAYER_TABS.some(t => t.id === v);
}