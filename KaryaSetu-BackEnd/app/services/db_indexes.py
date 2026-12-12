from pymongo import ASCENDING, DESCENDING, GEOSPHERE

from app.databse.connection import database


users_collection = database["users"]
tasks_collection = database["tasks"]
notifications_collection = database["notifications"]


def ensure_indexes():
    users_collection.create_index(
        [("location", GEOSPHERE)],
        name="client_location_2dsphere",
        partialFilterExpression={"location.type": "Point"},
    )
    users_collection.create_index(
        [("helper_profile.location", GEOSPHERE)],
        name="helper_profile_location_2dsphere",
        partialFilterExpression={"helper_profile.location.type": "Point"},
    )
    tasks_collection.create_index(
        [("location", GEOSPHERE)],
        name="task_location_2dsphere",
        partialFilterExpression={"location.type": "Point"},
    )
    tasks_collection.create_index("task_id", unique=True)
    tasks_collection.create_index(
        [("matching_helpers.helper_id", ASCENDING), ("status", ASCENDING)],
        name="matching_helpers_by_status",
    )
    notifications_collection.create_index("notification_id", unique=True)
    notifications_collection.create_index(
        [("recipient_id", ASCENDING), ("created_at", DESCENDING)],
        name="recipient_notifications_by_date",
    )
    notifications_collection.create_index(
        [("recipient_id", ASCENDING), ("is_read", ASCENDING)],
        name="recipient_notifications_by_read_status",
    )
