import uuid

from fastapi import APIRouter

from app.core.auth import Admin, CurrentUser
from app.core.db import DB
from app.modules.members import service
from app.modules.members.schemas import InviteIn, InviteOut, MemberListOut, MemberUpdateIn, UserOut

router = APIRouter(tags=["members"])


@router.get("/members")
async def list_members(db: DB, _: CurrentUser) -> MemberListOut:
    members = await service.list_members(db)
    return MemberListOut(items=[UserOut.model_validate(member) for member in members])


@router.patch("/members/{member_id}")
async def update_member(
    db: DB, user: Admin, member_id: uuid.UUID, payload: MemberUpdateIn
) -> UserOut:
    return UserOut.model_validate(await service.update_member(db, user, member_id, payload))


@router.post("/invites")
async def create_invite(db: DB, user: Admin, payload: InviteIn) -> InviteOut:
    return await service.create_invite(db, user, payload)
