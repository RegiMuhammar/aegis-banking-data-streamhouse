# Optional External Datasets (Kaggle Replay Adapter)

This project works **100% out-of-the-box** using industry-standard banking reference data in `data/reference/` (ISO 18245 MCC codes, ISO 4217 currencies, real geo-coordinates, and ISO 7812 BIN prefixes).

If you optionally want to replay external historical datasets from Kaggle (which require your own Kaggle account login):
1. Download **PaySim** (`PS_20174392719_1491204439457_log.csv`) or **Sparkov Credit Card Fraud** (`fraudTest.csv`).
2. Place the `.csv` file in this `data/external/` directory (gitignored).
3. The backend replay adapter can stream rows from this folder directly into Redpanda.
