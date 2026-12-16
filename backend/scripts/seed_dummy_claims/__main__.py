"""Command line: ``python -m scripts.seed_dummy_claims`` from the backend folder."""

from __future__ import annotations

import argparse
import csv
import os
import sys
import time
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import httpx

from scripts.seed_dummy_claims.api import ApiError, ClaimDeskApi, OpsRow
from scripts.seed_dummy_claims.kit import DEFAULT_DATA_DIR, load_kit
from scripts.seed_dummy_claims.runner import SeedOptions, SeedReport, plan_dry_run, seed

IST = timezone(timedelta(hours=5, minutes=30), name="IST")
DEFAULT_BASE_URL = "http://localhost:8000"
DEFAULT_CREDENTIALS_FILE = Path(__file__).resolve().parents[2] / "var" / "dummy-accounts.csv"
DEFAULT_OPS_EMAIL = "ops@claimdesk.test"
OPS_PASSWORD_ENV = "CLAIMDESK_OPS_PASSWORD"
REQUEST_TIMEOUT_SECONDS = 30.0


def _positive(text: str) -> int:
    value = int(text)
    if value < 1:
        raise argparse.ArgumentTypeError("must be at least 1")
    return value


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="python -m scripts.seed_dummy_claims",
        description=(
            "Create dummy customer accounts on free kit policies and file dummy claims "
            "from them, spread across the triage rules R1 to R8. Synthetic data only."
        ),
    )
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL, help="backend address")
    parser.add_argument("--accounts", type=_positive, default=8, help="accounts to create")
    parser.add_argument("--claims", type=_positive, default=24, help="claims to file in total")
    parser.add_argument("--seed", type=int, default=2026, help="random seed for the claim mix")
    parser.add_argument(
        "--dry-run", action="store_true", help="print the plan without calling the backend"
    )
    parser.add_argument(
        "--run-tag",
        default=time.strftime("%m%d%H%M%S"),
        help="goes into every email so repeated runs don't collide (default: the time)",
    )
    parser.add_argument(
        "--today",
        type=date.fromisoformat,
        default=datetime.now(IST).date(),
        help="the backend's current date in IST, YYYY-MM-DD (default: today)",
    )
    parser.add_argument(
        "--credentials-file",
        type=Path,
        default=DEFAULT_CREDENTIALS_FILE,
        help="untracked CSV the test passwords are appended to",
    )
    parser.add_argument(
        "--ops-email",
        default=DEFAULT_OPS_EMAIL,
        help=f"staff account used to read the engine's routing; its password comes from "
        f"${OPS_PASSWORD_ENV}, and without it only the customer-facing status is shown",
    )
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR, help=argparse.SUPPRESS)
    return parser.parse_args(argv)


def save_credentials(report: SeedReport, path: Path) -> None:
    """Append the new accounts' emails and passwords to a local CSV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    is_new = not path.exists()
    with path.open("a", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        if is_new:
            writer.writerow(["email", "password", "policy_no", "reg_no"])
        for account in report.accounts:
            policy = account.policy
            writer.writerow([account.email, account.password, policy.policy_no, policy.reg_no])


def print_report(report: SeedReport, decisions: dict[str, OpsRow], *, dry_run: bool) -> None:
    print(f"\nAccounts ({len(report.accounts)}):")
    for account in report.accounts:
        policy = account.policy
        print(f"  {account.email:52} {policy.policy_no}  {policy.make_model}")
    if report.skipped_policies:
        print(f"  skipped (already held): {', '.join(report.skipped_policies)}")

    print(f"\nClaims ({len(report.claims)}):")
    header = "expected" if dry_run else "expected -> routed"
    print(f"  {'claim':14} {'policy':8} {'type':9} {'scenario':16} {header}")
    matched = 0
    for result in report.claims:
        planned = result.planned
        expected = f"{planned.expected_rule} {planned.expected_status}"
        if result.error:
            outcome = f"FAILED: {result.error}"
        elif result.filed is None:
            outcome = ""
        elif result.filed.claim_id in decisions:
            row = decisions[result.filed.claim_id]
            rule = (row.matched_rule or "?").removeprefix("R")
            if f"R{rule}" == planned.expected_rule and row.status == planned.expected_status:
                matched += 1
            outcome = f"-> R{rule} {row.status}"
        else:
            outcome = f"-> customer sees '{result.filed.status_label}'"
        claim_id = result.filed.claim_id if result.filed else "-"
        print(
            f"  {claim_id:14} {result.account.policy.policy_no:8} "
            f"{planned.payload['claim_type']:9} {planned.scenario.value:16} {expected} {outcome}"
        )

    by_rule = Counter(result.planned.expected_rule for result in report.claims)
    print("\nBy expected rule: " + ", ".join(f"{k} x{v}" for k, v in sorted(by_rule.items())))
    if decisions:
        print(f"Engine agreed with the plan on {matched} of {len(report.claims)} claims.")
    for error in report.errors:
        print(f"WARNING: {error}")


def run(args: argparse.Namespace) -> int:
    kit = load_kit(args.data_dir)
    options = SeedOptions(args.accounts, args.claims, args.seed, args.today, args.run_tag)
    if args.dry_run:
        print_report(plan_dry_run(kit, options), {}, dry_run=True)
        return 0

    with httpx.Client(base_url=args.base_url, timeout=REQUEST_TIMEOUT_SECONDS) as client:
        api = ClaimDeskApi(client)
        report = seed(api, kit, options)
        save_credentials(report, args.credentials_file)
        decisions: dict[str, OpsRow] = {}
        ops_password = os.environ.get(OPS_PASSWORD_ENV)
        if ops_password:
            decisions = api.ops_decisions(args.ops_email, ops_password)
        else:
            report.errors.append(
                f"Set {OPS_PASSWORD_ENV} to show how the engine routed each claim."
            )

    print_report(report, decisions, dry_run=False)
    print(f"\nTest passwords appended to {args.credentials_file} (untracked).")
    failed = any(result.error for result in report.claims) or not report.accounts
    return 1 if failed else 0


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        return run(args)
    except httpx.HTTPError as error:
        print(f"Can't reach the backend at {args.base_url}: {error}", file=sys.stderr)
    except (ApiError, ValueError) as error:
        print(f"Seeding stopped: {error}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
