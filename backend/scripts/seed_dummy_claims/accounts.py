"""Dummy customer accounts and the damage photos they upload."""

from __future__ import annotations

import random
import secrets
import struct
import zlib
from dataclasses import dataclass

from scripts.seed_dummy_claims.kit import KitPolicy

EMAIL_DOMAIN = "dummy.claimdesk.test"
"""A reserved .test domain, so no address can ever reach a real inbox."""
PASSWORD_BYTES = 12
PHOTO_SIZE_PX = 16
SURNAMES = (
    "Sharma",
    "Iyer",
    "Reddy",
    "Banerjee",
    "Kulkarni",
    "Menon",
    "Chopra",
    "Desai",
    "Naidu",
    "Bhatt",
    "Gill",
    "Pillai",
)


@dataclass(frozen=True)
class AccountSpec:
    full_name: str
    email: str
    password: str
    policy: KitPolicy


def make_account(rng: random.Random, policy: KitPolicy, run_tag: str, index: int) -> AccountSpec:
    """A customer named after the policy holder, with a fresh random test password.

    The password comes from ``secrets`` rather than ``rng`` so a known seed never
    means known passwords.
    """
    surname = rng.choice(SURNAMES)
    first = policy.holder_first_name
    email = f"{first}.{surname}.{run_tag}.{index}@{EMAIL_DOMAIN}".lower()
    return AccountSpec(
        full_name=f"{first} {surname}",
        email=email,
        password=secrets.token_urlsafe(PASSWORD_BYTES),
        policy=policy,
    )


def split_claims(total_claims: int, account_count: int) -> list[int]:
    """How many claims each account files: as even as possible, extras go first."""
    if account_count <= 0:
        return []
    base, extra = divmod(max(total_claims, 0), account_count)
    return [base + (1 if index < extra else 0) for index in range(account_count)]


def _png_chunk(kind: bytes, body: bytes) -> bytes:
    checksum = zlib.crc32(kind + body) & 0xFFFFFFFF
    return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", checksum)


def solid_png(red: int, green: int, blue: int, size_px: int = PHOTO_SIZE_PX) -> bytes:
    """A tiny solid-colour PNG: enough for the backend's real-image check."""
    header = struct.pack(">IIBBBBB", size_px, size_px, 8, 2, 0, 0, 0)
    row = b"\x00" + bytes((red, green, blue)) * size_px
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", header)
        + _png_chunk(b"IDAT", zlib.compress(row * size_px))
        + _png_chunk(b"IEND", b"")
    )


def damage_photo(rng: random.Random) -> bytes:
    return solid_png(rng.randrange(256), rng.randrange(256), rng.randrange(256))
