from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Account",
            fields=[
                ("id", models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("username", models.CharField(max_length=50, unique=True)),
                ("display_name", models.CharField(max_length=60)),
                ("email", models.EmailField(max_length=254)),
                ("phone", models.CharField(blank=True, max_length=30, null=True)),
                ("marketing_opt_in", models.BooleanField(default=False)),
                (
                    "role",
                    models.CharField(
                        choices=[("customer", "Customer"), ("admin", "Administrator")], default="customer", max_length=20
                    ),
                ),
                ("credit_limit_cents", models.BigIntegerField(default=0)),
                ("balance_cents", models.BigIntegerField(default=0)),
                ("email_verified", models.BooleanField(default=False)),
            ],
            options={"ordering": ["id"]},
        ),
    ]
