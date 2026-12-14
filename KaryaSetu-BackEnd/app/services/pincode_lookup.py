import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


class PincodeLookupError(RuntimeError):
    pass


class PincodeNotFound(ValueError):
    pass


def get_pincode_offices(pincode: str):
    request = Request(
        f"https://api.postalpincode.in/pincode/{pincode}",
        headers={"Accept": "application/json"},
    )

    try:
        with urlopen(request, timeout=8) as response:
            data = json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError, OSError) as error:
        raise PincodeLookupError("Postal lookup service is unavailable.") from error
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise PincodeLookupError("Postal lookup returned an invalid response.") from error

    if (
        not isinstance(data, list)
        or not data
        or not isinstance(data[0], dict)
        or data[0].get("Status") != "Success"
    ):
        raise PincodeNotFound("No matching postal areas were found for this PIN code.")

    post_offices = data[0].get("PostOffice") or []
    offices = []
    for office in post_offices:
        if not isinstance(office, dict):
            continue
        name = office.get("Name")
        district = office.get("District")
        state = office.get("State")
        if name and district and state:
            offices.append({
                "name": name,
                "district": district,
                "state": state,
            })

    if not offices:
        raise PincodeNotFound("No matching postal areas were found for this PIN code.")

    return {
        "pincode": pincode,
        "offices": sorted(
            offices,
            key=lambda office: (office["district"], office["state"], office["name"]),
        ),
    }
