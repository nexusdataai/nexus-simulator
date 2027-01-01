"""BSS atlas subsystem registry — slugs, core objects, OAuth scopes."""

from __future__ import annotations

from typing import Any, Literal

BssGroup = Literal["commercial", "usage_money", "engagement_digital"]

BSS_SUBSYSTEMS: list[dict[str, Any]] = [
    {
        "slug": "crm_customer_master",
        "system_key": "CRM / customer master",
        "name": "CRM / customer master",
        "short": "CRM",
        "group": "commercial",
        "vendor_product": "Salesforce Communications Cloud",
        "vendor_family": "salesforce",
        "surfaces": ["Table", "File", "Stream"],
        "core_objects": [
            "Customer",
            "Account",
            "Contact",
            "Segment",
            "Tenure",
            "KYC",
            "Household / business hierarchy",
        ],
        "scopes": ["api", "refresh_token", "crm.read", "crm.write"],
    },
    {
        "slug": "product_catalog",
        "system_key": "Product catalog",
        "name": "Product catalog",
        "short": "Catalog",
        "group": "commercial",
        "vendor_product": "Salesforce EPC",
        "vendor_family": "salesforce",
        "surfaces": ["Table", "File"],
        "core_objects": [
            "Plan",
            "Offer",
            "Bundle",
            "Price",
            "Eligibility rule",
            "Product specification",
        ],
        "scopes": ["catalog.read"],
    },
    {
        "slug": "order_management",
        "system_key": "Order management",
        "name": "Order management",
        "short": "Orders",
        "group": "commercial",
        "vendor_product": "Salesforce Industries OM",
        "vendor_family": "salesforce",
        "surfaces": ["Table", "Stream"],
        "core_objects": [
            "Product order",
            "Order line",
            "Order action",
            "Channel",
            "Order status",
            "Lifecycle timestamps",
        ],
        "scopes": ["orders.read", "orders.write"],
    },
    {
        "slug": "subscriptions_installed_base",
        "system_key": "Subscriptions / installed base",
        "name": "Subscriptions / installed base",
        "short": "Subscriptions",
        "group": "commercial",
        "vendor_product": "Salesforce Asset",
        "vendor_family": "salesforce",
        "surfaces": ["Table", "File", "Stream"],
        "core_objects": [
            "Installed product",
            "MSISDN/IMSI characteristics",
            "Contract end",
            "Device instalments",
            "Agreement",
        ],
        "scopes": ["assets.read"],
    },
    {
        "slug": "online_charging_ocs_ccs_chf",
        "system_key": "Online charging (OCS / CCS / CHF)",
        "name": "Online charging (OCS / CCS / CHF)",
        "short": "OCS",
        "group": "usage_money",
        "vendor_product": "OCS / CHF",
        "vendor_family": "neutral",
        "surfaces": ["File", "Stream"],
        "core_objects": [
            "Prepaid balance",
            "Recharge",
            "Rated event (EDR)",
            "Fair-usage / bucket",
            "Throttle action",
        ],
        "scopes": ["usage.read", "files.read", "streams.read"],
    },
    {
        "slug": "mediation",
        "system_key": "Mediation",
        "name": "Mediation",
        "short": "Mediation",
        "group": "usage_money",
        "vendor_product": "Mediation hub",
        "vendor_family": "neutral",
        "surfaces": ["File", "Stream"],
        "core_objects": [
            "Normalised usage record",
            "Source node",
            "Record type",
        ],
        "scopes": ["mediation.read", "files.read"],
    },
    {
        "slug": "billing_invoicing",
        "system_key": "Billing / invoicing",
        "name": "Billing / invoicing",
        "short": "Billing",
        "group": "usage_money",
        "vendor_product": "Salesforce Billing",
        "vendor_family": "salesforce",
        "surfaces": ["Table", "File"],
        "core_objects": [
            "Invoice",
            "Bill cycle",
            "Charge lines",
            "Tax",
            "Adjustment",
            "Dispute",
            "Credit",
        ],
        "scopes": ["billing.read"],
    },
    {
        "slug": "payments_and_collections",
        "system_key": "Payments and collections",
        "name": "Payments and collections",
        "short": "Payments",
        "group": "usage_money",
        "vendor_product": "Salesforce Billing",
        "vendor_family": "salesforce",
        "surfaces": ["Table", "File"],
        "core_objects": [
            "Payment",
            "Payment method",
            "Result",
            "Failure reason",
            "Dunning stage",
            "Allocation to invoice",
        ],
        "scopes": ["payments.read"],
    },
    {
        "slug": "customer_care_complaints",
        "system_key": "Customer care / complaints",
        "name": "Customer care / complaints",
        "short": "Care",
        "group": "engagement_digital",
        "vendor_product": "Salesforce Service Cloud",
        "vendor_family": "salesforce",
        "surfaces": ["Table"],
        "core_objects": [
            "Case / interaction",
            "Channel",
            "Category",
            "Repeat contact count",
            "Resolution status",
            "Serving resource link",
        ],
        "scopes": ["cases.read", "cases.write"],
    },
    {
        "slug": "campaign_offers",
        "system_key": "Campaign / offers",
        "name": "Campaign / offers",
        "short": "Campaign",
        "group": "engagement_digital",
        "vendor_product": "Salesforce Marketing Cloud",
        "vendor_family": "salesforce",
        "surfaces": ["Table", "File"],
        "core_objects": [
            "Campaign",
            "Offer",
            "Offer instance",
            "Channel",
            "Response",
            "Contact fatigue",
        ],
        "scopes": ["campaign.read"],
    },
    {
        "slug": "customer_data_platform_event_hub",
        "system_key": "Customer data platform / event hub",
        "name": "Customer data platform / event hub",
        "short": "CDP",
        "group": "engagement_digital",
        "vendor_product": "Salesforce Data Cloud",
        "vendor_family": "salesforce",
        "surfaces": ["Table", "File", "Stream"],
        "core_objects": [
            "Unified profile",
            "Behavioural event",
            "Identity graph keys",
            "Consent flags",
            "Engagement metrics",
        ],
        "scopes": ["cdp.read", "events.read"],
    },
    {
        "slug": "mnp_port_out",
        "system_key": "MNP / port-out",
        "name": "MNP / port-out",
        "short": "MNP",
        "group": "engagement_digital",
        "vendor_product": "Clearinghouse MNP",
        "vendor_family": "neutral",
        "surfaces": ["File"],
        "core_objects": [
            "Port-out request",
            "MSISDN",
            "Donor/recipient operator",
            "Porting window",
            "Validation",
            "Status",
        ],
        "scopes": ["mnp.read"],
    },
    {
        "slug": "digital_app_web",
        "system_key": "Digital (app / web)",
        "name": "Digital (app / web)",
        "short": "Digital",
        "group": "engagement_digital",
        "vendor_product": "Digital analytics",
        "vendor_family": "salesforce",
        "surfaces": ["File", "Stream"],
        "core_objects": [
            "Session",
            "Screen / page",
            "Action",
            "Funnel steps",
            "Session duration",
        ],
        "scopes": ["digital.read", "streams.read"],
    },
]

BSS_GROUP_LABELS: dict[BssGroup, str] = {
    "commercial": "Commercial & catalog",
    "usage_money": "Usage & money",
    "engagement_digital": "Engagement & digital",
}

_BY_SLUG = {e["slug"]: e for e in BSS_SUBSYSTEMS}
_BY_SYSTEM_KEY = {e["system_key"]: e for e in BSS_SUBSYSTEMS}


def bss_subsystem(slug: str) -> dict[str, Any] | None:
    return _BY_SLUG.get(slug)


def bss_subsystem_for_system_key(system_key: str) -> dict[str, Any] | None:
    return _BY_SYSTEM_KEY.get(system_key)


def all_bss_slugs() -> list[str]:
    return [e["slug"] for e in BSS_SUBSYSTEMS]