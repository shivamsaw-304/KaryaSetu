import json
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


NOMINATIM_URL = "https://nominatim.openstreetmap.org"
USER_AGENT = "KaryaSetu/1.0 (OpenStreetMap location search)"
_request_lock = threading.Lock()
_last_request_at = 0.0


class GeocodingServiceError(RuntimeError):
    pass


def _open_nominatim(request: Request):
    global _last_request_at
    with _request_lock:
        wait_seconds = 1 - (time.monotonic() - _last_request_at)
        if wait_seconds > 0:
            time.sleep(wait_seconds)
        _last_request_at = time.monotonic()
        return urlopen(request, timeout=10)


def _request(endpoint: str, params: dict):
    request = Request(
        f"{NOMINATIM_URL}/{endpoint}?{urlencode(params)}",
        headers={
            "Accept": "application/json",
            "User-Agent": USER_AGENT,
        },
    )
    try:
        with _open_nominatim(request) as response:
            return json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError, OSError) as error:
        raise GeocodingServiceError(
            "Address search is temporarily unavailable."
        ) from error
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise GeocodingServiceError(
            "Address search returned an invalid response."
        ) from error


def search_addresses(query: str):
    results = _request(
        "search",
        {
            "q": query,
            "format": "jsonv2",
            "addressdetails": 1,
            "limit": 5,
        },
    )
    if not isinstance(results, list):
        raise GeocodingServiceError("Address search returned an invalid response.")

    addresses = []
    for result in results:
        if not isinstance(result, dict):
            continue
        try:
            longitude = float(result["lon"])
            latitude = float(result["lat"])
            display_name = str(result["display_name"])
        except (KeyError, TypeError, ValueError):
            continue
        addresses.append({
            "address": display_name,
            "location": {
                "type": "Point",
                "coordinates": [longitude, latitude],
            },
        })
    return addresses


def reverse_geocode(latitude: float, longitude: float):
    result = _request(
        "reverse",
        {
            "lat": latitude,
            "lon": longitude,
            "format": "jsonv2",
            "addressdetails": 1,
            "zoom": 18,
        },
    )
    if not isinstance(result, dict) or not result.get("display_name"):
        raise GeocodingServiceError("No address was found for this map location.")
    return {
        "address": str(result["display_name"]),
        "location": {
            "type": "Point",
            "coordinates": [longitude, latitude],
        },
    }
