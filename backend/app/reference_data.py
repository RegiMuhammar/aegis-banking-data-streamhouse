"""Loads industry-standard banking reference data (ISO 18245 MCC, ISO 4217, ISO 7812 BINs, Geo)."""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from .config import get_settings


class BankingReferenceData:
    def __init__(self) -> None:
        ref_dir = get_settings().reference_dir

        mcc_payload = json.loads((ref_dir / "mcc_codes_iso18245.json").read_text(encoding="utf-8"))
        self.all_mccs: list[dict[str, Any]] = mcc_payload["codes"]
        self.curated_mccs: list[dict[str, Any]] = [
            c for c in self.all_mccs if c.get("is_curated_banking")
        ]
        self.high_risk_mccs: list[dict[str, Any]] = [
            c for c in self.all_mccs if c.get("risk_tier") == "HIGH"
        ]
        self.mcc_by_code: dict[str, dict[str, Any]] = {c["mcc"]: c for c in self.all_mccs}

        curr_payload = json.loads((ref_dir / "currencies_iso4217.json").read_text(encoding="utf-8"))
        self.currencies: list[dict[str, Any]] = curr_payload["currencies"]
        self.fx_to_idr: dict[str, float] = {
            c["code"]: float(c["fx_to_idr"]) for c in self.currencies
        }

        cities_payload = json.loads((ref_dir / "cities_geo.json").read_text(encoding="utf-8"))
        self.cities: list[dict[str, Any]] = cities_payload["cities"]
        self.domestic_cities: list[dict[str, Any]] = [
            c for c in self.cities if c["hub_type"] == "DOMESTIC"
        ]
        self.international_cities: list[dict[str, Any]] = [
            c for c in self.cities if c["hub_type"] == "INTERNATIONAL"
        ]
        self.city_by_name: dict[str, dict[str, Any]] = {c["city"]: c for c in self.cities}

        bins_payload = json.loads((ref_dir / "card_bins.json").read_text(encoding="utf-8"))
        self.bins: list[dict[str, Any]] = bins_payload["bins"]

    def to_idr(self, amount: float, currency: str) -> float:
        rate = self.fx_to_idr.get(currency.upper(), 1.0)
        return round(amount * rate, 2)


@lru_cache(maxsize=1)
def get_reference_data() -> BankingReferenceData:
    return BankingReferenceData()
