"""Diagnostics (provided): drive the rollout like the deploy pipeline would.

POST /api/_diagnostics/migrate/reset          back to release 1 (schema, seed data, release 1 running)
POST /api/_diagnostics/migrate/expand         call_command("migrate", "customers", "0002")
POST /api/_diagnostics/migrate/backfill       call_command("backfill_phone_numbers") (repeatable)
POST /api/_diagnostics/rollout/retire-legacy  stop the release 1 instances
POST /api/_diagnostics/migrate/contract       call_command("migrate", "customers", "0003")
GET  /api/_diagnostics/schema                 columns and rollout state

The contract is refused (409) while release 1 runs, and while any row has a NULL or different
`phone_number`: dropping `phone` then would lose data release 1 wrote.
"""
import logging
import threading

from django.core.management import call_command
from django.db import connection
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import rollout
from .management.commands.backfill_phone_numbers import BATCH_SIZE

log = logging.getLogger("customers.migration")
_lock = threading.Lock()


class Refused(Exception):
    def __init__(self, error, message, unsynced_rows=None):
        super().__init__(message)
        self.error = error
        self.unsynced_rows = unsynced_rows


def columns():
    with connection.cursor() as cursor:
        cursor.execute("PRAGMA table_info(customers)")
        return [row[1].lower() for row in cursor.fetchall()]


def unsynced_rows():
    """Rows whose new column is NULL or differs from the old one; None unless both columns exist."""
    cols = columns()
    if "phone" not in cols or "phone_number" not in cols:
        return None
    with connection.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) FROM customers WHERE phone_number IS NULL OR phone_number <> phone")
        return cursor.fetchone()[0]


def schema():
    cols = columns()
    unsynced = unsynced_rows()
    return {
        "rolloutPhase": rollout.phase(),
        "legacyRunning": rollout.legacy_running(),
        "columns": cols,
        "oldColumnPresent": "phone" in cols,
        "newColumnPresent": "phone_number" in cols,
        "unsyncedRows": unsynced,
        "inSync": unsynced == 0,
    }


def logged_sql(execute, sql, params, many, context):
    log.info("[migration] SQL: %s %s", sql, list(params) if params and not many else "")
    return execute(sql, params, many, context)


def reset():
    with connection.cursor() as cursor:
        cursor.execute("DROP TABLE IF EXISTS customers")
        cursor.execute("DELETE FROM django_migrations WHERE app = 'customers'")
    call_command("migrate", "customers", "0001", verbosity=0)
    rollout._set(phase=rollout.RELEASE_1, legacy_running=True)
    log.info("[migration] reset: release 1 schema customers(id, name, phone) with 7 customers; release 1 is running")
    return schema()


def require_expanded():
    if rollout.phase() == rollout.RELEASE_1:
        raise Refused("not-expanded", "Run the expand step first.")
    if rollout.phase() == rollout.CONTRACTED:
        raise Refused("already-contracted", "The contract step already ran.")


def expand():
    if rollout.phase() != rollout.RELEASE_1:
        raise Refused("already-expanded", "The expand step already ran.")
    log.info("[migration] expand: migrate customers 0002")
    with connection.execute_wrapper(logged_sql):
        call_command("migrate", "customers", "0002", verbosity=0)
    rollout._set(phase=rollout.EXPANDED)
    return {"phase": "expand", "applied": True, **schema()}


def backfill():
    require_expanded()
    counts = []

    def count_updates(execute, sql, params, many, context):
        result = execute(sql, params, many, context)
        if sql.lstrip().upper().startswith("UPDATE") and "customers" in sql:
            rows = context["cursor"].rowcount
            counts.append(rows)
            log.info("[migration] update #%s changed %s row(s): %s", len(counts), rows, sql)
        return result

    log.info("[migration] backfill: manage.py backfill_phone_numbers (batch size %s)", BATCH_SIZE)
    with connection.execute_wrapper(count_updates):
        call_command("backfill_phone_numbers")
    largest = max(counts, default=0)
    unsynced = unsynced_rows()
    log.info(
        "[migration] backfill: %s row(s) changed in %s update(s), largest %s; rows still out of sync: %s",
        sum(counts), len(counts), largest, unsynced,
    )
    return {
        "phase": "backfill",
        "rowsUpdated": sum(counts),
        "updateStatements": len(counts),
        "largestUpdate": largest,
        "batchSize": BATCH_SIZE,
        "withinBatchSize": largest <= BATCH_SIZE,
        "unsyncedRows": unsynced,
        "inSync": unsynced == 0,
    }


def retire_legacy():
    rollout._set(legacy_running=False)
    log.info("[migration] release 1 retired: its instances are stopped and no longer write `phone`")
    return schema()


def contract():
    require_expanded()
    if rollout.legacy_running():
        raise Refused(
            "legacy-still-running", "Release 1 still reads and writes `phone`: retire it before dropping the column."
        )
    unsynced = unsynced_rows()
    if unsynced is None or unsynced > 0:
        raise Refused(
            "unsynced-rows",
            "Some rows have no (or a different) value in the new column: dropping `phone` would lose data. "
            "Run the backfill again.",
            unsynced,
        )
    log.info("[migration] contract: migrate customers 0003")
    with connection.execute_wrapper(logged_sql):
        call_command("migrate", "customers", "0003", verbosity=0)
    rollout._set(phase=rollout.CONTRACTED)
    return {"phase": "contract", "applied": True, **schema()}


STEPS = {"reset": reset, "expand": expand, "backfill": backfill, "contract": contract}


class MigrateView(APIView):
    def post(self, request, step):
        if step not in STEPS:
            return Response(
                {"error": "unknown-step", "steps": "reset, expand, backfill, contract"},
                status=status.HTTP_404_NOT_FOUND,
            )
        with _lock:
            try:
                return Response(STEPS[step]())
            except Refused as refused:
                log.warning("[migration] refused: %s (%s)", refused.error, refused)
                body = {"error": refused.error, "message": str(refused)}
                if refused.unsynced_rows is not None:
                    body["unsyncedRows"] = refused.unsynced_rows
                return Response(body, status=status.HTTP_409_CONFLICT)
            except Exception as error:  # noqa: BLE001 - reported to the caller like a failed deploy step
                message = str(error).splitlines()[0] if str(error) else type(error).__name__
                log.error("[migration] step %s failed: %s: %s", step, type(error).__name__, message)
                return Response(
                    {"error": "migration-failed", "message": f"{type(error).__name__}: {message}"},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )


class RetireLegacyView(APIView):
    def post(self, request):
        with _lock:
            return Response(retire_legacy())


class SchemaView(APIView):
    def get(self, request):
        return Response(schema())
