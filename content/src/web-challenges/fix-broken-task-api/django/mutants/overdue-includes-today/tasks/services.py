"""Queries and business rules for tasks."""
# BEGIN EDITABLE: imports
from .clock import TODAY
from .models import DONE, Task
# END EDITABLE: imports


# BEGIN EDITABLE: services
def search_tasks(status=None, overdue_only=False):
    """Tasks ordered by id, optionally only those with a status and/or only the overdue ones."""
    tasks = Task.objects.order_by("id")
    if status is not None:
        tasks = tasks.filter(status=status)
    if overdue_only:
        tasks = tasks.filter(due_date__isnull=False, due_date__lte=TODAY).exclude(status=DONE)
    return tasks


def find_task(task_id):
    return Task.objects.filter(pk=task_id).first()


def set_status(task, status):
    """Changes the status of a task and returns the task."""
    task.status = status
    task.save(update_fields=["status"])
    return task
# END EDITABLE: services
