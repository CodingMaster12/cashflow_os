"""Work waiting for the helper."""
from uuid import UUID, uuid4

from sqlalchemy import insert, select

from app.core.auth import Member
from app.core.errors import Problem
from app.models import Run

NAMES = {"research": "search", "identify": "look for openings", "evaluate": "re-score", "strategize": "plan", "build": "build", "optimize": "check for fixes"}


def ask(m: Member, stage: str, opening_id: UUID | None = None, note: str = "") -> UUID:
    """Queues one piece of work. Asking again while it waits changes nothing."""
    waiting = m.db.scalars(select(Run).where(Run.workspace_id == m.workspace.id, Run.stage == stage, Run.state.in_(("queued", "working")))).one_or_none()
    if waiting:
        if waiting.opening_id == opening_id:
            return waiting.id
        raise Problem(409, "busy", f"Your helper already has a {NAMES[stage]} waiting for another opening. Cancel that one first.")
    new = uuid4()
    m.db.execute(insert(Run).values(id=new, workspace_id=m.workspace.id, stage=stage, opening_id=opening_id, note=note, created_by=m.user.id))
    return new
