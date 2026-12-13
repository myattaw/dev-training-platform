"""Calls the carrier's rate API over HTTP."""
# BEGIN EDITABLE: imports
import http.client

from . import fake_carrier
from .quote_types import CarrierError, CarrierQuote
# END EDITABLE: imports


def fetch_quote(zip_code, weight_kg, timeout):
    """Asks the carrier for a rate. `timeout` (seconds) is how long this attempt may take.
    Raises CarrierError when the carrier gives no usable answer."""
    host, port, path = fake_carrier.rate_address(zip_code, weight_kg)
    try:
        # BEGIN EDITABLE: carrier-connect-timeout
        # A connection the carrier does not accept within 0.3 s will not come.
        conn = http.client.HTTPConnection(host, port, timeout=0.3)
        conn.connect()
        # END EDITABLE: carrier-connect-timeout
        try:
            # BEGIN EDITABLE: carrier-read-timeout
            # From now on every socket operation (send, each read) waits at most this attempt's time.
            conn.sock.settimeout(timeout)
            conn.request("GET", path, headers={"Accept": "application/json"})
            response = conn.getresponse()
            status, body = response.status, response.read()
            # END EDITABLE: carrier-read-timeout
        finally:
            conn.close()
    except (OSError, http.client.HTTPException) as e:
        # Socket timeouts (TimeoutError) and dropped connections (ConnectionError) are OSErrors.
        raise CarrierError(f"the carrier call failed: {e!r}") from e
    if status != 200:
        raise CarrierError(f"the carrier answered HTTP {status}")
    return CarrierQuote.from_json(body)
