import type { WebReferenceTopic } from '@pracstack/content-model';

/** HTTP concepts shared by every framework (original summaries; MDN for details). */
const mdn = (path: string) => `https://developer.mozilla.org/en-US/docs/Web/HTTP/${path}`;

const topic = (
  id: string,
  title: string,
  summary: string,
  docUrl: string,
  example?: string,
): WebReferenceTopic => ({
  id,
  title,
  source: 'language',
  section: 'HTTP',
  summary,
  docUrl,
  ...(example ? { example } : {}),
});

export const HTTP_TOPICS = {
  ok: topic(
    'http-200',
    '200 OK',
    'The request worked and the body holds the result: a resource, or a list of them.',
    mdn('Status/200'),
  ),
  created: topic(
    'http-201',
    '201 Created and the Location header',
    'A new resource was created. Send the new resource as the body and a `Location` header with the URL where it can be read, e.g. `/api/books/42`.',
    mdn('Status/201'),
    'HTTP/1.1 201 Created\nLocation: /api/books/42\nContent-Type: application/json\n\n{ "id": 42, "title": "Dune" }',
  ),
  noContent: topic(
    'http-204',
    '204 No Content',
    'The request worked and there is nothing to send back (often a delete).',
    mdn('Status/204'),
  ),
  badRequest: topic(
    'http-400',
    '400 Bad Request',
    'The client sent something the API cannot accept: invalid JSON, a missing field, a value that breaks a rule. Say what was wrong in the body so the client can fix it.',
    mdn('Status/400'),
  ),
  unauthorized: topic(
    'http-401',
    '401 Unauthorized',
    'No valid credentials were sent: the client is not known. Send a `WWW-Authenticate` header naming the scheme (e.g. `Bearer`).',
    mdn('Status/401'),
  ),
  forbidden: topic(
    'http-403',
    '403 Forbidden',
    'The client is known but not allowed to do this. Sending the same credentials again will not help.',
    mdn('Status/403'),
  ),
  notFound: topic(
    'http-404',
    '404 Not Found',
    'There is no resource at this URL (e.g. no employee with that id). Also used to hide resources a caller may not know exist.',
    mdn('Status/404'),
  ),
  conflict: topic(
    'http-409',
    '409 Conflict',
    'The request is well-formed but conflicts with the current state: a duplicate unique value, not enough stock. A business rule, not a validation error.',
    mdn('Status/409'),
  ),
  serverError: topic(
    'http-500',
    '500 Internal Server Error',
    'Something failed on the server. The body must not reveal internal details (exception messages, stack traces).',
    mdn('Status/500'),
  ),
  location: topic(
    'http-location',
    'Location header',
    'The URL of a newly created resource (with 201), relative or absolute.',
    mdn('Headers/Location'),
  ),
} as const;
