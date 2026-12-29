import pytest
from django.core.exceptions import ImproperlyConfigured
from django.http import HttpResponse
from django.test import RequestFactory

from Imboni.response_privacy import PrivateResponseMiddleware, sanitize_event
from Imboni.production import validate_production


def production_options():
    return dict(secret='sample-secret-for-unit-tests-only-' * 2, password='test-only-password',
                hosts=['.school.example'], debug=False, redirect=True)


def test_production_allows_school_subdomains():
    validate_production(**production_options())


@pytest.mark.parametrize('changes', [
    {'secret': 'build'}, {'secret': 'django-insecure-' + 'sample' * 12},
    {'password': 'imboni'}, {'password': 'change-me-strong-db-password'},
    {'hosts': ['*']}, {'hosts': []}, {'debug': True}, {'redirect': False},
])
def test_production_rejects_insecure_defaults(changes):
    options = production_options() | changes
    with pytest.raises(ImproperlyConfigured) as error:
        validate_production(**options)
    assert options['secret'] not in str(error.value)
    assert options['password'] not in str(error.value)


@pytest.mark.parametrize('path, authenticated, status', [
    ('/imboni/auth/login/', False, 200),
    ('/imboni/school/help/', True, 200),
    ('/imboni/school/help/', False, 403),
    ('/media/records/document.pdf', False, 404),
    ('/admin/login/', False, 200),
    ('/other/', True, 200),
])
def test_private_responses_cannot_be_cached(path, authenticated, status):
    headers = {'Authorization': 'Bearer example'} if authenticated else {}
    request = RequestFactory().get(path, headers=headers)
    response = HttpResponse(status=status, headers={'Cache-Control': 'public, max-age=300'})
    result = PrivateResponseMiddleware(lambda _: response)(request)
    assert result['Cache-Control'] == 'private, no-store'
    assert result.status_code == status


def test_preserve_static_asset_cache():
    request = RequestFactory().get('/static/admin/css/base.css')
    response = HttpResponse(headers={'Cache-Control': 'public, max-age=300'})
    assert PrivateResponseMiddleware(lambda _: response)(request)['Cache-Control'] == 'public, max-age=300'


def test_monitoring_omits_request_and_task_data():
    event = {
        'request': {'url': '/reset/sample-private'}, 'extra': {'args': ['sample-private']},
        'exception': {'values': [{'type': 'ValueError', 'value': 'sample-private'}]},
        'spans': [{'op': 'db', 'description': 'sample-private', 'data': {'id': 'sample-private'}}],
        'breadcrumbs': {'values': [{'message': 'sample-private'}]},
    }
    result = sanitize_event(event, {})
    assert 'sample-private' not in str(result)
    assert result['exception']['values'][0]['type'] == 'ValueError'
