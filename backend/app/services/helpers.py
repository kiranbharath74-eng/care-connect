from typing import Optional
from sqlalchemy.orm import Session
from app.models.models import AuditLog, Notification


def log_audit(
    db: Session,
    actor_user_id: Optional[int],
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    details: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    """Persist an audit trail entry for sensitive actions and report access."""
    entry = AuditLog(
        actor_user_id=actor_user_id,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id is not None else None,
        details=details,
        ip_address=ip_address,
    )
    db.add(entry)
    return entry


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notif_type: str,
    related_id: Optional[int] = None,
) -> Notification:
    """Create a notification record for a target user."""
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        type=notif_type,
        related_id=related_id,
    )
    db.add(notif)
    return notif
