# Photocard Shop Manager — Product Requirements

Status: draft for owner review, 2026-12-29.

## Purpose

A private, single-owner application for running an official K-pop photocard resale business, starting with NCT. It covers the workflow:

Market research → Sourcing → Purchase → Inventory → Listing → Sales → Profit analysis

It is separate from the Collection Archive application: its own repository, database, deployment and data.

## User

One owner. No public registration, no customer accounts, no roles. Outside production, the login page can create that first owner; in production only the command line can.

## Goals

1. Decide whether a card is worth buying, using a Rp14,000 minimum net profit.
2. Know the true cost (HPP) of every physical card.
3. Track each card as a unique item with SKU, condition and front/back photos.
4. Report actual net profit and ROI that do not change after the fact.
5. See inventory value (at HPP), aging and performance.

## Out of scope

Storefront, marketplace, multi-vendor, multi-tenant, payment gateway, scraping, multi-item orders, full accounting ledger, partial refunds (MVP).

## Modules

| Module | Contents | Phase |
|---|---|---|
| Auth | Login, logout, sessions, first-owner script | 0 |
| Catalog | Members, units, eras, card variants, reference image | 1 |
| Sourcing Research | Candidates, calculator, recommendation, override, history | 1 |
| Market Research | Manual observations (history chart in phase 3) | 1 / 3 |
| Purchases | Multi-card purchases, cost allocation, receiving | 1 |
| Inventory | Grid/table, detail, images, filters, CSV | 1 |
| Dashboard | Stock counts, value, spending, recent activity | 1, extended in 2 |
| Settings | Thresholds and upload limit (1); fee presets (2) | 1 / 2 |
| Sales & Orders | One card per order, completion snapshots, payout | 2 |
| Finance | Expenses, finance dashboard, aging | 2 |
| Analytics | Profit, ROI, sell-through, conversion | 3 |

Field lists and workflows are as given in the project specification. Calculation and state rules are in [BUSINESS_RULES.md](BUSINESS_RULES.md).

## Acceptance (initial business use)

- Owner can log in; business data and images are unreachable without a session.
- Card variants and manual market observations can be managed.
- The calculator applies the Rp14,000 net profit threshold.
- A purchase with several cards allocates shared costs that sum exactly.
- Receiving creates one inventory item per card, never duplicates.
- Front and back images upload; inventory status is manageable.
- An order holds exactly one card; completion stores net profit and ROI.
- Completed figures never change when settings or inventory change.
- Inventory value uses HPP; CSV exports work.
- Backup and restore are documented and have been run successfully.
- Unit, service and end-to-end tests pass; the Docker production stack runs.
