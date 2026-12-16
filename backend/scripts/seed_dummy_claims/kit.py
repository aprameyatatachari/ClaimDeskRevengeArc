"""Read the synthetic SureDrive kit data (policies, garages, demo accounts)."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

DEFAULT_DATA_DIR = Path(__file__).resolve().parents[2] / "data"


@dataclass(frozen=True)
class KitPolicy:
    """The policy facts the seeder needs to plan claims the engine routes predictably."""

    policy_no: str
    reg_no: str
    holder_first_name: str
    city: str
    make_model: str
    first_registration_date: date
    start_date: date
    end_date: date
    idv_inr: int
    ncb_percent: int
    base_od_premium_inr: int

    @property
    def ncb_at_stake_inr(self) -> int:
        """The renewal discount a paid claim costs (M-9), rounded half up like the engine."""
        return (self.ncb_percent * self.base_od_premium_inr + 50) // 100


@dataclass(frozen=True)
class KitGarage:
    garage_id: str
    name: str
    city: str
    network: bool


@dataclass(frozen=True)
class Kit:
    """Everything read from the data folder."""

    policies: tuple[KitPolicy, ...]
    garages: tuple[KitGarage, ...]
    demo_policy_numbers: frozenset[str]


def _read_json(path: Path) -> dict[str, Any]:
    try:
        content: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"Can't read kit file {path}: {error}") from error
    return content


def _policy(raw: dict[str, Any]) -> KitPolicy:
    vehicle = raw["vehicle"]
    return KitPolicy(
        policy_no=raw["policy_no"],
        reg_no=vehicle["reg_no"],
        holder_first_name=raw["holder_first_name"],
        city=raw["city"],
        make_model=vehicle["make_model"],
        first_registration_date=date.fromisoformat(vehicle["first_registration_date"]),
        start_date=date.fromisoformat(raw["start_date"]),
        end_date=date.fromisoformat(raw["end_date"]),
        idv_inr=int(raw["idv_inr"]),
        ncb_percent=int(raw["ncb_percent"]),
        base_od_premium_inr=int(raw["base_od_premium_inr"]),
    )


def load_kit(data_dir: Path = DEFAULT_DATA_DIR) -> Kit:
    """Load policies, garages and the policies demo accounts already hold.

    Raises:
        ValueError: a kit file is missing, isn't JSON or lacks an expected field.
    """
    try:
        policies = tuple(_policy(raw) for raw in _read_json(data_dir / "policies.json")["policies"])
        garages = tuple(
            KitGarage(raw["garage_id"], raw["name"], raw["city"], bool(raw["network"]))
            for raw in _read_json(data_dir / "garages.json")["garages"]
        )
        customers = _read_json(data_dir / "users.json").get("customers", [])
        demo = frozenset(number for customer in customers for number in customer["policies"])
    except (KeyError, TypeError) as error:
        raise ValueError(f"Kit data in {data_dir} is missing a field: {error}") from error
    return Kit(policies=policies, garages=garages, demo_policy_numbers=demo)
