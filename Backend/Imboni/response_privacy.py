def sanitize_event(event, hint):
    """Keep error types and stack locations without request or task details."""
    for key in ('request', 'user', 'breadcrumbs', 'extra', 'message', 'logentry', 'transaction'):
        event.pop(key, None)
    if event.get('type') == 'transaction':
        event['transaction'] = 'Imboni API'
    for exception in (event.get('exception') or {}).get('values', []):
        exception.pop('value', None)
    for span in event.get('spans') or []:
        span.pop('description', None)
        span.pop('data', None)
    return event


class PrivateResponseMiddleware:
    """Keep private responses out of browser and shared HTTP caches."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if (request.headers.get('Authorization')
                or request.path_info.startswith(('/imboni/', '/admin/', '/media/'))):
            response['Cache-Control'] = 'private, no-store'
        return response
