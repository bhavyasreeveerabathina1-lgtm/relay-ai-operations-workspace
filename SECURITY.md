# Security Policy

## Scope

This repository is a **prototype AI operations workspace** intended for local demonstration and portfolio review using **synthetic data only**.

Key design boundaries:

- AI-generated ticket replies, extracted fields, and sales follow-ups require human review before any external action.
- Model and provider credentials stay strictly on the server; never commit `.env` files, API keys, or real customer data.
- See [`docs/RELAY_OPERATIONS.md`](docs/RELAY_OPERATIONS.md) and [`docs/DEMO.md`](docs/DEMO.md) for route behavior and safe demo usage.

## Reporting Issues

If you discover a security concern in this codebase, please open a GitHub Security Advisory or an issue using **fabricated examples only**. Never include secrets, tokens, or real personal/customer records.
