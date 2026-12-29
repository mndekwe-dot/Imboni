from django.core.exceptions import ImproperlyConfigured


def validate_production(*, secret, password, hosts, debug, redirect):
    """Check production configuration without including secrets in errors."""
    if debug or not redirect:
        raise ImproperlyConfigured('Production requires MY_DEBUG=False and SECURE_SSL_REDIRECT=True.')
    if not hosts or '*' in hosts:
        raise ImproperlyConfigured('Set ALLOWED_HOSTS to the deployment domains.')
    if (len(secret.strip()) < 50 or len(set(secret.strip())) < 5
            or secret.startswith(('django-insecure-', 'change-me-', 'ci-not-a-real-'))):
        raise ImproperlyConfigured('Set THE_SECRET_KEY to a private random value of at least 50 characters.')
    if password.strip().lower() in {'', 'imboni', 'change-me-strong-db-password'}:
        raise ImproperlyConfigured('Replace the default DATABASE_PASSWORD before starting production.')
