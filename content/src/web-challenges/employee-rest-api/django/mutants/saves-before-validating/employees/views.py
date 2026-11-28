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
        data = request.data if isinstance(request.data, dict) else {}
        if data.get("email") and not Employee.objects.filter(email__iexact=str(data["email"]).strip()).exists():
            Employee.objects.create(
                name=str(data.get("name", ""))[:100],
                email=str(data["email"]).strip().lower(),
                department=str(data.get("department", ""))[:20],
            )
        serializer = EmployeeSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        if Employee.objects.filter(email__iexact=serializer.validated_data["email"]).exists():
            return Response(
                {"errors": {"email": ["Email is already in use."]}}, status=status.HTTP_409_CONFLICT
            )
        employee = serializer.save()
        return Response(
            EmployeeSerializer(employee).data,
            status=status.HTTP_201_CREATED,
            headers={"Location": f"/api/employees/{employee.pk}"},
        )
        # END EDITABLE: create


class EmployeeDetailView(APIView):
    def get(self, request, pk):
        """GET /api/employees/<id>: one employee."""
        # BEGIN EDITABLE: get-by-id
        employee = Employee.objects.filter(pk=pk).first()
        if employee is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(EmployeeSerializer(employee).data)
        # END EDITABLE: get-by-id
