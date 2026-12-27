import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from math import ceil, isfinite
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.errors import DuplicateKeyError

from app.core.auth import JWT_SECRET, get_current_user, require_role
from app.databse.connection import database
from app.schemas.geo import TASK_PAYOUT_POLICIES, TaskCreate, TaskOtpSubmission
from app.services.notification_service import (
    task_accepted_notification,
    task_cancelled_notification,
    task_created_notifications,
)
from app.services.task_matching import find_matching_helpers


router = APIRouter(prefix="/api/tasks", tags=["Tasks"])
tasks_collection = database["tasks"]
notifications_collection = database["notifications"]
TASK_OTP_TTL = timedelta(minutes=10)
TASK_OTP_MAX_ATTEMPTS = 5


def _task_otp_hash(task_id: str, phase: str, otp: str):
    message = f"{task_id}:{phase}:{otp}".encode("utf-8")
    return hmac.new(JWT_SECRET.encode("utf-8"), message, hashlib.sha256).hexdigest()


def _datetime_iso(value: datetime):
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.isoformat()


def _generate_task_otp(task_id: str, current_user: dict, phase: str):
    expected_status = "assigned" if phase == "start" else "in_progress"
    task = tasks_collection.find_one({
        "task_id": task_id,
        "client_id": current_user["user_id"],
    })
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )
    if task["status"] != expected_status:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A {phase} code is not available for this task status.",
        )

    otp = f"{secrets.randbelow(1_000_000):06d}"
    expires_at = datetime.now(timezone.utc) + TASK_OTP_TTL
    update_result = tasks_collection.update_one(
        {
            "task_id": task_id,
            "client_id": current_user["user_id"],
            "status": expected_status,
        },
        {
            "$set": {
                f"{phase}_otp_hash": _task_otp_hash(task_id, phase, otp),
                f"{phase}_otp_expires_at": expires_at,
                f"{phase}_otp_attempts": 0,
            }
        },
    )
    if update_result.modified_count != 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The task status changed. Refresh and try again.",
        )
    return {"otp": otp, "expires_at": expires_at.isoformat()}


def _verify_task_otp(
    task_id: str,
    current_user: dict,
    phase: str,
    otp: str,
):
    expected_status = "assigned" if phase == "start" else "in_progress"
    next_status = "in_progress" if phase == "start" else "completed"
    hash_field = f"{phase}_otp_hash"
    expiry_field = f"{phase}_otp_expires_at"
    attempts_field = f"{phase}_otp_attempts"
    task = tasks_collection.find_one({
        "task_id": task_id,
        "assigned_helper_id": current_user["user_id"],
    })
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )
    if task["status"] != expected_status:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"This task cannot be moved to {next_status}.",
        )
    if not task.get(hash_field) or not task.get(expiry_field):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ask the client to generate a verification code.",
        )
    expires_at = task[expiry_field]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="This verification code expired. Ask the client to generate a new one.",
        )
    attempts = task.get(attempts_field, 0)
    if attempts >= TASK_OTP_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect codes. Ask the client to generate a new one.",
        )

    submitted_hash = _task_otp_hash(task_id, phase, otp)
    if not hmac.compare_digest(task[hash_field], submitted_hash):
        tasks_collection.update_one(
            {
                "task_id": task_id,
                "assigned_helper_id": current_user["user_id"],
                "status": expected_status,
                hash_field: task[hash_field],
                attempts_field: {"$lt": TASK_OTP_MAX_ATTEMPTS},
            },
            {"$inc": {attempts_field: 1}},
        )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The verification code is incorrect.",
        )

    transition_time = datetime.now(timezone.utc)
    update_fields = {
        "status": next_status,
        "started_at" if phase == "start" else "completed_at": transition_time,
    }
    if phase == "completion" and task.get("payout_basis") in {
        "hourly",
        "daily",
        "per_task",
    }:
        started_at = task.get("started_at")
        payout_rate = task.get("payout_rate")
        policy = TASK_PAYOUT_POLICIES.get(task.get("category"))
        if (
            not isinstance(started_at, datetime)
            or policy is None
            or policy["basis"] != task.get("payout_basis")
            or isinstance(payout_rate, bool)
            or not isinstance(payout_rate, (int, float))
            or not isfinite(payout_rate)
            or payout_rate <= 0
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The task is missing valid payout details.",
            )
        if started_at.tzinfo is None:
            started_at = started_at.replace(tzinfo=timezone.utc)
        elapsed_seconds = (transition_time - started_at).total_seconds()
        if elapsed_seconds < 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The task start time is invalid.",
            )
        duration_seconds = ceil(elapsed_seconds)
        billable_units = {
            "hourly": max(1, ceil(duration_seconds / 3600)),
            "daily": max(1, ceil(duration_seconds / (8 * 3600))),
            "per_task": 1,
        }[task["payout_basis"]]
        update_fields.update({
            "duration_seconds": duration_seconds,
            "billable_units": billable_units,
            "total_payout": round(payout_rate * billable_units, 2),
        })
        if task["payout_basis"] == "hourly":
            update_fields["billable_hours"] = billable_units
        elif task["payout_basis"] == "daily":
            update_fields["billable_days"] = billable_units

    update_result = tasks_collection.update_one(
        {
            "task_id": task_id,
            "assigned_helper_id": current_user["user_id"],
            "status": expected_status,
            hash_field: task[hash_field],
            expiry_field: {"$gt": transition_time},
            attempts_field: {"$lt": TASK_OTP_MAX_ATTEMPTS},
        },
        {
            "$set": update_fields,
            "$unset": {
                hash_field: "",
                expiry_field: "",
                attempts_field: "",
            },
        },
    )
    if update_result.modified_count != 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The task or verification code changed. Refresh and try again.",
        )
    return tasks_collection.find_one({"task_id": task_id})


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
    for timestamp_field in ("started_at", "completed_at"):
        timestamp = task.get(timestamp_field)
        if isinstance(timestamp, datetime):
            response[timestamp_field] = _datetime_iso(timestamp)
    for payout_field in (
        "payout_basis",
        "payout_rate",
        "duration_seconds",
        "billable_hours",
        "billable_days",
        "billable_units",
        "total_payout",
    ):
        if payout_field in task:
            response[payout_field] = task[payout_field]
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
        "payout_basis": TASK_PAYOUT_POLICIES[details.category]["basis"],
        "payout_rate": details.budget,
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


@router.post("/{task_id}/start-otp")
def generate_task_start_otp(
    task_id: str,
    current_user: dict = Depends(require_role("client")),
):
    return _generate_task_otp(task_id, current_user, "start")


@router.post("/{task_id}/completion-otp")
def generate_task_completion_otp(
    task_id: str,
    current_user: dict = Depends(require_role("client")),
):
    return _generate_task_otp(task_id, current_user, "completion")


@router.post("/{task_id}/start")
def start_task(
    task_id: str,
    details: TaskOtpSubmission,
    current_user: dict = Depends(require_role("helper")),
):
    task = _verify_task_otp(task_id, current_user, "start", details.otp)
    return {
        "success": True,
        "message": "Task started successfully.",
        "task": _task_response(task, current_user),
    }


@router.post("/{task_id}/complete")
def complete_task(
    task_id: str,
    details: TaskOtpSubmission,
    current_user: dict = Depends(require_role("helper")),
):
    task = _verify_task_otp(task_id, current_user, "completion", details.otp)
    return {
        "success": True,
        "message": "Task completed successfully.",
        "task": _task_response(task, current_user),
    }


@router.post("/{task_id}/cancel")
def cancel_task(
    task_id: str,
    current_user: dict = Depends(require_role("client")),
):
    cancelled_at = datetime.now(timezone.utc)
    try:
        with database.client.start_session() as mongo_session:
            def cancel_task_transaction(session):
                task = tasks_collection.find_one(
                    {
                        "task_id": task_id,
                        "client_id": current_user["user_id"],
                    },
                    session=session,
                )
                if not task:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="Task not found.",
                    )
                if task["status"] not in ("open", "assigned"):
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Only open or accepted tasks can be cancelled.",
                    )
                if task["status"] == "assigned" and not task.get("assigned_helper_id"):
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="The assigned Helper could not be found for this task.",
                    )

                update_result = tasks_collection.update_one(
                    {
                        "task_id": task_id,
                        "client_id": current_user["user_id"],
                        "status": task["status"],
                    },
                    {
                        "$set": {
                            "status": "cancelled",
                            "cancelled_at": cancelled_at,
                        }
                    },
                    session=session,
                )
                if update_result.modified_count != 1:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="The task status changed. Refresh and try again.",
                    )

                if task["status"] == "assigned":
                    notification = task_cancelled_notification({
                        **task,
                        "cancelled_at": cancelled_at,
                    })
                    notifications_collection.insert_one(
                        notification,
                        session=session,
                    )

                return tasks_collection.find_one(
                    {"task_id": task_id},
                    session=session,
                )

            task = mongo_session.with_transaction(cancel_task_transaction)
    except HTTPException:
        raise

    return {
        "success": True,
        "message": "Task cancelled successfully.",
        "task": _task_response(task, current_user),
    }
