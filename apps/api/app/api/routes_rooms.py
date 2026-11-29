from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from sqlalchemy import func, select

from app.core.deps import get_current_user
from app.db.session import AsyncSessionLocal
from app.models.user import User
from app.schemas.room import (
    QuickMatchResponse,
    RoomCreateRequest,
    RoomJoinRequest,
    RoomListItem,
    RoomOut,
)
from app.services.room_manager import room_manager
from app.services.ws_ticket_service import consume_ws_ticket

router = APIRouter(tags=["rooms"])


@router.get("/stats/arena")
async def arena_stats() -> dict[str, int]:
    stats = await room_manager.arena_stats()
    async with AsyncSessionLocal() as db:
        stats["registered_players"] = int(await db.scalar(select(func.count()).select_from(User)) or 0)
    return stats


@router.get("/rooms", response_model=list[RoomListItem])
async def list_rooms(_: User = Depends(get_current_user)):
    return await room_manager.list_rooms()


@router.post("/rooms", response_model=RoomOut)
async def create_room(payload: RoomCreateRequest, current_user: User = Depends(get_current_user)):
    try:
        return await room_manager.create_room(
            payload.name, payload.is_public, payload.password, current_user.id, current_user.username, payload.map_id
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/rooms/{room_id}/join", response_model=RoomOut)
async def join_room(room_id: str, payload: RoomJoinRequest, current_user: User = Depends(get_current_user)):
    try:
        detail = await room_manager.join_room(
            room_id, current_user.id, current_user.username, payload.password, payload.as_spectator
        )
        await room_manager.broadcast_room_state(room_id)
        return detail
    except ValueError as e:
        msg = str(e)
        code = status.HTTP_404_NOT_FOUND if msg == "Room not found" else status.HTTP_400_BAD_REQUEST
        if msg == "Invalid room password":
            code = status.HTTP_403_FORBIDDEN
        raise HTTPException(status_code=code, detail=msg)


@router.post("/rooms/{room_id}/leave")
async def leave_room(room_id: str, current_user: User = Depends(get_current_user)):
    detail = await room_manager.leave_room(room_id, current_user.id, disconnected=False)
    if detail is not None:
        await room_manager.broadcast_room_state(room_id)
    return {"ok": True}


@router.post("/rooms/quick-match", response_model=QuickMatchResponse)
async def quick_match(current_user: User = Depends(get_current_user)):
    res = await room_manager.quick_match(current_user.id, current_user.username)
    room = res["room"]
    await room_manager.broadcast_room_state(room["id"])
    return res


@router.websocket("/ws/rooms/{room_id}")
async def room_ws(websocket: WebSocket, room_id: str, ticket: str):
    await websocket.accept()
    # authenticate via short-lived single-use ticket
    try:
        async with AsyncSessionLocal() as db:
            user = await consume_ws_ticket(db, ticket)
    except HTTPException as e:
        await websocket.send_json({"type": "error", "payload": {"message": e.detail}})
        await websocket.close(code=4401)
        return
    except Exception:
        await websocket.send_json({"type": "error", "payload": {"message": "Authentication failed"}})
        await websocket.close(code=4401)
        return

    try:
        await room_manager.attach_connection(room_id, user.id, websocket)
    except ValueError as e:
        await websocket.send_json({"type": "error", "payload": {"message": str(e)}})
        await websocket.close(code=4403)
        return

    await room_manager.broadcast_room_state(room_id)
    await room_manager.send_player_snapshot(room_id, user.id, websocket)
    try:
        while True:
            msg = await websocket.receive_json()
            mtype = msg.get("type")
            payload = msg.get("payload") or {}
            if mtype == "room.ready":
                ready = bool(payload.get("ready", True))
                try:
                    await room_manager.set_ready(room_id, user.id, ready)
                except ValueError as e:
                    await websocket.send_json({"type": "error", "payload": {"message": str(e)}})
                await room_manager.broadcast_room_state(room_id)
            elif mtype == "room.start":
                try:
                    await room_manager.start_room(room_id, user.id)
                except ValueError as e:
                    await websocket.send_json({"type": "error", "payload": {"message": str(e)}})
                await room_manager.broadcast_room_state(room_id)
            elif mtype == "room.team_pref":
                team = str(payload.get("team", "auto"))
                try:
                    await room_manager.set_team_preference(room_id, user.id, team)
                except ValueError as e:
                    await websocket.send_json({"type": "error", "payload": {"message": str(e)}})
            elif mtype == "room.leave":
                await room_manager.leave_room(room_id, user.id, disconnected=False)
                await room_manager.broadcast_room_state(room_id)
                await websocket.close()
                return
            elif mtype == "player.state":
                await room_manager.handle_player_state(room_id, user.id, payload)
            elif mtype == "player.tag":
                await room_manager.handle_player_tag(room_id, user.id, payload)
            elif mtype == "player.shoot":
                await room_manager.handle_player_shoot(room_id, user.id, payload)
            elif mtype == "player.reload":
                await room_manager.handle_player_reload(room_id, user.id)
            elif mtype == "player.spot":
                await room_manager.handle_player_spot(room_id, user.id, payload)
            elif mtype == "decoy.place":
                await room_manager.handle_decoy_place(room_id, user.id, payload)
            elif mtype == "hider.whistle":
                await room_manager.handle_whistle(room_id, user.id)
            elif mtype == "paint.upload":
                try:
                    await room_manager.handle_paint_upload(room_id, user.id, payload)
                except ValueError as e:
                    await websocket.send_json({"type": "error", "payload": {"message": str(e)}})
            elif mtype in {"voice.join", "voice.leave", "voice.offer", "voice.answer", "voice.ice"}:
                if isinstance(payload, dict):
                    allowed = {"to", "sdp", "type", "candidate", "muted"}
                    signal = {k: v for k, v in payload.items() if k in allowed}
                    if sum(len(str(v)) for v in signal.values()) <= 40000:
                        await room_manager.broadcast_to_room(
                            room_id, {"type": mtype, "from": user.id, "payload": signal}
                        )
            elif mtype == "ping":
                await websocket.send_json({"type": "pong"})
            else:
                # ignore unknown for now
                pass
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        await room_manager.broadcast_to_room(
            room_id, {"type": "voice.leave", "from": user.id, "payload": {}}
        )
        await room_manager.detach_connection(room_id, user.id, websocket)
        await room_manager.mark_disconnected(room_id, user.id)
        await room_manager.broadcast_room_state(room_id)
