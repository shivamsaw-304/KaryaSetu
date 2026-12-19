from uuid import uuid4


def task_created_notifications(task: dict):
    notifications = []
    for match in task.get("matching_helpers", []):
        distance = match["distance_km"]
        notifications.append({
            "notification_id": f"NTF-{uuid4().hex.upper()}",
            "recipient_id": match["helper_id"],
            "task_id": task["task_id"],
            "title": f"New {task['category']} task nearby",
            "message": (
                f"{task['category']} · about {distance:.1f} km away · "
                f"{task['required_date']} · budget Rs. {task['budget']:,.0f}"
            ),
            "is_read": False,
            "created_at": task["created_at"],
        })
    return notifications


def task_accepted_notification(task: dict):
    return {
        "notification_id": f"NTF-{uuid4().hex.upper()}",
        "recipient_id": task["client_id"],
        "task_id": task["task_id"],
        "title": "Your task has been accepted",
        "message": (
            f"A Helper accepted your {task['category']} task "
            f"for {task['required_date']}."
        ),
        "is_read": False,
        "created_at": task["assigned_at"],
    }


def task_cancelled_notification(task: dict):
    return {
        "notification_id": f"NTF-{uuid4().hex.upper()}",
        "recipient_id": task["assigned_helper_id"],
        "task_id": task["task_id"],
        "title": "An accepted task was cancelled",
        "message": (
            f"The client cancelled the {task['category']} task "
            f"for {task['required_date']}."
        ),
        "is_read": False,
        "created_at": task["cancelled_at"],
    }
