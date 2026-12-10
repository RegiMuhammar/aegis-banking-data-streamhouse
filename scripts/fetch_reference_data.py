"""Download and enrich official ISO 18245 Merchant Category Codes (MCC)."""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

SOURCE_URL = "https://raw.githubusercontent.com/greggles/mcc-codes/main/mcc_codes.json"
OUT_PATH = Path(__file__).resolve().parent.parent / "data" / "reference" / "mcc_codes_iso18245.json"

# Banking industry high-risk MCCs (gambling, crypto/quasi-cash, wire transfers, pawn, adult)
HIGH_RISK_MCCS = {
    "4829",  # Money Transfer / Wire Transfer
    "5933",  # Pawn Shops
    "5967",  # Direct Marketing - Inbound Teleservices
    "6010",  # Financial Institutions - Manual Cash Disbursements
    "6011",  # Automated Cash Disbursements (ATM)
    "6051",  # Non-Financial Institutions - Foreign Currency / Crypto / Quasi-Cash
    "7800",  # Government-Owned Lotteries
    "7801",  # Government Licensed On-Line Casinos
    "7995",  # Betting / Casino Gambling
}

CURATED_BANKING_MCCS = {
    "5411", "5812", "5814", "5541", "5912", "5311", "5732", "4111", "4511",
    "7011", "5944", "5999", "4814", "4900", "5651", "5942", "7832", "8011",
    "4829", "6011", "6051", "7995", "5933",
}


def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    print(f"Fetching ISO 18245 MCC codes from {SOURCE_URL} ...")
    req = urllib.request.Request(SOURCE_URL, headers={"User-Agent": "aegis-streamhouse/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    records = []
    for item in raw:
        mcc = str(item.get("mcc", "")).strip()
        if not mcc:
            continue
        desc = (
            item.get("edited_description")
            or item.get("combined_description")
            or item.get("usda_description")
            or item.get("irs_description")
            or "General Merchant"
        )
        records.append(
            {
                "mcc": mcc,
                "description": desc,
                "risk_tier": "HIGH" if mcc in HIGH_RISK_MCCS else "STANDARD",
                "is_curated_banking": mcc in CURATED_BANKING_MCCS,
            }
        )

    payload = {
        "standard": "ISO 18245",
        "source": SOURCE_URL,
        "total_codes": len(records),
        "high_risk_count": sum(1 for r in records if r["risk_tier"] == "HIGH"),
        "codes": records,
    }
    OUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(
        f"Saved {payload['total_codes']} ISO 18245 MCC codes "
        f"({payload['high_risk_count']} high-risk) to {OUT_PATH}"
    )


if __name__ == "__main__":
    main()
