from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.errors import DuplicateKeyError

from app.core.auth import get_current_user, require_role
from app.databse.connection import database
from app.schemas.geo import TaskCreate
from app.services.notification_service import (
    task_accepted_notification,
    task_created_notifications,
)
from app.services.task_matching import find_matching_helpers


router = APIRouter(prefix="/api/tasks", tags=["Tasks"])
tasks_collection = database["tasks"]
notifications_collection = database["notifications"]


def _task_response(task: dict, viewer: dict):
    response = {
        "task_id": task["task_id"],
        "title": task["title"],
        "description": task["description"],
        "category": task["category"],
        "required_date": task["required_date"],
        "required_time": task["required_time"],
        "budget": task["budget"],
        "status": task["status"],
        "created_at": task["created_at"].isoformat(),
    }
    if viewer["role"] == "client":
        response.update({
            "address": task["address"],
            "location": task["location"],
            "matching_helper_count": len(task.get("matching_helpers", [])),
        })
    elif viewer["role"] == "helper":
        matching_helper = next(
            (
                match
                for match in task.get("matching_helpers", [])
                if match["helper_id"] == viewer["user_id"]
            ),
            None,
        )
        if matching_helper:
            response["distance_km"] = matching_helper["distance_km"]
        if task.get("assigned_helper_id") == viewer["user_id"]:
            response.update({
                "address": task["address"],
                "location": task["location"],
            })
    return response


def _is_matching_helper(task: dict, helper_id: str):
    return any(
        match.get("helper_id") == helper_id
        for match in task.get("matching_helpers", [])
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_task(
    details: TaskCreate,
    current_user: dict = Depends(require_role("client")),
):
    location = details.location.model_dump(mode="json")
    task = {
        "task_id": f"TSK-{uuid4().hex.upper()}",
        "client_id": current_user["user_id"],
        "title": details.title.strip(),
        "description": details.description.strip(),
        "category": details.category,
        "required_date": details.required_date.isoformat(),
        "required_time": details.required_time,
        "budget": details.budget,
        "location": location,
        "address": details.address.strip(),
        "status": "open",
        "matching_helpers": find_matching_helpers(location),
        "created_at": datetime.now(timezone.utc),
    }
    if not task["title"] or not task["description"] or not task["address"]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Task title, description, and address cannot be empty.",
        )

    notifications = task_created_notifications(task)
    try:
        with database.client.start_session() as mongo_session:
            def create_task_transaction(session):
                tasks_collection.insert_one(task, session=session)
                if notifications:
                    notifications_collection.insert_many(
                        notifications,
                        ordered=True,
                        session=session,
                    )

            mongo_session.with_transaction(create_task_transaction)
    except DuplicateKeyError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not create a unique task ID. Please try again.",
        ) from error

    return {
        "success": True,
        "message": "Task created successfully.",
        "task": _task_response(task, current_user),
    }


@router.get("/nearby")
def get_nearby_tasks(
    current_user: dict = Depends(require_role("helper")),
):
    matching_tasks = tasks_collection.find({
        "status": "open",
        "matching_helpers.helper_id": current_user["user_id"],
    }).sort("created_at", -1)
    return {
        "tasks": [
            _task_response(task, current_user)
            for task in matching_tasks
        ]
    }


@router.get("/mine")
def get_my_tasks(
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] == "client":
        query = {"client_id": current_user["user_id"]}
    elif current_user["role"] == "helper":
        query = {"assigned_helper_id": current_user["user_id"]}
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account role cannot view tasks.",
        )

    return {
        "tasks": [
            _task_response(task, current_user)
            for task in tasks_collection.find(query).sort("created_at", -1)
        ]
    }


@router.get("/{task_id}")
def get_task_details(
    task_id: str,
    current_user: dict = Depends(get_current_user),
):
    task = tasks_collection.find_one({"task_id": task_id})
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )

    if current_user["role"] == "client":
        allowed = task["client_id"] == current_user["user_id"]
    elif current_user["role"] == "helper":
        is_assigned = task.get("assigned_helper_id") == current_user["user_id"]
        allowed = is_assigned or (
            task["status"] == "open"
            and _is_matching_helper(task, current_user["user_id"])
        )
    else:
        allowed = False

    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )
    return {"task": _task_response(task, current_user)}


@router.post("/{task_id}/accept")
def accept_task(
    task_id: str,
    current_user: dict = Depends(require_role("helper")),
):
    task = tasks_collection.find_one({"task_id": task_id})
    if not task or not _is_matching_helper(task, current_user["user_id"]):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )
    if task["status"] != "open":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This task is no longer available.",
        )

    assigned_at = datetime.now(timezone.utc)
    notification = task_accepted_notification({**task, "assigned_at": assigned_at})
    try:
        with database.client.start_session() as mongo_session:
            def accept_task_transaction(session):
                update_result = tasks_collection.update_one(
                    {
                        "task_id": task_id,
                        "status": "open",
                        "matching_helpers.helper_id": current_user["user_id"],
                    },
                    {
                        "$set": {
                            "status": "assigned",
                            "assigned_helper_id": current_user["user_id"],
                            "assigned_at": assigned_at,
                        }
                    },
                    session=session,
                )
                if update_result.modified_count != 1:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="This task is no longer available.",
                    )
                notifications_collection.insert_one(
                    notification,
                    session=session,
                )
                return tasks_collection.find_one(
                    {"task_id": task_id},
                    session=session,
                )

            task = mongo_session.with_transaction(accept_task_transaction)
    except HTTPException:
        raise

    return {
        "success": True,
        "message": "Task accepted successfully.",
        "task": _task_response(task, current_user),
    }
