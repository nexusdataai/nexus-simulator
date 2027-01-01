"""Practice product dictionary for Nimbus / Communications Cloud.

Shapes match the Telco AI Backbone lab (FDE `/lab-data/telco-backbone`):
Postpaid 299, Prepaid Shabab, Business 799, StreamPlus, plus typical GCC
mobile plans, OTT VAS, and handsets used as Asset / Product2 rows.
"""

from __future__ import annotations

from typing import Any

# Family: Plan | AddOn | Device | VAS
PRODUCT_DICTIONARY: list[dict[str, Any]] = [
    {"code": "PO-POST-299", "name": "Postpaid 299", "family": "Plan", "price": 299.0, "data_gb": 25.0, "type": "plan"},
    {"code": "PO-POST-399", "name": "Postpaid 399", "family": "Plan", "price": 399.0, "data_gb": 40.0, "type": "plan"},
    {"code": "PO-POST-499", "name": "Postpaid 499", "family": "Plan", "price": 499.0, "data_gb": 60.0, "type": "plan"},
    {"code": "PO-POST-999", "name": "Postpaid 999", "family": "Plan", "price": 999.0, "data_gb": 150.0, "type": "plan"},
    {"code": "PO-BIZ-799", "name": "Business 799", "family": "Plan", "price": 799.0, "data_gb": 80.0, "type": "plan"},
    {"code": "PO-PRE-199", "name": "Prepaid 199", "family": "Plan", "price": 199.0, "data_gb": 1.5, "type": "plan"},
    {"code": "PO-PRE-SHABAB", "name": "Prepaid Shabab", "family": "Plan", "price": 99.0, "data_gb": 5.0, "type": "plan"},
    {"code": "PO-PRE-299", "name": "Prepaid 299", "family": "Plan", "price": 299.0, "data_gb": 2.0, "type": "plan"},
    {"code": "PO-ADD-STREAMPLUS", "name": "StreamPlus VIP add-on", "family": "AddOn", "price": 30.0, "data_gb": None, "type": "add-on"},
    {"code": "PO-ADD-5G", "name": "5G Boost", "family": "AddOn", "price": 29.0, "data_gb": 5.0, "type": "add-on"},
    {"code": "PO-ADD-INT", "name": "International 100 min", "family": "AddOn", "price": 49.0, "data_gb": None, "type": "add-on"},
    {"code": "PO-ADD-FAMILY", "name": "Family Add-on", "family": "AddOn", "price": 39.0, "data_gb": 10.0, "type": "add-on"},
    {"code": "PO-VAS-NFLX", "name": "Netflix Mobile", "family": "VAS", "price": 32.0, "data_gb": None, "type": "vas"},
    {"code": "PO-VAS-SPOT", "name": "Spotify Premium", "family": "VAS", "price": 19.0, "data_gb": None, "type": "vas"},
    {"code": "PO-VAS-DSNY", "name": "Disney+", "family": "VAS", "price": 25.0, "data_gb": None, "type": "vas"},
    {"code": "PO-VAS-PRIME", "name": "Amazon Prime Video", "family": "VAS", "price": 22.0, "data_gb": None, "type": "vas"},
    {"code": "PO-DEV-IP15", "name": "iPhone 15 128GB", "family": "Device", "price": 2899.0, "data_gb": None, "type": "device"},
    {"code": "PO-DEV-S24", "name": "Samsung Galaxy S24", "family": "Device", "price": 2499.0, "data_gb": None, "type": "device"},
    {"code": "PO-DEV-A35", "name": "Samsung Galaxy A35", "family": "Device", "price": 1199.0, "data_gb": None, "type": "device"},
    {"code": "PO-DEV-REDMI", "name": "Redmi Note 13", "family": "Device", "price": 799.0, "data_gb": None, "type": "device"},
]

PLAN_NAME_TO_CODE = {
    "Prepaid 199": "PO-PRE-199",
    "Prepaid 299": "PO-PRE-299",
    "Postpaid 399": "PO-POST-399",
    "Postpaid 499": "PO-POST-499",
    "Postpaid 999": "PO-POST-999",
    "Postpaid 299": "PO-POST-299",
    "Prepaid Shabab": "PO-PRE-SHABAB",
    "Business 799": "PO-BIZ-799",
}

ADDON_CODES = [p["code"] for p in PRODUCT_DICTIONARY if p["family"] == "AddOn"]
VAS_CODES = [p["code"] for p in PRODUCT_DICTIONARY if p["family"] == "VAS"]
DEVICE_CODES = [p["code"] for p in PRODUCT_DICTIONARY if p["family"] == "Device"]
PLAN_CODES = [p["code"] for p in PRODUCT_DICTIONARY if p["family"] == "Plan"]

BY_CODE = {p["code"]: p for p in PRODUCT_DICTIONARY}


def dict_as_offers() -> list[Any]:
    from nexus_simulator.telco_sources.models import TelcoProductOffer

    out: list[TelcoProductOffer] = []
    for p in PRODUCT_DICTIONARY:
        out.append(
            TelcoProductOffer(
                offer_id=p["code"],
                name=p["name"],
                offer_type=p["type"],
                price_sar=float(p["price"]),
                data_gb=p.get("data_gb"),
                linked_systems=["Product catalog", "Subscriptions / installed base"],
            )
        )
    return out
