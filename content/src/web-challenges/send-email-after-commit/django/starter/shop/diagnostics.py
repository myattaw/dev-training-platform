"""Diagnostics (provided, read-only).

GET /api/_diagnostics/sent-emails?to=... lists what the fake mail server delivered, oldest first.
POST /api/_diagnostics/mail-gateway {"failNext": 2, "failTo": "x@example.com"} makes it fail
(both optional; {} makes it work again).
"""
from rest_framework.response import Response
from rest_framework.views import APIView

from . import mail


class SentEmailsView(APIView):
    def get(self, request):
        return Response(mail.sent(request.query_params.get("to")))


class MailGatewayView(APIView):
    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        fail_next = data.get("failNext") or 0
        fail_to = data.get("failTo")
        mail.configure(int(fail_next), fail_to)
        return Response({"failNext": int(fail_next), "failTo": fail_to})
