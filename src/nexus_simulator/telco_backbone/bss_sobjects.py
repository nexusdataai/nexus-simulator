"""Salesforce Communications Cloud / EPC practice tables for BSS families."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

from nexus_simulator.plugins.telco_seed_pools import TelcoPools
from nexus_simulator.telco_backbone.file_enrichment import practice_table_min_rows
from nexus_simulator.telco_backbone.product_dictionary import (
    ADDON_CODES,
    BY_CODE,
    DEVICE_CODES,
    PLAN_NAME_TO_CODE,
    PRODUCT_DICTIONARY,
    VAS_CODES,
)
from nexus_simulator.telco_sources.identity import atlas_customer_id, atlas_imsi, atlas_msisdn, trace_customer_internal

CRM_SYSTEM = "CRM / customer master"
CATALOG_SYSTEM = "Product catalog"
SUBS_SYSTEM = "Subscriptions / installed base"

SOBJECT_SYSTEM_KEYS = frozenset({CRM_SYSTEM, CATALOG_SYSTEM, SUBS_SYSTEM})

MIN_INSTALLED_ASSETS = 2000

CRM_TABLE_NAMES = (
    "Account",
    "BillingAccount__c",
    "Contact",
    "AccountContactRelation",
    "Segment__c",
    "KYC_Check__c",
)

CATALOG_TABLE_NAMES = (
    "Product2",
    "vlocity_cmt__Catalog__c",
    "vlocity_cmt__CatalogProductRelationship__c",
    "vlocity_cmt__ProductChildItem__c",
    "Pricebook2",
    "PricebookEntry",
    "vlocity_cmt__PriceList__c",
    "vlocity_cmt__PriceListEntry__c",
    "vlocity_cmt__Rule__c",
)

SUBS_TABLE_NAMES = (
    "Asset",
    "AssetRelationship",
    "Contract",
    "vlocity_cmt__Subscription__c",
    "vlocity_cmt__AttributeAssignment__c",
)


def _oid(prefix: str, n: int) -> str:
    p = (prefix or "x00")[:3]
    return f"{p}{n:012d}"[:15]


def build_crm_sobjects(pools: TelcoPools) -> dict[str, Any]:
    trace = trace_customer_internal(pools)
    trace_c = atlas_customer_id(pools, trace)
    customers = list(pools.customer_ids)
    n_cust = max(1, len(customers))
    n = max(practice_table_min_rows(pools), n_cust)

    segments = [
        {"Id": "a0S000000000001", "Name": "Consumer", "Code__c": "consumer"},
        {"Id": "a0S000000000002", "Name": "SME", "Code__c": "sme"},
        {"Id": "a0S000000000003", "Name": "Enterprise", "Code__c": "enterprise"},
    ]
    seg_id = {s["Code__c"]: s["Id"] for s in segments}

    household_id = "0010000000HH001"
    accounts: list[dict] = []
    billing: list[dict] = []
    contacts: list[dict] = []
    acr: list[dict] = []
    kyc: list[dict] = []

    accounts.append(
        {
            "Id": household_id,
            "Name": "Al-Harbi Household",
            "RecordTypeId": "0120000000HH",
            "RecordType_Name": "Household",
            "ParentId": None,
            "Type": "Household",
            "AccountNumber": "HH-100245",
            "vlocity_cmt__Status__c": "Active",
            "Segment__c": "consumer",
            "Tenure_Months__c": None,
            "KYC_Status__c": None,
            "Region__c": pools.customer_region[trace],
            "Activation_Date__c": None,
            "vlocity_cmt__BillingAccountId__c": None,
            "Phone": None,
            "PersonEmail": None,
        }
    )

    for i in range(n):
        cid = customers[i % n_cust]
        cycle = i // n_cust
        acc_id = _oid("001", i)
        ba_id = _oid("a1B", i)
        base_atlas = atlas_customer_id(pools, cid)
        atlas_id = base_atlas if cycle == 0 else f"C-{200000 + i}"
        seg = pools.customer_segment[cid]
        rec = "Consumer" if seg == "consumer" else "Business"
        is_trace = cid == trace and cycle == 0
        name = "Faisal Al-Harbi" if is_trace else f"Subscriber {atlas_id}"
        parent = household_id if is_trace or (seg == "consumer" and i < 3) else None
        accounts.append(
            {
                "Id": acc_id,
                "Name": name,
                "RecordTypeId": "0120000000CN" if rec == "Consumer" else "0120000000BZ",
                "RecordType_Name": rec,
                "ParentId": parent,
                "Type": "Customer",
                "AccountNumber": atlas_id,
                "vlocity_cmt__Status__c": "Active" if is_trace or i % 17 else "Suspended",
                "Segment__c": seg,
                "SegmentId__c": seg_id.get(seg),
                "Tenure_Months__c": pools.customer_tenure[cid],
                "KYC_Status__c": "VERIFIED" if i % 11 else "PENDING",
                "Region__c": pools.customer_region[cid],
                "Activation_Date__c": pools.date_str(800, 30),
                "vlocity_cmt__BillingAccountId__c": ba_id,
                "Phone": atlas_msisdn(pools, cid),
                "PersonEmail": f"{atlas_id.lower()}@mail.example.com",
            }
        )
        billing.append(
            {
                "Id": ba_id,
                "Name": f"Postpaid billing {atlas_id}",
                "AccountId": acc_id,
                "AccountNumber": f"BA-{7701200 + i}",
                "PaymentMethod__c": "direct_debit" if i % 3 else "card",
                "BillCycle__c": "01" if i % 2 else "15",
                "CurrencyIsoCode": "SAR",
            }
        )
        con_id = _oid("003", i)
        first, last = ("Faisal", "Al-Harbi") if is_trace else ("Subscriber", atlas_id[-6:])
        contacts.append(
            {
                "Id": con_id,
                "AccountId": acc_id,
                "FirstName": first,
                "LastName": last,
                "Email": f"{first.lower()}.{atlas_id.lower()}@mail.example.com",
                "MobilePhone": atlas_msisdn(pools, cid),
                "Title": "Primary",
                "IsPrimary__c": True,
            }
        )
        acr.append(
            {
                "Id": _oid("07k", i),
                "AccountId": acc_id,
                "ContactId": con_id,
                "Roles": "Decision Maker;Payer",
            }
        )
        kyc.append(
            {
                "Id": _oid("a0K", i),
                "AccountId": acc_id,
                "Status__c": "VERIFIED" if i % 11 else "PENDING",
                "CheckedDate__c": pools.date_str(400, 10),
                "Channel__c": "retail" if i % 2 else "app",
            }
        )
        if is_trace:
            contacts.append(
                {
                    "Id": "0030000000SARA",
                    "AccountId": acc_id,
                    "FirstName": "Sara",
                    "LastName": "Al-Harbi",
                    "Email": "sara.example@mail.com",
                    "MobilePhone": "",
                    "Title": "User",
                    "IsPrimary__c": False,
                }
            )
            acr.append(
                {
                    "Id": "07k0000000SARA",
                    "AccountId": acc_id,
                    "ContactId": "0030000000SARA",
                    "Roles": "User",
                }
            )

    csv_header = "Id,AccountNumber,Name,Segment__c,Tenure_Months__c,KYC_Status__c,ParentId"
    csv_lines = [csv_header]
    for a in accounts:
        csv_lines.append(
            f"{a['Id']},{a['AccountNumber']},{a['Name']},{a.get('Segment__c') or ''},"
            f"{a.get('Tenure_Months__c') or ''},{a.get('KYC_Status__c') or ''},{a.get('ParentId') or ''}"
        )

    tables = {
        "Account": accounts,
        "BillingAccount__c": billing,
        "Contact": contacts,
        "AccountContactRelation": acr,
        "Segment__c": segments,
        "KYC_Check__c": kyc,
    }
    files = [
        {
            "system_key": CRM_SYSTEM,
            "name": "customer_extract.csv",
            "path": "incoming/bss/crm/customer_extract.csv",
            "content": "\n".join(csv_lines) + "\n",
        }
    ]
    streams = {
        "crm.account.updated": [
            {
                "ts": datetime.now(timezone.utc).isoformat(),
                "key": trace_c,
                "v": {
                    "Id": next(a["Id"] for a in accounts if a["AccountNumber"] == trace_c),
                    "AccountNumber": trace_c,
                    "Segment__c": pools.customer_segment[trace],
                    "KYC_Status__c": "VERIFIED",
                },
            }
        ]
    }
    return {"tables": tables, "files": files, "streams": streams}


def build_catalog_epc(pools: TelcoPools, products: list[Any] | None = None) -> dict[str, Any]:
    offers = list(products or [])
    if not offers:
        offers = [
            type("P", (), {"offer_id": "PO-POST-299", "name": "Postpaid 299", "offer_type": "plan", "price_sar": 299.0, "recurrence": "monthly", "data_gb": 25})(),
            type("P", (), {"offer_id": "PO-POST-499", "name": "Postpaid 499", "offer_type": "plan", "price_sar": 499.0, "recurrence": "monthly", "data_gb": 50})(),
            type("P", (), {"offer_id": "PO-ADD-5G", "name": "5G Boost", "offer_type": "addon", "price_sar": 29.0, "recurrence": "monthly", "data_gb": 5})(),
        ]

    catalog = [
        {
            "Id": "a1C0000000CAT01",
            "Name": "Nimbus Consumer Catalog",
            "vlocity_cmt__IsActive__c": True,
        }
    ]
    pb = [{"Id": "01s0000000STD", "Name": "Standard Price Book", "IsStandard": True, "IsActive": True}]
    pl = [{"Id": "a1P0000000PL01", "Name": "Nimbus Recurring", "CurrencyIsoCode": "SAR"}]

    product2: list[dict] = []
    rel: list[dict] = []
    pbe: list[dict] = []
    ple: list[dict] = []
    rules: list[dict] = []
    children: list[dict] = []

    plan_ids: list[str] = []
    addon_ids: list[str] = []
    for i, p in enumerate(offers):
        pid = f"01t0000000{i:04d}"
        code = getattr(p, "offer_id", None) or f"PO-{i}"
        name = getattr(p, "name", code)
        otype = getattr(p, "offer_type", "plan") or "plan"
        family = {
            "plan": "Plan",
            "addon": "AddOn",
            "add-on": "AddOn",
            "device": "Device",
            "vas": "VAS",
        }.get(otype, "VAS")
        price = float(getattr(p, "price_sar", 0) or 0)
        product2.append(
            {
                "Id": pid,
                "Name": name,
                "ProductCode": code,
                "Family": family,
                "IsActive": True,
                "vlocity_cmt__SpecificationType__c": "Offer",
                "vlocity_cmt__Status__c": "Launched",
                "Description": f"{name} ({otype})",
            }
        )
        rel.append(
            {
                "Id": f"a1R0000000{i:04d}",
                "vlocity_cmt__CatalogId__c": "a1C0000000CAT01",
                "vlocity_cmt__Product2Id__c": pid,
                "vlocity_cmt__IsActive__c": True,
            }
        )
        pbe.append(
            {
                "Id": f"01u0000000{i:04d}",
                "Pricebook2Id": "01s0000000STD",
                "Product2Id": pid,
                "UnitPrice": price,
                "IsActive": True,
                "CurrencyIsoCode": "SAR",
            }
        )
        ple.append(
            {
                "Id": f"a1E0000000{i:04d}",
                "vlocity_cmt__PriceListId__c": "a1P0000000PL01",
                "vlocity_cmt__ProductId__c": pid,
                "vlocity_cmt__RecurringCharge__c": price if getattr(p, "recurrence", "monthly") == "monthly" else 0,
                "vlocity_cmt__UsageCharge__c": 0,
                "ProductCode": code,
            }
        )
        if family == "Plan":
            plan_ids.append(pid)
            rules.append(
                {
                    "Id": f"a1U0000000{i:04d}",
                    "Name": f"Eligibility {code}",
                    "vlocity_cmt__Type__c": "Eligibility",
                    "vlocity_cmt__Product2Id__c": pid,
                    "Expression__c": "Segment__c = consumer OR Segment__c = sme",
                }
            )
        else:
            addon_ids.append(pid)

    for pi, parent in enumerate(plan_ids[:2]):
        for j, child in enumerate(addon_ids[:2]):
            children.append(
                {
                    "Id": f"a1I{pi:02d}{j:02d}000001",
                    "vlocity_cmt__ParentProductId__c": parent,
                    "vlocity_cmt__ChildProductId__c": child,
                    "vlocity_cmt__MinQuantity__c": 0,
                    "vlocity_cmt__MaxQuantity__c": 1,
                    "vlocity_cmt__IsOptional__c": True,
                }
            )

    target = practice_table_min_rows(pools)
    regions = ["RYD", "JED", "DMM", "AHB", "MED", "TUU", "HAS"]
    channels = ["RETAIL", "APP", "DEALER", "ENTERPRISE"]
    base_products = list(product2)
    k = 0
    while len(product2) < target and base_products:
        src = base_products[k % len(base_products)]
        k += 1
        i = len(product2)
        region = regions[k % len(regions)]
        channel = channels[k % len(channels)]
        pid = _oid("01t", i)
        code = f"{src['ProductCode']}-{region}-{k:04d}"
        product2.append(
            {
                "Id": pid,
                "Name": f"{src['Name']} {region} {channel}",
                "ProductCode": code,
                "Family": src.get("Family"),
                "IsActive": True,
                "vlocity_cmt__SpecificationType__c": src.get("vlocity_cmt__SpecificationType__c"),
                "vlocity_cmt__Status__c": "Launched" if k % 20 else "Retired",
                "Description": f"Regional pack {src['Name']} / {region} / {channel}",
            }
        )
        rel.append(
            {
                "Id": _oid("a1R", i),
                "vlocity_cmt__CatalogId__c": "a1C0000000CAT01",
                "vlocity_cmt__Product2Id__c": pid,
                "vlocity_cmt__IsActive__c": bool(k % 15),
            }
        )
        price = float((pbe[k % len(pbe)]["UnitPrice"] if pbe else 99) + (k % 7))
        pbe.append(
            {
                "Id": _oid("01u", i),
                "Pricebook2Id": "01s0000000STD",
                "Product2Id": pid,
                "UnitPrice": price,
                "IsActive": True,
                "CurrencyIsoCode": "SAR",
            }
        )
        ple.append(
            {
                "Id": _oid("a1E", i),
                "vlocity_cmt__PriceListId__c": "a1P0000000PL01",
                "vlocity_cmt__ProductId__c": pid,
                "vlocity_cmt__RecurringCharge__c": price,
                "vlocity_cmt__UsageCharge__c": 0,
                "ProductCode": code,
            }
        )
        if k % 4 == 0 and plan_ids and addon_ids:
            children.append(
                {
                    "Id": _oid("a1I", len(children)),
                    "vlocity_cmt__ParentProductId__c": plan_ids[k % len(plan_ids)],
                    "vlocity_cmt__ChildProductId__c": addon_ids[k % len(addon_ids)],
                    "vlocity_cmt__MinQuantity__c": 0,
                    "vlocity_cmt__MaxQuantity__c": 1,
                    "vlocity_cmt__IsOptional__c": True,
                }
            )
        if k % 5 == 0:
            rules.append(
                {
                    "Id": _oid("a1U", len(rules)),
                    "Name": f"Eligibility {code}",
                    "vlocity_cmt__Type__c": "Eligibility",
                    "vlocity_cmt__Product2Id__c": pid,
                    "Expression__c": f"Region__c = {region}",
                }
            )

    tables = {
        "Product2": product2,
        "vlocity_cmt__Catalog__c": catalog,
        "vlocity_cmt__CatalogProductRelationship__c": rel,
        "vlocity_cmt__ProductChildItem__c": children,
        "Pricebook2": pb,
        "PricebookEntry": pbe,
        "vlocity_cmt__PriceList__c": pl,
        "vlocity_cmt__PriceListEntry__c": ple,
        "vlocity_cmt__Rule__c": rules,
    }
    snapshot = {
        k: (v[:40] if isinstance(v, list) and len(v) > 40 else v) for k, v in tables.items()
    }
    snapshot["_row_counts"] = {k: len(v) if isinstance(v, list) else 1 for k, v in tables.items()}
    files = [
        {
            "system_key": CATALOG_SYSTEM,
            "name": "catalog_snapshot.json",
            "path": "incoming/bss/catalog/catalog_snapshot.json",
            "content": json.dumps({"catalog": "Nimbus Consumer Catalog", "tables": snapshot}, default=str, indent=2),
        }
    ]
    return {"tables": tables, "files": files, "streams": {}}


def _account_id_for_index(i: int) -> str:
    return _oid("001", i)


def _product2_id(code: str) -> str:
    idx = next((i for i, p in enumerate(PRODUCT_DICTIONARY) if p["code"] == code), 0)
    return f"01t0000000{idx:04d}"


def _plan_code_for_customer(pools: TelcoPools, cid: str) -> str:
    plan_name, _, _, acct, _ = pools.customer_plan[cid]
    mapped = PLAN_NAME_TO_CODE.get(plan_name)
    if mapped:
        return mapped
    if acct == "prepaid":
        return "PO-PRE-SHABAB"
    if pools.customer_segment[cid] == "enterprise":
        return "PO-BIZ-799"
    return "PO-POST-299"


def build_subscription_sobjects(pools: TelcoPools) -> dict[str, Any]:
    """Salesforce Communications Cloud installed base (Asset / Contract / attributes)."""
    customers = list(pools.customer_ids)
    n_cust = max(1, len(customers))
    target = max(practice_table_min_rows(pools), MIN_INSTALLED_ASSETS, n_cust)

    assets: list[dict] = []
    rels: list[dict] = []
    contracts: list[dict] = []
    subs: list[dict] = []
    attrs: list[dict] = []
    plan_asset_by_cust: dict[str, str] = {}

    statuses = ["Purchased", "Purchased", "Purchased", "Purchased", "Suspended", "Disconnected"]
    prov = {"Purchased": "Active", "Suspended": "Suspended", "Disconnected": "Inactive"}

    def add_attr(asset_id: str, name: str, value: str) -> None:
        attrs.append(
            {
                "Id": f"a1A{len(attrs):012d}",
                "vlocity_cmt__ObjectId__c": asset_id,
                "Name": name,
                "vlocity_cmt__Value__c": value,
            }
        )

    def add_asset(
        *,
        cid: str,
        idx: int,
        code: str,
        parent_id: str | None,
        serial: str | None,
        instalments: int | None,
        status: str,
    ) -> str:
        spec = BY_CODE.get(code) or {"name": code, "family": "Plan", "price": 0}
        aid = f"02i{len(assets):012d}"
        atlas = atlas_customer_id(pools, cid)
        acc_i = customers.index(cid) if cid in customers else idx % n_cust
        assets.append(
            {
                "Id": aid,
                "Name": spec["name"],
                "AccountId": _account_id_for_index(acc_i),
                "AccountNumber": atlas,
                "Product2Id": _product2_id(code),
                "ProductCode": code,
                "Status": status,
                "InstallDate": pools.date_str(800, 20),
                "UsageEndDate": None if status != "Disconnected" else pools.date_str(90, 1),
                "SerialNumber": serial,
                "Quantity": 1,
                "vlocity_cmt__RecurringCharge__c": spec["price"] if spec.get("family") != "Device" else 0,
                "vlocity_cmt__OneTimeCharge__c": spec["price"] if spec.get("family") == "Device" else 0,
                "vlocity_cmt__ProvisioningStatus__c": prov.get(status, "Active"),
                "vlocity_cmt__BillingAccountId__c": f"a1B0000000{acc_i:04d}",
                "ParentId": parent_id,
                "vlocity_cmt__AttributeJSON__c": json.dumps(
                    {"MSISDN": atlas_msisdn(pools, cid), "IMSI": atlas_imsi(pools, cid)}
                ),
                "Instalments_Left__c": instalments,
                "Family": spec.get("family"),
            }
        )
        if parent_id:
            rels.append(
                {
                    "Id": f"0AR{len(rels):012d}",
                    "AssetId": parent_id,
                    "RelatedAssetId": aid,
                    "RelationshipType": "Bundle",
                }
            )
        return aid

    # One primary line (subscription + plan Asset + contract) per customer, then extras to target.
    for i, cid in enumerate(customers):
        code = _plan_code_for_customer(pools, cid)
        spec = BY_CODE[code]
        status = "Purchased" if cid not in pools.persona_port_out else "Disconnected"
        if cid in pools.persona_anomaly and status == "Purchased":
            status = "Suspended"
        aid = add_asset(cid=cid, idx=i, code=code, parent_id=None, serial=None, instalments=None, status=status)
        plan_asset_by_cust[cid] = aid
        add_attr(aid, "MSISDN", atlas_msisdn(pools, cid))
        add_attr(aid, "IMSI", atlas_imsi(pools, cid))
        add_attr(aid, "ICCID", f"89966{1000000000000 + i}")
        sub_id = f"a2S{i:012d}"
        subs.append(
            {
                "Id": sub_id,
                "Name": f"{spec['name']} · {atlas_msisdn(pools, cid)}",
                "vlocity_cmt__AccountId__c": _account_id_for_index(i),
                "vlocity_cmt__Status__c": "Active" if status == "Purchased" else status,
                "vlocity_cmt__StartDate__c": pools.date_str(800, 20),
                "vlocity_cmt__EndDate__c": pools.date_str(30, 0) if spec["family"] == "Plan" and spec["price"] >= 299 else None,
                "vlocity_cmt__AssetId__c": aid,
                "AccountNumber": atlas_customer_id(pools, cid),
            }
        )
        if spec["code"].startswith("PO-POST") or spec["code"].startswith("PO-BIZ"):
            term = 12 if spec["price"] < 500 else 24
            contracts.append(
                {
                    "Id": f"800{i:012d}",
                    "AccountId": _account_id_for_index(i),
                    "Status": "Activated",
                    "StartDate": pools.date_str(800, 200),
                    "EndDate": pools.date_str(400, 0),
                    "ContractTerm": term,
                    "AccountNumber": atlas_customer_id(pools, cid),
                }
            )

    extra_n = 0
    while len(assets) < target:
        i = extra_n % n_cust
        cid = customers[i]
        parent = plan_asset_by_cust[cid]
        roll = extra_n % 10
        if roll < 4:
            code = ADDON_CODES[extra_n % len(ADDON_CODES)]
            serial = None
            inst = None
        elif roll < 7:
            code = VAS_CODES[extra_n % len(VAS_CODES)]
            serial = None
            inst = None
        else:
            code = DEVICE_CODES[extra_n % len(DEVICE_CODES)]
            serial = f"35{1000000000000 + extra_n}"  # IMEI-like
            inst = extra_n % 24
        st = statuses[extra_n % len(statuses)]
        aid = add_asset(cid=cid, idx=i, code=code, parent_id=parent, serial=serial, instalments=inst, status=st)
        if serial:
            add_attr(aid, "IMEI", serial)
        extra_n += 1

    # Trace Faisal line: force Postpaid 299 + StreamPlus + iPhone on C-100245 thread
    trace = trace_customer_internal(pools)
    trace_aid = plan_asset_by_cust.get(trace)
    if trace_aid:
        for a in assets:
            if a["Id"] == trace_aid:
                a["Name"] = "Postpaid 299"
                a["ProductCode"] = "PO-POST-299"
                a["Product2Id"] = _product2_id("PO-POST-299")
                a["Status"] = "Purchased"
                a["Instalments_Left__c"] = 2
                break

    csv_header = (
        "Id,AccountNumber,ProductCode,Name,Status,InstallDate,SerialNumber,Instalments_Left__c,ParentId"
    )
    lines = [csv_header]
    for a in assets:
        lines.append(
            f"{a['Id']},{a['AccountNumber']},{a['ProductCode']},{a['Name']},{a['Status']},"
            f"{a['InstallDate']},{a.get('SerialNumber') or ''},{a.get('Instalments_Left__c') if a.get('Instalments_Left__c') is not None else ''},"
            f"{a.get('ParentId') or ''}"
        )

    tables = {
        "Asset": assets,
        "AssetRelationship": rels,
        "Contract": contracts,
        "vlocity_cmt__Subscription__c": subs,
        "vlocity_cmt__AttributeAssignment__c": attrs,
    }
    files = [
        {
            "system_key": SUBS_SYSTEM,
            "name": "installed_base_extract.csv",
            "path": "incoming/bss/subscriptions/installed_base_extract.csv",
            "content": "\n".join(lines) + "\n",
        }
    ]
    trace_c = atlas_customer_id(pools, trace)
    streams = {
        "crm.asset.updated": [
            {
                "ts": datetime.now(timezone.utc).isoformat(),
                "key": trace_c,
                "v": {
                    "Id": trace_aid,
                    "AccountNumber": trace_c,
                    "ProductCode": "PO-POST-299",
                    "Status": "Purchased",
                },
            }
        ]
    }
    return {"tables": tables, "files": files, "streams": streams}


def apply_sobject_family(
    system_key: str,
    pools: TelcoPools,
    *,
    dfilter: set[str],
    tables: dict[str, list[dict]],
    table_sources: dict[str, str],
    files: list[dict],
    streams: dict[str, list[dict]],
    stream_sources: dict[str, str],
    products: list[Any] | None = None,
) -> bool:
    """Fill tables/files/streams for CRM or catalog. Returns True if handled."""
    if system_key == CRM_SYSTEM:
        bundle = build_crm_sobjects(pools)
    elif system_key == CATALOG_SYSTEM:
        bundle = build_catalog_epc(pools, products)
    elif system_key == SUBS_SYSTEM:
        bundle = build_subscription_sobjects(pools)
    else:
        return False
    if "Table" in dfilter:
        for tname, rows in (bundle.get("tables") or {}).items():
            tables[tname] = rows
            table_sources[tname] = system_key
    if "File" in dfilter:
        files.extend(bundle.get("files") or [])
    if "Stream" in dfilter:
        for topic, events in (bundle.get("streams") or {}).items():
            streams[topic] = events
            stream_sources[topic] = system_key
    return True
