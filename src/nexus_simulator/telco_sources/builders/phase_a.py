"""Phase A builders — trace-correlated systems from Telco-Data samples."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from nexus_simulator.plugins.telco_seed_pools import TelcoPools
from nexus_simulator.telco_sources.identity import (
    atlas_cell_name,
    atlas_customer_id,
    atlas_enb,
    atlas_imsi,
    atlas_msisdn,
    trace_customer_internal,
)
from nexus_simulator.telco_sources.models import Artifact, TelcoProductOffer, TelcoSourceProfile


def _product_rows(profile: TelcoSourceProfile) -> list[list]:
    rows = []
    for p in profile.products or []:
        rows.append(
            [
                p.offer_id,
                p.name,
                p.offer_type,
                f"{p.price_sar:.2f}",
                p.recurrence,
                str(p.data_gb) if p.data_gb is not None else "—",
                "unlimited" if p.offer_type == "plan" else "—",
                "Launched",
            ]
        )
    if not rows:
        rows.append(["PO-POST-299", "Postpaid 299", "plan", "299.00", "monthly", "25", "unlimited on-net", "Launched"])
    return rows


def _artifacts_from_sobject_bundle(system_key: str, layer: str, bundle: dict) -> List[Artifact]:
    out: List[Artifact] = []
    for tname, rows in (bundle.get("tables") or {}).items():
        if not rows:
            continue
        cols = list(rows[0].keys())
        matrix = [[r.get(c) for c in cols] for r in rows]
        out.append(
            Artifact(
                system_key,
                layer,  # type: ignore[arg-type]
                "Table",
                tname,
                table_name=tname,
                columns=cols,
                rows=matrix,
            )
        )
    for f in bundle.get("files") or []:
        out.append(
            Artifact(
                system_key,
                layer,  # type: ignore[arg-type]
                "File",
                str(f.get("name") or "extract"),
                mime="text/csv" if str(f.get("name") or "").endswith(".csv") else "application/json",
                content=str(f.get("content") or ""),
                file_path=str(f.get("path") or ""),
            )
        )
    for topic, events in (bundle.get("streams") or {}).items():
        out.append(
            Artifact(
                system_key,
                layer,  # type: ignore[arg-type]
                "Stream",
                topic,
                stream_topic=topic,
                stream_events=list(events),
            )
        )
    return out


def build_crm(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    from nexus_simulator.telco_backbone.bss_sobjects import build_crm_sobjects

    return _artifacts_from_sobject_bundle("CRM / customer master", "BSS", build_crm_sobjects(pools))


def build_product_catalog(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    from nexus_simulator.telco_backbone.bss_sobjects import build_catalog_epc

    return _artifacts_from_sobject_bundle("Product catalog", "BSS", build_catalog_epc(pools, profile.products))


def build_subscriptions(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    from nexus_simulator.telco_backbone.bss_sobjects import build_subscription_sobjects

    return _artifacts_from_sobject_bundle(
        "Subscriptions / installed base", "BSS", build_subscription_sobjects(pools)
    )


def build_ocs(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace = trace_customer_internal(pools)
    msisdn = atlas_msisdn(pools, trace)
    content = (
        "EVENT_ID|MSISDN|SERVICE|RATING_GROUP|START_TIME|DURATION_S|VOLUME_KB|CHARGE_SAR|BALANCE_AFTER|BUCKET\n"
        f"E8812340001|{msisdn}|DATA|100|20261105140212|900|184320|0.00|3.21GB|PO-POST-299 data\n"
    )
    return [
        Artifact(
            "Online charging (OCS / CCS / CHF)",
            "BSS",
            "File",
            "CBS_EDR_RATED.csv",
            mime="text/csv",
            content=content,
            file_path="incoming/bss/ocs/CBS_EDR_RATED.csv",
        ),
        Artifact(
            "Online charging (OCS / CCS / CHF)",
            "BSS",
            "Stream",
            "ocs.balance.notifications",
            stream_topic="ocs.balance.notifications",
            stream_events=[
                {
                    "ts": datetime.now(timezone.utc).isoformat(),
                    "key": msisdn,
                    "v": {"event": "FUP_LIMIT_HIT", "bucket": "data", "action": "throttle_1mbps"},
                }
            ],
        ),
    ]


def build_mediation(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace = trace_customer_internal(pools)
    imsi = atlas_imsi(pools, trace)
    msisdn = atlas_msisdn(pools, trace)
    home = pools.home_cell_by_customer[trace]
    cell = atlas_cell_name(pools, home, trace=True)
    enb = atlas_enb(cell)
    content = (
        "record_id,source_node,record_type,imsi,msisdn,start_time,duration_s,uplink_bytes,downlink_bytes,rat,ecgi,apn\n"
        f"MD-00451-001,PGW01,PGW-CDR,{imsi},{msisdn},2026-11-05T14:00:12+03:00,900,8123456,180112334,EUTRAN,001-01-{enb[3:]}-1,internet.nimbus\n"
    )
    return [
        Artifact(
            "Mediation",
            "BSS",
            "File",
            "MED_USAGE_NORMALISED.csv",
            mime="text/csv",
            content=content,
            file_path="incoming/mediation/MED_USAGE_NORMALISED.csv",
        ),
        Artifact(
            "Mediation",
            "BSS",
            "Stream",
            "mediation.usage.normalised",
            stream_topic="mediation.usage.normalised",
            stream_events=[
                {
                    "ts": datetime.now(timezone.utc).isoformat(),
                    "key": imsi,
                    "v": {"record_type": "PGW-CDR", "msisdn": msisdn, "ecgi": f"001-01-{enb[3:]}-1"},
                }
            ],
        ),
    ]


def build_care(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace_c = atlas_customer_id(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "Customer care / complaints",
            "BSS",
            "Table",
            "CARE.TICKET",
            table_name="CARE.COMPLAINT",
            columns=["TICKET_ID", "CUSTOMER_ID", "REASON", "STATUS", "CONTACTS_30D"],
            rows=[["CS-240983", trace_c, "network_quality", "open", "3"]],
        ),
    ]


def build_order_management(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace_c = atlas_customer_id(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "Order management",
            "BSS",
            "Table",
            "OM.PRODUCT_ORDER",
            table_name="OM.PRODUCT_ORDER",
            columns=["ORDER_ID", "CUSTOMER_ID", "CHANNEL", "STATUS", "SUBMITTED_AT", "COMPLETED_AT"],
            rows=[["ORD-77821", trace_c, "retail_app", "inProgress", pools.date_str(5, 0), ""]],
        ),
        Artifact(
            "Order management",
            "BSS",
            "Table",
            "OM.ORDER_ITEM",
            table_name="OM.ORDER_ITEM",
            columns=["ORDER_ID", "LINE_ID", "ACTION", "OFFER_ID", "MSISDN"],
            rows=[["ORD-77821", "LI-1", "add", "PO-POST-299", atlas_msisdn(pools, trace_customer_internal(pools))]],
        ),
        Artifact(
            "Order management",
            "BSS",
            "Stream",
            "bss.productorder.events",
            stream_topic="bss.productorder.events",
            stream_events=[
                {
                    "ts": datetime.now(timezone.utc).isoformat(),
                    "key": "ORD-77821",
                    "v": {"event": "OrderStateChange", "status": "inProgress", "customerId": trace_c},
                }
            ],
        ),
    ]


def build_campaign_offers(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace_c = atlas_customer_id(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "Campaign / offers",
            "BSS",
            "Table",
            "MKT.CAMPAIGN_OFFER",
            table_name="MKT.CAMPAIGN_OFFER",
            columns=["OFFER_ID", "CUSTOMER_ID", "CAMPAIGN", "CHANNEL", "RESPONSE", "SENT_AT"],
            rows=[["OFR-4421", trace_c, "WINBACK_Q4", "sms", "ignored", pools.date_str(14, 7)]],
        ),
        Artifact(
            "Campaign / offers",
            "BSS",
            "File",
            "campaign_responses_daily.csv",
            mime="text/csv",
            content="customer_id,campaign,channel,response\n"
            f"{trace_c},WINBACK_Q4,sms,ignored\n",
            file_path="incoming/bss/campaign/campaign_responses_daily.csv",
        ),
    ]


def build_billing_invoicing(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace_c = atlas_customer_id(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "Billing / invoicing",
            "BSS",
            "Table",
            "BILL.INVOICE",
            table_name="BILL.INVOICE",
            columns=["INVOICE_ID", "CUSTOMER_ID", "CYCLE", "AMOUNT_SAR", "STATUS"],
            rows=[["INV-202611", trace_c, "2026-11", "312.40", "open"]],
        ),
        Artifact(
            "Billing / invoicing",
            "BSS",
            "File",
            "bill_image.xml",
            mime="application/xml",
            content=f"<Bill><Account>{trace_c}</Account><Total>312.40</Total></Bill>",
            file_path="incoming/bss/billing/bill_image.xml",
        ),
    ]


def build_payments_and_collections(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace_c = atlas_customer_id(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "Payments and collections",
            "BSS",
            "Table",
            "PAY.PAYMENT",
            table_name="PAY.PAYMENT",
            columns=["PAYMENT_ID", "CUSTOMER_ID", "AMOUNT_SAR", "RESULT", "DUNNING_STAGE"],
            rows=[["PAY-99102", trace_c, "312.40", "success", "none"]],
        ),
    ]


def build_cdp(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace_c = atlas_customer_id(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "Customer data platform / event hub",
            "BSS",
            "Table",
            "CDP.UNIFIED_PROFILE",
            table_name="CDP.UNIFIED_PROFILE",
            columns=["PROFILE_ID", "CUSTOMER_ID", "CONSENT_MARKETING", "ENGAGEMENT_SCORE"],
            rows=[["UP-55120", trace_c, "opt_in", "72"]],
        ),
        Artifact(
            "Customer data platform / event hub",
            "BSS",
            "Stream",
            "cdp.customer.events",
            stream_topic="cdp.customer.events",
            stream_events=[
                {
                    "ts": datetime.now(timezone.utc).isoformat(),
                    "key": trace_c,
                    "v": {"event": "page_view", "screen": "plan_compare"},
                }
            ],
        ),
        Artifact(
            "Customer data platform / event hub",
            "BSS",
            "File",
            "events_hourly.jsonl",
            mime="application/json",
            content='{"customerId": "' + trace_c + '", "event": "login"}\n',
            file_path="incoming/bss/cdp/events_hourly.jsonl",
        ),
    ]


def build_mnp_port_out(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace = trace_customer_internal(pools)
    msisdn = atlas_msisdn(pools, trace)
    return [
        Artifact(
            "MNP / port-out",
            "BSS",
            "File",
            "mnp_port_out_batch.csv",
            mime="text/csv",
            content=f"msisdn,donor,recipient,status,window_start\n{msisdn},NIMBUS,OTHER,pending,2026-11-10T08:00:00Z\n",
            file_path="incoming/bss/mnp/mnp_port_out_batch.csv",
        ),
    ]


def build_digital_app_web(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace_c = atlas_customer_id(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "Digital (app / web)",
            "BSS",
            "Stream",
            "digital.clickstream",
            stream_topic="digital.clickstream",
            stream_events=[
                {
                    "ts": datetime.now(timezone.utc).isoformat(),
                    "key": trace_c,
                    "v": {"sessionId": "sess-442", "screen": "cancel_line", "action": "view"},
                }
            ],
        ),
        Artifact(
            "Digital (app / web)",
            "BSS",
            "File",
            "app_sessions.json",
            mime="application/json",
            content='{"sessions": [{"customerId": "' + trace_c + '", "durationSec": 480}]}',
            file_path="incoming/bss/digital/app_sessions.json",
        ),
    ]


def build_enm_fm(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    cell = "RYD-0421-L18-1"
    return [
        Artifact(
            "Element manager: Fault (FM)",
            "OSS",
            "Stream",
            "oss.enm.fm.alarms",
            stream_topic="oss.enm.fm.alarms",
            stream_events=[
                {
                    "ts": "2026-11-05T13:42:07.000+03:00",
                    "key": "ALM-9930021",
                    "v": {
                        "notificationType": "notifyNewAlarm",
                        "objectInstance": f"MeContext=ENB104210,EUtranCellFDD={cell}",
                        "perceivedSeverity": "CRITICAL",
                    },
                }
            ],
        ),
        Artifact(
            "Element manager: Fault (FM)",
            "OSS",
            "API",
            "ALM-9930021",
            api_method="GET",
            api_path="/tmf-api/alarmManagement/v5/alarm/ALM-9930021",
            api_body={
                "id": "ALM-9930021",
                "@type": "Alarm",
                "perceivedSeverity": "critical",
                "alarmedObject": {"id": cell, "@referredType": "Resource"},
            },
        ),
    ]


def build_enm_pm(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    xml = """<?xml version="1.0" encoding="UTF-8"?>
<measCollecFile xmlns="http://www.3gpp.org/ftp/specs/archive/32_series/32.435#measCollec">
  <fileHeader fileFormatVersion="32.435 V10.0" vendorName="Ericsson">
    <fileSender localDn="SubNetwork=RYD,MeContext=ENB104210"/>
    <measCollec beginTime="2026-11-05T14:00:00+03:00"/>
  </fileHeader>
  <measData>
    <measValue measObjLdn="EUtranCellFDD=RYD-0421-L18-1">
      <r p="3">0</r><suspect>true</suspect>
    </measValue>
  </measData>
</measCollecFile>
"""
    return [
        Artifact(
            "Element manager: Performance (PM)",
            "OSS",
            "File",
            "A20261105_statsfile.xml",
            mime="application/xml",
            content=xml,
            file_path="incoming/pm/A20261105_statsfile.xml",
        ),
    ]


def build_kpi_warehouse(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    return [
        Artifact(
            "PM / statistics warehouse",
            "OSS",
            "Table",
            "DC_E_ERBS_EUTRANCELLFDD_DAY",
            table_name="DC_E_ERBS_EUTRANCELLFDD_DAY",
            columns=["DATE_ID", "ERBS", "EUTRANCELLFDD", "AVAILABILITY_PCT", "RRC_SR_PCT", "ERAB_DROP_PCT", "DL_THP_MBPS", "PRB_UTIL_DL_PCT"],
            rows=[["2026-11-04", "ENB104210", "RYD-0421-L18-1", "71.4", "96.2", "2.81", "9.4", "91"]],
        ),
    ]


def build_remedy(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    return [
        Artifact(
            "Trouble tickets (network)",
            "OSS",
            "Table",
            "HPD:Help Desk",
            table_name="HPD_Help_Desk",
            columns=["INCIDENT_NUMBER", "SUMMARY", "PRIORITY", "STATUS", "CI", "REPORTED_DATE", "RESOLVED_DATE", "MTTR_H"],
            rows=[["INC000012345", "RYD-0421 site down, MW link", "High", "Resolved", "ENB104210", "2026-11-05 13:45", "2026-11-05 15:12", "1.5"]],
        ),
    ]


def build_inventory(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    cell = "RYD-0421-L18-1"
    return [
        Artifact(
            "Planning / cell inventory",
            "OSS",
            "Table",
            "INV.CELL",
            table_name="INV.CELL",
            columns=["CELL_ID", "SITE_ID", "TECHNOLOGY", "BAND", "AZIMUTH", "ELEC_TILT", "STATUS", "LAST_UPDATED"],
            rows=[[cell, "RYD-0421", "LTE", "1800", "30", "4", "in-service", "2026-10-27"]],
        ),
        Artifact(
            "Planning / cell inventory",
            "OSS",
            "API",
            cell,
            api_method="GET",
            api_path=f"/tmf-api/resourceInventoryManagement/v5/resource/{cell}",
            api_body={"id": cell, "@type": "LogicalResource", "resourceStatus": "available", "operationalState": "disable"},
        ),
    ]


def build_pgw(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    trace = trace_customer_internal(pools)
    imsi = atlas_imsi(pools, trace)
    msisdn = atlas_msisdn(pools, trace)
    cdr = f"""-- PGW-CDR decoded
pGWRecord {{
  servedIMSI {imsi}
  servedMSISDN {msisdn}
  userLocationInformation ECGI 001-01-104210-1
  duration 900
}}
"""
    return [
        Artifact(
            "Packet gateway (SGW / PGW / SMF / UPF)",
            "NSS",
            "File",
            "PGW01_decoded.txt",
            mime="text/plain",
            content=cdr,
            file_path="incoming/cdr/PGW01_decoded.txt",
        ),
    ]


def build_mme(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    imsi = atlas_imsi(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "MME / AMF (mobility)",
            "NSS",
            "Stream",
            "mme.ebm.events",
            stream_topic="mme.ebm.events",
            stream_events=[
                {
                    "ts": "2026-11-05T13:42:15.210+03:00",
                    "key": imsi,
                    "v": {"event": "L_SERVICE_REQUEST", "result": "REJECT", "cause": "eNB_NOT_AVAILABLE"},
                }
            ],
        ),
    ]


def build_pcf(pools: TelcoPools, profile: TelcoSourceProfile) -> List[Artifact]:
    msisdn = atlas_msisdn(pools, trace_customer_internal(pools))
    return [
        Artifact(
            "PCRF / PCF (policy)",
            "NSS",
            "File",
            "PCF_POLICY_EVENTS.csv",
            mime="text/csv",
            content=f"event_time,msisdn,event,action\n2026-11-05T14:31:03+03:00,{msisdn},QUOTA_THRESHOLD,THROTTLE\n",
            file_path="incoming/nss/pcf/PCF_POLICY_EVENTS.csv",
        ),
    ]


PHASE_A_BUILDERS = {
    "CRM / customer master": build_crm,
    "Product catalog": build_product_catalog,
    "Subscriptions / installed base": build_subscriptions,
    "Order management": build_order_management,
    "Online charging (OCS / CCS / CHF)": build_ocs,
    "Mediation": build_mediation,
    "Billing / invoicing": build_billing_invoicing,
    "Payments and collections": build_payments_and_collections,
    "Customer care / complaints": build_care,
    "Campaign / offers": build_campaign_offers,
    "Customer data platform / event hub": build_cdp,
    "MNP / port-out": build_mnp_port_out,
    "Digital (app / web)": build_digital_app_web,
    "Element manager: Fault (FM)": build_enm_fm,
    "Element manager: Performance (PM)": build_enm_pm,
    "PM / statistics warehouse": build_kpi_warehouse,
    "Trouble tickets (network)": build_remedy,
    "Planning / cell inventory": build_inventory,
    "Packet gateway (SGW / PGW / SMF / UPF)": build_pgw,
    "MME / AMF (mobility)": build_mme,
    "PCRF / PCF (policy)": build_pcf,
}
