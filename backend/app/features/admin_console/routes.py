"""Admin-only endpoints under /api/admin: policies, garages and customer accounts."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, status

from app.features.admin_console import service
from app.features.admin_console.schemas import (
    CustomerIn,
    CustomerUpdateIn,
    GarageIn,
    GarageUpdateIn,
    LinkPolicyIn,
    PolicyIn,
)
from app.features.auth import repository as users
from app.features.auth.roles import Role
from app.features.auth.staff_session import require_role
from app.features.claims import views
from app.features.customer_session import repository as links
from app.features.reference import repository as reference
from app.features.reference.repository import GarageRecord
from app.shared.clock import now_ist
from app.shared.database import transaction
from app.shared.dependencies import Connection
from app.shared.errors import NotFoundError

router = APIRouter(
    prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_role(Role.ADMIN))]
)


def _policy_row(connection: Connection, policy_no: str) -> dict[str, Any]:
    policy = reference.get_policy(connection, policy_no)
    if policy is None:
        raise NotFoundError(f"Policy {policy_no} was not found.")
    owner_id = links.owner_of(connection, policy.terms.policy_no)
    owner = users.get_user(connection, owner_id) if owner_id else None
    return views.policy_view(policy) | {
        "claims": reference.count_policy_claims(connection, policy.terms.policy_no),
        "account": {"user_id": owner.user_id, "email": owner.email} if owner else None,
    }


def _garage_row(connection: Connection, garage: GarageRecord) -> dict[str, Any]:
    return {
        "garage_id": garage.garage_id,
        "name": garage.name,
        "city": garage.city,
        "network": garage.network,
        "active": garage.active,
        "claims": reference.count_garage_claims(connection, garage.garage_id),
    }


@router.get("/policies")
def list_policies(connection: Connection) -> list[dict[str, Any]]:
    """Every policy with its claim count and the account holding it, if any."""
    return [
        _policy_row(connection, policy.terms.policy_no)
        for policy in reference.list_policies(connection)
    ]


@router.post("/policies", status_code=status.HTTP_201_CREATED)
def create_policy(body: PolicyIn, connection: Connection) -> dict[str, Any]:
    """Issue a new policy. The number is assigned in the MP-1001 series."""
    with transaction(connection):
        policy_no = service.create_policy(connection, body.to_fields())
    return _policy_row(connection, policy_no)


@router.put("/policies/{policy_no}")
def update_policy(policy_no: str, body: PolicyIn, connection: Connection) -> dict[str, Any]:
    """Change a policy's terms. Decided claims keep their decision."""
    with transaction(connection):
        service.update_policy(connection, policy_no.upper(), body.to_fields())
    return _policy_row(connection, policy_no.upper())


@router.delete("/policies/{policy_no}", status_code=status.HTTP_204_NO_CONTENT)
def delete_policy(policy_no: str, connection: Connection) -> None:
    """Delete a policy that has never had a claim (409 otherwise)."""
    with transaction(connection):
        service.delete_policy(connection, policy_no.upper())


@router.get("/garages")
def list_garages(connection: Connection) -> list[dict[str, Any]]:
    """Every garage, removed ones included, with how many claims used it."""
    return [_garage_row(connection, garage) for garage in reference.list_garages(connection)]


@router.post("/garages", status_code=status.HTTP_201_CREATED)
def create_garage(body: GarageIn, connection: Connection) -> dict[str, Any]:
    with transaction(connection):
        garage = service.create_garage(connection, body)
    return _garage_row(connection, garage)


@router.put("/garages/{garage_id}")
def update_garage(garage_id: str, body: GarageUpdateIn, connection: Connection) -> dict[str, Any]:
    """Edit a garage, or set ``active`` to bring a removed one back."""
    with transaction(connection):
        garage = service.update_garage(connection, garage_id, body)
    return _garage_row(connection, garage)


@router.delete("/garages/{garage_id}")
def remove_garage(garage_id: str, connection: Connection) -> dict[str, Any]:
    """Remove a garage from new claims. Deleted if unused, otherwise switched off."""
    with transaction(connection):
        deleted = service.remove_garage(connection, garage_id)
    return {"garage_id": garage_id.upper(), "deleted": deleted}


@router.get("/customers")
def list_customers(connection: Connection) -> list[dict[str, Any]]:
    """Every customer account with its policies."""
    return [
        service.customer_view(connection, user)
        for user in users.list_users(connection, Role.CUSTOMER)
    ]


@router.post("/customers", status_code=status.HTTP_201_CREATED)
def create_customer(body: CustomerIn, connection: Connection) -> dict[str, Any]:
    """Open an account for a customer, with a starting password and their policies."""
    with transaction(connection):
        user_id = service.create_customer(connection, body, now_ist())
    return service.customer_view(connection, service.require_customer(connection, user_id))


@router.patch("/customers/{user_id}")
def update_customer(user_id: str, body: CustomerUpdateIn, connection: Connection) -> dict[str, Any]:
    """Edit name or email, switch the account on or off, or reset the password."""
    with transaction(connection):
        service.update_customer(connection, user_id, body)
    return service.customer_view(connection, service.require_customer(connection, user_id))


@router.delete("/customers/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(user_id: str, connection: Connection) -> None:
    """Delete the account. Its policies and claims stay."""
    with transaction(connection):
        service.delete_customer(connection, user_id)


@router.post("/customers/{user_id}/policies")
def link_policy(user_id: str, body: LinkPolicyIn, connection: Connection) -> dict[str, Any]:
    """Put a policy on the account (409 if another account holds it)."""
    with transaction(connection):
        service.link_customer_policy(connection, user_id, body.policy_no)
    return service.customer_view(connection, service.require_customer(connection, user_id))


@router.delete("/customers/{user_id}/policies/{policy_no}")
def unlink_policy(user_id: str, policy_no: str, connection: Connection) -> dict[str, Any]:
    """Take a policy off the account. The account's last policy can't be removed."""
    with transaction(connection):
        service.unlink_customer_policy(connection, user_id, policy_no)
    return service.customer_view(connection, service.require_customer(connection, user_id))
