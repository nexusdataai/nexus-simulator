"""Salesforce-shaped CRM and Product Catalog tables."""

from __future__ import annotations

import pytest

from nexus_simulator.config import BSSPluginConfig, SimulatorConfig
from nexus_simulator.factory import build_simulator
from nexus_simulator.plugins.telco_seed_pools import clear_telco_pools_cache, get_telco_pools
from nexus_simulator.telco_backbone.bss_sobjects import (
    CATALOG_TABLE_NAMES,
    CRM_TABLE_NAMES,
    MIN_INSTALLED_ASSETS,
    SUBS_TABLE_NAMES,
    build_catalog_epc,
    build_crm_sobjects,
    build_subscription_sobjects,
)
from nexus_simulator.telco_sources.identity import atlas_customer_id, trace_customer_internal
from nexus_simulator.telco_backbone.generate import generate_layer_backbone


@pytest.fixture(autouse=True)
def _small_pools(monkeypatch):
    monkeypatch.setenv("TELCO_SUBSCRIBERS", "20")
    monkeypatch.setenv("TELCO_CELLS", "10")
    monkeypatch.setenv("TELCO_SEED", "11")
    clear_telco_pools_cache()
    yield
    clear_telco_pools_cache()


def test_crm_sobject_tables_and_trace_customer():
    pools = get_telco_pools()
    bundle = build_crm_sobjects(pools)
    assert set(bundle["tables"]) == set(CRM_TABLE_NAMES)
    trace = atlas_customer_id(pools, trace_customer_internal(pools))
    accounts = bundle["tables"]["Account"]
    assert len(accounts) >= 2000
    assert len(bundle["tables"]["Contact"]) >= 2000
    assert any(a.get("AccountNumber") == trace for a in accounts)
    assert any(a.get("Name") == "Faisal Al-Harbi" for a in accounts)
    assert any(c.get("FirstName") == "Faisal" for c in bundle["tables"]["Contact"])
    assert bundle["files"]
    assert "crm.account.updated" in bundle["streams"]


def test_catalog_epc_tables_include_offer_and_bundle():
    pools = get_telco_pools()
    bundle = build_catalog_epc(pools)
    assert set(bundle["tables"]) == set(CATALOG_TABLE_NAMES)
    codes = {p.get("ProductCode") for p in bundle["tables"]["Product2"]}
    assert len(bundle["tables"]["Product2"]) >= 2000
    assert any(str(c).startswith("PO-") for c in codes)
    assert bundle["tables"]["vlocity_cmt__ProductChildItem__c"]
    assert bundle["tables"]["vlocity_cmt__PriceListEntry__c"]
    assert bundle["tables"]["vlocity_cmt__Rule__c"]
    assert bundle["files"][0]["name"] == "catalog_snapshot.json"


def test_subscription_sobjects_volume_and_trace():
    pools = get_telco_pools()
    bundle = build_subscription_sobjects(pools)
    assert set(bundle["tables"]) == set(SUBS_TABLE_NAMES)
    assets = bundle["tables"]["Asset"]
    assert len(assets) >= MIN_INSTALLED_ASSETS
    trace = atlas_customer_id(pools, trace_customer_internal(pools))
    assert any(a.get("AccountNumber") == trace and a.get("ProductCode") == "PO-POST-299" for a in assets)
    assert any(a.get("ProductCode") == "PO-ADD-STREAMPLUS" for a in assets)
    assert bundle["tables"]["vlocity_cmt__AttributeAssignment__c"]
    assert bundle["tables"]["AssetRelationship"]
    assert bundle["files"][0]["name"] == "installed_base_extract.csv"


def test_generate_layer_assigns_system_key_not_ar_payment_on_crm():
    pools = get_telco_pools()
    crm = generate_layer_backbone("BSS", pools, systems={"CRM / customer master"})
    src = crm.get("table_sources") or {}
    assert "Account" in (crm.get("tables") or {})
    assert src.get("Account") == "CRM / customer master"
    assert "AR_PAYMENT" not in (crm.get("tables") or {})
    cat = generate_layer_backbone("BSS", pools, systems={"Product catalog"})
    assert "Product2" in (cat.get("tables") or {})
    assert "Account" not in (cat.get("tables") or {})
    assert "AR_PAYMENT" not in (cat.get("tables") or {})
    sub = generate_layer_backbone("BSS", pools, systems={"Subscriptions / installed base"})
    assert "Asset" in (sub.get("tables") or {})
    assert len(sub["tables"]["Asset"]) >= MIN_INSTALLED_ASSETS
    assert "AR_PAYMENT" not in (sub.get("tables") or {})
    assert "INV_SUBSCRIBER_PRODUCT" not in (sub.get("tables") or {})


@pytest.mark.asyncio
async def test_bss_generate_crm_summary_tables():
    sim = build_simulator(SimulatorConfig(bss=BSSPluginConfig()))
    svc = sim.bss
    pools = get_telco_pools()
    await svc.generate_backbone(
        pools=pools,
        include_legacy_tables=False,
        systems={"CRM / customer master"},
        system_deliveries={"CRM / customer master": {"Table", "File", "Stream"}},
    )
    summ = await svc.get_backbone_summary()
    names = {t.get("table") for t in summ.get("tables") or []}
    for n in CRM_TABLE_NAMES:
        assert n in names
    assert "AR_PAYMENT" not in names
    assert "Subscriber_Profile" not in names
