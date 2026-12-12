from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.auth import get_current_user
from app.databse.connection import database


router = APIRouter(prefix="/api/notifications", tags=["Notifications"])
notifications_collection = database["notifications"]


def _notification_response(notification: dict):
    created_at = notification["created_at"]
    if isinstance(created_at, datetime):
        created_at = created_at.isoformat()
    return {
        "notification_id": notification["notification_id"],
        "task_id": notification["task_id"],
        "title": notification["title"],
        "message": notification["message"],
        "is_read": notification["is_read"],
        "created_at": created_at,
    }


@router.get("")
def get_notifications(
    limit: int = Query(default=20, ge=1, le=50),
    current_user: dict = Depends(get_current_user),
):
    recipient_id = current_user["user_id"]
    notifications = notifications_collection.find(
        {"recipient_id": recipient_id}
    ).sort("created_at", -1).limit(limit)
    unread_count = notifications_collection.count_documents({
        "recipient_id": recipient_id,
        "is_read": False,
    })
    return {
        "notifications": [
            _notification_response(notification)
            for notification in notifications
        ],
        "unread_count": unread_count,
    }


@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: dict = Depends(get_current_user),
):
    result = notifications_collection.update_one(
        {
            "notification_id": notification_id,
            "recipient_id": current_user["user_id"],
        },
        {"$set": {"is_read": True}},
    )
    if result.matched_count != 1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    return {"success": True, "notification_id": notification_id, "is_read": True}
