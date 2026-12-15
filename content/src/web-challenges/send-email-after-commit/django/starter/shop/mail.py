"""The mail server client (provided, read-only).

In this sandbox it is a fake: it records what it sends (GET
/api/_diagnostics/sent-emails) and can be told to fail (POST
/api/_diagnostics/mail-gateway). Sending is not transactional: once send()
returns, the customer has the email, whatever happens afterwards.
"""
import logging
import threading

log = logging.getLogger("shop.mail")


class MailDeliveryError(Exception):
    """The mail server refused or did not answer. Nothing was sent."""


_lock = threading.Lock()
_sent = []
_fail_next = 0
_fail_to = None


def send(to, subject, body):
    """Sends an email, or raises MailDeliveryError (then nothing was sent)."""
    global _fail_next
    with _lock:
        if _fail_next > 0 or to == _fail_to:
            if _fail_next > 0:
                _fail_next -= 1
            log.warning('Mail server unavailable: could not send "%s" to %s', subject, to)
            raise MailDeliveryError("Mail server unavailable")
        _sent.append({"to": to, "subject": subject, "body": body})
        log.info('Sent "%s" to %s', subject, to)


def sent(to=None):
    """Diagnostics: the emails sent so far (to one recipient when `to` is given)."""
    with _lock:
        return [dict(e) for e in _sent if to is None or e["to"] == to]


def configure(fail_next=0, fail_to=None):
    """Diagnostics: the next `fail_next` sends fail, and every send to `fail_to` fails."""
    global _fail_next, _fail_to
    with _lock:
        _fail_next = fail_next
        _fail_to = fail_to
