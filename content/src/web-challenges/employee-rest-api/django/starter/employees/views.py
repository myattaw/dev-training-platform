# BEGIN EDITABLE: imports
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Employee
from .serializers import EmployeeSerializer
# END EDITABLE: imports


class EmployeeListView(APIView):
    def get(self, request):
        """GET /api/employees (provided): every employee, ordered by id."""
        employees = Employee.objects.order_by("id")
        return Response(EmployeeSerializer(employees, many=True).data)

    def post(self, request):
        """POST /api/employees: create an employee."""
        # BEGIN EDITABLE: create
        # TODO (task "Answer POST /api/employees"): validate with EmployeeSerializer,
        # answer 400 {"errors": ...}, 409 for a used email, or 201 with a Location header.
        return Response(status=status.HTTP_501_NOT_IMPLEMENTED)
        # END EDITABLE: create


class EmployeeDetailView(APIView):
    def get(self, request, pk):
        """GET /api/employees/<id>: one employee."""
        # BEGIN EDITABLE: get-by-id
        # TODO (task "Read one employee"): 200 with the employee, or 404 when there is none.
        return Response(status=status.HTTP_501_NOT_IMPLEMENTED)
        # END EDITABLE: get-by-id
