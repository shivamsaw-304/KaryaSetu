from app.databse.connection import database


users_collection = database["users"]
MAX_SERVICE_RADIUS_METERS = 20_000


def find_matching_helpers(task_location: dict):
    pipeline = [
        {
            "$geoNear": {
                "near": task_location,
                "key": "helper_profile.location",
                "distanceField": "distance_meters",
                "maxDistance": MAX_SERVICE_RADIUS_METERS,
                "spherical": True,
                "query": {
                    "role": "helper",
                    "helper_profile.is_available": True,
                    "helper_profile.location.type": "Point",
                },
            }
        },
        {
            "$match": {
                "$expr": {
                    "$lte": [
                        "$distance_meters",
                        {
                            "$multiply": [
                                "$helper_profile.service_radius_km",
                                1000,
                            ]
                        },
                    ]
                }
            }
        },
        {
            "$project": {
                "_id": 0,
                "user_id": 1,
                "distance_meters": 1,
            }
        },
    ]

    matches = []
    for helper in users_collection.aggregate(pipeline):
        helper_id = helper.get("user_id")
        distance_meters = helper.get("distance_meters")
        if helper_id and distance_meters is not None:
            matches.append({
                "helper_id": helper_id,
                "distance_km": round(float(distance_meters) / 1000, 1),
            })
    return matches
