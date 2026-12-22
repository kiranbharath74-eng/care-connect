from typing import Dict
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import joinedload

from app.core.security import decode_token
from app.database.session import SessionLocal
from app.models.models import Appointment, DoctorProfile, PatientProfile, User

router = APIRouter(prefix="/video", tags=["Video Consultation"])


class VideoRoomManager:
    """Tracks active WebRTC signaling participants per appointment_code."""

    def __init__(self) -> None:
        # room_code -> { user_id: { "ws": WebSocket, "name": str, "role": str } }
        self.rooms: Dict[str, Dict[int, dict]] = {}

    async def join(self, room_code: str, user_id: int, name: str, role: str, ws: WebSocket) -> None:
        await ws.accept()
        room = self.rooms.setdefault(room_code, {})
        # Notify existing peers that this participant joined
        for peer_id, peer in list(room.items()):
            if peer_id != user_id:
                try:
                    await peer["ws"].send_json({
                        "type": "peer_joined",
                        "user_id": user_id,
                        "name": name,
                        "role": role,
                    })
                except Exception:
                    pass
        room[user_id] = {"ws": ws, "name": name, "role": role}

        # Tell the newly joined user who is already in the room
        existing = [
            {"user_id": pid, "name": p["name"], "role": p["role"]}
            for pid, p in room.items()
            if pid != user_id
        ]
        await ws.send_json({"type": "room_state", "peers": existing})

    async def leave(self, room_code: str, user_id: int) -> None:
        room = self.rooms.get(room_code)
        if not room:
            return
        room.pop(user_id, None)
        for peer in list(room.values()):
            try:
                await peer["ws"].send_json({"type": "peer_left", "user_id": user_id})
            except Exception:
                pass
        if not room:
            self.rooms.pop(room_code, None)

    async def relay(self, room_code: str, sender_id: int, payload: dict) -> None:
        room = self.rooms.get(room_code, {})
        for peer_id, peer in list(room.items()):
            if peer_id != sender_id:
                try:
                    await peer["ws"].send_json({**payload, "from_user_id": sender_id})
                except Exception:
                    pass


video_rooms = VideoRoomManager()


@router.websocket("/ws/{appointment_code}")
async def video_signaling_ws(
    websocket: WebSocket,
    appointment_code: str,
    token: str = Query(...),
):
    """Authenticated WebSocket room for WebRTC offer/answer/ICE & in-call chat."""
    try:
        payload = decode_token(token)
        user_id = int(payload["sub"])
    except Exception:
        await websocket.close(code=1008)
        return

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
        appt = (
            db.query(Appointment)
            .options(
                joinedload(Appointment.patient).joinedload(PatientProfile.user),
                joinedload(Appointment.doctor).joinedload(DoctorProfile.user),
            )
            .filter(Appointment.appointment_code == appointment_code)
            .first()
        )
        if not user or not appt:
            await websocket.close(code=1008)
            return

        allowed_ids = {appt.patient.user_id, appt.doctor.user_id}
        if user.role != "admin" and user.id not in allowed_ids:
            await websocket.close(code=1008)
            return

        user_name = user.full_name
        user_role = user.role
    finally:
        db.close()

    await video_rooms.join(appointment_code, user_id, user_name, user_role, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")
            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
            elif msg_type in ("offer", "answer", "ice_candidate", "call_chat", "media_state"):
                await video_rooms.relay(appointment_code, user_id, data)
    except WebSocketDisconnect:
        await video_rooms.leave(appointment_code, user_id)
    except Exception:
        await video_rooms.leave(appointment_code, user_id)
