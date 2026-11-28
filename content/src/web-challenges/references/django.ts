import type { WebReferenceTopic } from '@pracstack/content-model';

/**
 * Django 5.2 and Django REST Framework 3.16 reference topics for the in-IDE
 * panel: original, short explanations with generic examples and links to the
 * official documentation.
 */
const drf = (path: string) => `https://www.django-rest-framework.org/api-guide/${path}`;
const django = (path: string) => `https://docs.djangoproject.com/en/5.2/${path}`;

const t = (topic: WebReferenceTopic): WebReferenceTopic => topic;

export const DJANGO_TOPICS = {
  apiView: t({
    id: 'drf-api-view',
    title: 'APIView: one method per HTTP verb',
    source: 'framework',
    section: 'Mapping requests',
    summary:
      'An `APIView` subclass answers a URL; its `get`, `post`, `put`, `patch` and `delete` methods handle each verb. URL parameters (`<int:pk>` in urls.py) arrive as keyword arguments. `request.data` is the parsed JSON body; invalid JSON is answered with 400 by DRF.',
    signatures: [
      'def get(self, request, pk)',
      'def post(self, request)',
      'request.data',
      'request.query_params',
    ],
    docUrl: drf('views/'),
  }),
  response: t({
    id: 'drf-response',
    title: 'Response and status codes',
    source: 'framework',
    section: 'Returning HTTP responses',
    summary:
      '`Response(data, status=…, headers=…)` renders `data` as JSON. Use the named codes in `rest_framework.status` (`HTTP_201_CREATED`, `HTTP_400_BAD_REQUEST`, `HTTP_404_NOT_FOUND`, `HTTP_409_CONFLICT`, …). A `Location` header goes in `headers`.',
    signatures: [
      'Response(data=None, status=None, headers=None)',
      'status.HTTP_201_CREATED',
      'status.HTTP_409_CONFLICT',
    ],
    example:
      'return Response(BookSerializer(book).data, status=status.HTTP_201_CREATED,\n                headers={"Location": f"/api/books/{book.pk}"})',
    docUrl: drf('responses/'),
  }),
  serializerValidation: t({
    id: 'drf-serializer-validation',
    title: 'Serializer validation',
    source: 'framework',
    section: 'Validating input',
    summary:
      '`serializer = BookSerializer(data=request.data)`, then `serializer.is_valid()`: `False` fills `serializer.errors` with `{field: [messages]}` for every invalid field; `True` fills `serializer.validated_data`. `serializer.save()` creates the object from validated data.',
    signatures: [
      'is_valid(raise_exception=False)',
      'serializer.errors',
      'serializer.validated_data',
      'save()',
    ],
    docUrl: drf('serializers/#validation'),
  }),
  fieldValidation: t({
    id: 'drf-field-validation',
    title: 'validate_<field> methods',
    source: 'framework',
    section: 'Validating input',
    summary:
      'A serializer method `validate_title(self, value)` checks one field after its own field checks: return the (possibly cleaned) value, or raise `serializers.ValidationError("message")` to report it under that field.',
    example:
      'def validate_title(self, value):\n    if value.lower() == "untitled":\n        raise serializers.ValidationError("Choose a real title.")\n    return value',
    docUrl: drf('serializers/#field-level-validation'),
  }),
  charField: t({
    id: 'drf-char-field',
    title: 'CharField defaults',
    source: 'framework',
    section: 'Validating input',
    summary:
      'DRF `CharField`s trim surrounding whitespace (`trim_whitespace=True`), reject blank values (`allow_blank=False`), are required unless `required=False`, and enforce `max_length`. Model fields give ModelSerializer fields these settings.',
    docUrl: drf('fields/#charfield'),
  }),
  querysets: t({
    id: 'django-querysets',
    title: 'Querying models',
    source: 'framework',
    section: 'Data access',
    summary:
      '`Book.objects.filter(pk=pk).first()` gives one object or `None`; `.exists()` tests for any match; lookups like `title__iexact=value` (case-insensitive equals), `title__icontains=value` and `price__gte=value` filter; `.order_by("title", "-id")` sorts.',
    signatures: [
      'QuerySet.filter(**lookups)',
      'QuerySet.first()',
      'QuerySet.exists()',
      'QuerySet.order_by(*fields)',
      'Model.objects.get(**lookups)',
    ],
    docUrl: django('ref/models/querysets/'),
  }),
  transactions: t({
    id: 'django-transactions',
    title: 'transaction.atomic and F expressions',
    source: 'framework',
    section: 'Data access',
    summary:
      'Changes inside `with transaction.atomic():` are saved together or not at all (an exception rolls them back). `F("stock") - 2` updates a column from its own value in the database, without reading it first.',
    signatures: [
      'with transaction.atomic():',
      'Model.objects.filter(...).update(stock=F("stock") - quantity)',
    ],
    docUrl: django('topics/db/transactions/'),
  }),
  exceptionHandler: t({
    id: 'drf-exception-handler',
    title: 'Custom exception handler',
    source: 'framework',
    section: 'Errors',
    summary:
      'Set `REST_FRAMEWORK["EXCEPTION_HANDLER"]` to a function `(exc, context)` that returns a `Response` for an exception, or `None` to let Django answer (500). DRF\'s own `exception_handler(exc, context)` builds responses for framework exceptions (parse errors, 404, 405…).',
    signatures: ['def handler(exc, context) -> Response | None', 'exception_handler(exc, context)'],
    docUrl: drf('exceptions/#custom-exception-handling'),
  }),
  authentication: t({
    id: 'drf-authentication',
    title: 'Authentication classes',
    source: 'framework',
    section: 'Authentication and permissions',
    summary:
      'A `BaseAuthentication` subclass reads credentials in `authenticate(request)`: return `(user, auth)` when they are valid, `None` when there are none, or raise `AuthenticationFailed` when they are wrong. `authenticate_header` gives the `WWW-Authenticate` value used for 401.',
    signatures: ['def authenticate(self, request)', 'def authenticate_header(self, request)'],
    docUrl: drf('authentication/#custom-authentication'),
  }),
  permissions: t({
    id: 'drf-permissions',
    title: 'Permission classes',
    source: 'framework',
    section: 'Authentication and permissions',
    summary:
      '`has_permission(self, request, view)` decides for the whole view; returning `False` answers 401 (no credentials) or 403 (known user). Views list them in `permission_classes`.',
    signatures: [
      'def has_permission(self, request, view)',
      'permission_classes = [IsAuthenticated]',
    ],
    docUrl: drf('permissions/#custom-permissions'),
  }),
  pythonStrings: t({
    id: 'python-strings',
    title: 'Normalizing strings',
    source: 'language',
    section: 'Python',
    summary:
      '`value.strip()` removes surrounding whitespace, `value.lower()` lower-cases, `value in LIST` tests membership exactly (case-sensitive).',
    docUrl: 'https://docs.python.org/3/library/stdtypes.html#string-methods',
  }),
  decimal: t({
    id: 'python-decimal',
    title: 'Decimal for money',
    source: 'language',
    section: 'Python',
    summary:
      '`Decimal("19.99")` is exact; `value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)` rounds to cents. Build decimals from strings, not floats.',
    docUrl: 'https://docs.python.org/3/library/decimal.html',
  }),
} as const;
