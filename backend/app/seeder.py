"""Core Banking PostgreSQL OLTP Seeder using real ISO 18245 MCC, ISO 7812 BINs & real Geo coordinates."""

from __future__ import annotations

import random
import uuid
from typing import Any

from faker import Faker

from .db import get_pg_conn, get_table_counts, truncate_corebanking
from .reference_data import get_reference_data

MERCHANT_BRAND_TEMPLATES: dict[str, list[str]] = {
    "5411": ["SuperIndo", "GrandLucky Market", "Ranch Market", "Indomaret Point", "Alfamidi"],
    "5812": ["Sate Khas Senayan", "Social House Bistro", "Union Brasserie", "Plataran Dining", "Haidilao"],
    "5814": ["Kopi Kenangan", "Fore Coffee", "Starbucks Reserve", "Janji Jiwa", "Tuku Coffee"],
    "5541": ["Shell Station", "Pertamina SPBU", "BP-AKR Fuel"],
    "5912": ["Guardian Pharmacy", "Century Healthcare", "Kimia Farma"],
    "5311": ["Sogo Dept Store", "Seibu Grand", "Central Plaza"],
    "5732": ["iBox Authorized", "Erafone Megastore", "Digimap Electronics"],
    "4511": ["Garuda Indonesia", "Singapore Airlines", "ANA Airways"],
    "7011": ["Hotel Mulia", "Marina Bay Sands", "The Ritz-Carlton", "Ayana Resort"],
    "5944": ["Frank & Co Jewelry", "Tiffany & Co", "Mondial Jeweler"],
    "4829": ["FastRemit Wire Transfer", "GlobalCash Express"],
    "6051": ["Offshore Crypto OTC Desk", "Apex Quasi-Cash Exchange"],
    "7995": ["LuckyStar Offshore Casino", "RoyalBet International"],
    "5933": ["Metro Express Pawnshop"],
}

KYC_CONFIG = {
    "BASIC": {"avg_range": (150_000, 600_000), "balance_range": (3_000_000, 18_000_000), "daily_limit": 10_000_000.0},
    "VERIFIED": {"avg_range": (500_000, 2_000_000), "balance_range": (15_000_000, 75_000_000), "daily_limit": 25_000_000.0},
    "PRIORITY": {"avg_range": (2_000_000, 8_000_000), "balance_range": (80_000_000, 450_000_000), "daily_limit": 100_000_000.0},
}


def seed_corebanking(
    num_customers: int = 50,
    num_merchants: int = 40,
    reset: bool = False,
    seed: int = 42,
) -> dict[str, Any]:
    """Populates PostgreSQL OLTP tables (automatically streamed by Debezium CDC to Redpanda)."""
    rng = random.Random(seed)
    fake = Faker("id_ID")
    Faker.seed(seed)
    ref = get_reference_data()

    if reset:
        truncate_corebanking()

    existing = get_table_counts()
    if not reset and existing["customers"] > 0:
        return {
            "status": "already_seeded",
            "counts": existing,
            "message": "Core banking tables already contain data. Pass reset=True to re-seed.",
        }

    customers_rows: list[tuple[Any, ...]] = []
    accounts_rows: list[tuple[Any, ...]] = []
    cards_rows: list[tuple[Any, ...]] = []
    merchants_rows: list[tuple[Any, ...]] = []

    # 1. Seed Customers, Accounts & Cards
    kyc_choices = ["BASIC", "VERIFIED", "VERIFIED", "VERIFIED", "PRIORITY"]
    for i in range(1, num_customers + 1):
        cust_id = f"cust_{i:04d}"
        acc_id = f"acc_{i:04d}"
        kyc_tier = rng.choice(kyc_choices)
        tier_cfg = KYC_CONFIG[kyc_tier]
        city_info = rng.choice(ref.domestic_cities)

        full_name = fake.name()
        email_slug = full_name.lower().replace(" ", ".").replace(",", "").replace("'", "")
        email = f"{email_slug}.{i}@aegisbank.id"
        phone = f"+6281{rng.randint(10000000, 99999999)}"
        avg_tx = round(rng.uniform(*tier_cfg["avg_range"]), -3)
        balance = round(rng.uniform(*tier_cfg["balance_range"]), -4)
        daily_limit = tier_cfg["daily_limit"]
        acc_number = f"8801{i:04d}{rng.randint(1000, 9999)}"

        customers_rows.append(
            (
                cust_id,
                full_name,
                email,
                phone,
                kyc_tier,
                city_info["city"],
                city_info["country"],
                city_info["lat"],
                city_info["lon"],
                avg_tx,
                "LOW",
            )
        )

        # Keep first 95% ACTIVE; seed a couple suspended accounts for immediate demos
        acc_status = "SUSPENDED" if i == num_customers else "ACTIVE"
        accounts_rows.append(
            (acc_id, cust_id, acc_number, "IDR", balance, daily_limit, acc_status)
        )

        # Issue 1-2 cards per account (using ISO 7812 BIN prefixes)
        num_cards = 2 if (kyc_tier == "PRIORITY" or i % 3 == 0) else 1
        for c_idx in range(1, num_cards + 1):
            card_id = f"card_{i:04d}_{c_idx}"
            bin_info = rng.choice(ref.bins)
            last4 = f"{rng.randint(1000, 9999)}"
            masked = f"{bin_info['bin']}******{last4}"
            # Pre-seed 2 compromised cards (FROZEN / STOLEN) for instant CDC demos
            if i == num_customers - 1 and c_idx == 1:
                c_status = "FROZEN"
            elif i == num_customers - 2 and c_idx == 1:
                c_status = "STOLEN"
            else:
                c_status = "ACTIVE"

            cards_rows.append(
                (card_id, acc_id, masked, bin_info["network"], bin_info["card_type"], c_status)
            )

    # 2. Seed Merchants (Domestic Indonesian + International Hubs + High-Risk / Blacklisted)
    curated_standard = [m for m in ref.curated_mccs if m["risk_tier"] == "STANDARD"]
    curated_high = [m for m in ref.curated_mccs if m["risk_tier"] == "HIGH"]

    # Always guarantee dedicated international merchants for Impossible Travel demos
    idx = 1
    for intl_city in ref.international_cities:
        mcc = rng.choice(curated_standard)
        brands = MERCHANT_BRAND_TEMPLATES.get(mcc["mcc"], ["Global Retail Hub"])
        m_name = f"{rng.choice(brands)} {intl_city['city']}"
        merchants_rows.append(
            (
                f"mch_{idx:04d}",
                m_name,
                mcc["mcc"],
                mcc["description"],
                mcc["risk_tier"],
                intl_city["city"],
                intl_city["country"],
                intl_city["lat"],
                intl_city["lon"],
                False,
            )
        )
        idx += 1

    # Always guarantee 3 high-risk / blacklisted merchants for Compromised Entity demos
    for hr_i in range(3):
        mcc = curated_high[hr_i % len(curated_high)]
        brands = MERCHANT_BRAND_TEMPLATES.get(mcc["mcc"], ["Offshore High-Risk Entity"])
        city_info = ref.international_cities[hr_i % len(ref.international_cities)]
        merchants_rows.append(
            (
                f"mch_{idx:04d}",
                f"{brands[hr_i % len(brands)]} #{hr_i + 1}",
                mcc["mcc"],
                mcc["description"],
                "HIGH",
                city_info["city"],
                city_info["country"],
                city_info["lat"],
                city_info["lon"],
                True,  # Pre-blacklisted!
            )
        )
        idx += 1

    # Remaining domestic Indonesian merchants
    while idx <= num_merchants:
        mcc = rng.choice(curated_standard if idx % 6 != 0 else curated_high)
        city_info = rng.choice(ref.domestic_cities)
        brands = MERCHANT_BRAND_TEMPLATES.get(mcc["mcc"], [mcc["description"].split(",")[0]])
        # Slight realistic jitter (~1-3 km inside the city)
        lat = round(city_info["lat"] + rng.uniform(-0.02, 0.02), 6)
        lon = round(city_info["lon"] + rng.uniform(-0.02, 0.02), 6)
        merchants_rows.append(
            (
                f"mch_{idx:04d}",
                f"{rng.choice(brands)} - {city_info['city']} {idx}",
                mcc["mcc"],
                mcc["description"],
                mcc["risk_tier"],
                city_info["city"],
                city_info["country"],
                lat,
                lon,
                False,
            )
        )
        idx += 1

    with get_pg_conn() as conn, conn.cursor() as cur:
        cur.executemany(
            """
            INSERT INTO customers (
                customer_id, full_name, email, phone, kyc_tier,
                home_city, home_country, home_lat, home_lon, avg_tx_amount_30d, risk_status
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (customer_id) DO NOTHING
            """,
            customers_rows,
        )
        cur.executemany(
            """
            INSERT INTO accounts (
                account_id, customer_id, account_number, currency, balance, daily_limit, status
            ) VALUES (%s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (account_id) DO NOTHING
            """,
            accounts_rows,
        )
        cur.executemany(
            """
            INSERT INTO cards (
                card_id, account_id, card_number_masked, card_network, card_type, status
            ) VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT (card_id) DO NOTHING
            """,
            cards_rows,
        )
        cur.executemany(
            """
            INSERT INTO merchants (
                merchant_id, merchant_name, mcc_code, mcc_description, mcc_risk_tier,
                city, country, lat, lon, is_blacklisted
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (merchant_id) DO NOTHING
            """,
            merchants_rows,
        )
        conn.commit()

    return {
        "status": "seeded",
        "counts": get_table_counts(),
        "run_id": uuid.uuid4().hex[:8],
    }


if __name__ == "__main__":
    result = seed_corebanking(num_customers=50, num_merchants=40, reset=True)
    print("Core Banking OLTP Seed Result:", result)
