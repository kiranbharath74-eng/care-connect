from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import decode_token, get_current_user
from app.database.session import SessionLocal, get_db
from app.models.models import Conversation, DoctorProfile, Message, PatientProfile, User
from app.schemas.schemas import (
    ConversationOut,
    MessageCreate,
    MessageOut,
    StartConversationRequest,
)
from app.services.helpers import create_notification
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/messages", tags=["Messaging"])


def _verify_participant(conv: Conversation, user: User) -> User:
    """Return the counterparty User if user is part of the conversation; raise 403 otherwise."""
    if user.role == "patient" and conv.patient.user_id == user.id:
        return conv.doctor.user
    if user.role == "doctor" and conv.doctor.user_id == user.id:
        return conv.patient.user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You are not authorized to access this conversation.",
    )


def _serialize_conversation(db: Session, conv: Conversation, current_user_id: int) -> ConversationOut:
    last_msg = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.desc())
        .first()
    )
    unread_count = (
        db.query(Message)
        .filter(
            Message.conversation_id == conv.id,
            Message.sender_user_id != current_user_id,
            Message.is_read.is_(False),
        )
        .count()
    )
    return ConversationOut(
        id=conv.id,
        patient_id=conv.patient_id,
        patient_user_id=conv.patient.user_id,
        patient_name=conv.patient.user.full_name,
        patient_avatar=conv.patient.user.avatar_url,
        doctor_id=conv.doctor_id,
        doctor_user_id=conv.doctor.user_id,
        doctor_name=conv.doctor.user.full_name,
        doctor_specialization=conv.doctor.specialization,
        doctor_avatar=conv.doctor.user.avatar_url,
        last_message=last_msg.content if last_msg else None,
        last_message_at=conv.last_message_at,
        unread_count=unread_count,
    )


@router.get("/conversations", response_model=List[ConversationOut])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Conversation).options(
        joinedload(Conversation.patient).joinedload(PatientProfile.user),
        joinedload(Conversation.doctor).joinedload(DoctorProfile.user),
    )

    if current_user.role == "patient":
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not patient:
            return []
        query = query.filter(Conversation.patient_id == patient.id)
    elif current_user.role == "doctor":
        doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == current_user.id).first()
        if not doctor:
            return []
        query = query.filter(Conversation.doctor_id == doctor.id)
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only patients and doctors participate in clinical conversations.",
        )

    convs = query.order_by(Conversation.last_message_at.desc()).all()
    return [_serialize_conversation(db, c, current_user.id) for c in convs]


@router.post("/conversations", response_model=ConversationOut)
def start_or_get_conversation(
    payload: StartConversationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "patient":
        if not payload.doctor_id:
            raise HTTPException(status_code=400, detail="doctor_id is required.")
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        doctor = db.query(DoctorProfile).filter(DoctorProfile.id == payload.doctor_id).first()
        if not patient or not doctor:
            raise HTTPException(status_code=404, detail="Patient or doctor not found.")
    elif current_user.role == "doctor":
        if not payload.patient_id:
            raise HTTPException(status_code=400, detail="patient_id is required.")
        doctor = db.query(DoctorProfile).filter(DoctorProfile.user_id == current_user.id).first()
        patient = db.query(PatientProfile).filter(PatientProfile.id == payload.patient_id).first()
        if not patient or not doctor:
            raise HTTPException(status_code=404, detail="Patient or doctor not found.")
    else:
        raise HTTPException(status_code=403, detail="Not permitted.")

    conv = (
        db.query(Conversation)
        .options(
            joinedload(Conversation.patient).joinedload(PatientProfile.user),
            joinedload(Conversation.doctor).joinedload(DoctorProfile.user),
        )
        .filter(Conversation.patient_id == patient.id, Conversation.doctor_id == doctor.id)
        .first()
    )
    if not conv:
        conv = Conversation(patient_id=patient.id, doctor_id=doctor.id)
        db.add(conv)
        db.commit()
        conv = (
            db.query(Conversation)
            .options(
                joinedload(Conversation.patient).joinedload(PatientProfile.user),
                joinedload(Conversation.doctor).joinedload(DoctorProfile.user),
            )
            .filter(Conversation.id == conv.id)
            .first()
        )
    return _serialize_conversation(db, conv, current_user.id)


@router.get("/conversations/{conversation_id}", response_model=List[MessageOut])
def get_conversation_messages(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .options(
            joinedload(Conversation.patient).joinedload(PatientProfile.user),
            joinedload(Conversation.doctor).joinedload(DoctorProfile.user),
        )
        .filter(Conversation.id == conversation_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    _verify_participant(conv, current_user)

    # Mark incoming messages as read
    (
        db.query(Message)
        .filter(
            Message.conversation_id == conv.id,
            Message.sender_user_id != current_user.id,
            Message.is_read.is_(False),
        )
        .update({Message.is_read: True}, synchronize_session=False)
    )
    db.commit()

    messages = (
        db.query(Message)
        .options(joinedload(Message.sender))
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return [
        MessageOut(
            id=m.id,
            conversation_id=m.conversation_id,
            sender_user_id=m.sender_user_id,
            sender_name=m.sender.full_name,
            sender_role=m.sender.role,
            content=m.content,
            is_read=m.is_read,
            created_at=m.created_at,
        )
        for m in messages
    ]


@router.post("/conversations/{conversation_id}/send", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
async def send_message(
    conversation_id: int,
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = (
        db.query(Conversation)
        .options(
            joinedload(Conversation.patient).joinedload(PatientProfile.user),
            joinedload(Conversation.doctor).joinedload(DoctorProfile.user),
        )
        .filter(Conversation.id == conversation_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    recipient_user = _verify_participant(conv, current_user)
    now = datetime.now(timezone.utc)

    msg = Message(
        conversation_id=conv.id,
        sender_user_id=current_user.id,
        content=payload.content.strip(),
        is_read=False,
        created_at=now,
    )
    conv.last_message_at = now
    db.add(msg)

    create_notification(
        db,
        user_id=recipient_user.id,
        title=f"New message from {current_user.full_name}",
        message=payload.content.strip()[:120],
        notif_type="message",
        related_id=conv.id,
    )
    db.commit()
    db.refresh(msg)

    msg_out = MessageOut(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_user_id=msg.sender_user_id,
        sender_name=current_user.full_name,
        sender_role=current_user.role,
        content=msg.content,
        is_read=msg.is_read,
        created_at=msg.created_at,
    )

    ws_payload = {"event": "new_message", "message": msg_out.model_dump(mode="json")}
    await ws_manager.send_to_user(recipient_user.id, ws_payload)
    await ws_manager.send_to_user(current_user.id, ws_payload)
    return msg_out


@router.websocket("/ws")
async def messaging_websocket(websocket: WebSocket, token: str = Query(...)):
    """Real-time WebSocket channel authenticated via JWT token query parameter."""
    try:
        payload = decode_token(token)
        user_id = int(payload["sub"])
    except Exception:
        await websocket.close(code=1008)
        return

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
        if not user:
            await websocket.close(code=1008)
            return
    finally:
        db.close()

    await ws_manager.connect(user_id, websocket)
    try:
        while True:
            # Keep connection alive; clients can send ping frames/text
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect(user_id, websocket)
