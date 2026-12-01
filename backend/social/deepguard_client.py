"""
DeepGuard API Client for VeriGram.

Integrates with the user's DeepGuard FastAPI service:
  POST {api_url}/api/v1/analyze/image
  Header: Authorization: Bearer <dg_api_key>
  Body: multipart/form-data with `file`
"""
import logging
import mimetypes
from pathlib import Path
from typing import Any

import requests
from django.utils import timezone

from .models import DeepGuardConfig

logger = logging.getLogger(__name__)

ASSESSMENT_MAP = {
    'likely_ai_generated': ('ai_generated', True),
    'likely_manipulated': ('manipulated', True),
    'suspicious': ('suspicious', True),
    'likely_authentic': ('authentic', False),
    'inconclusive': ('inconclusive', False),
}


def verify_image_with_deepguard(image_path: str, filename: str | None = None) -> dict[str, Any]:
    """
    Send an uploaded image to DeepGuard for AI-generation verification.
    Returns a normalized dict ready to apply to a Post model.
    """
    config = DeepGuardConfig.get_solo()

    if not config.is_enabled or not config.api_key.strip():
        return {
            'verification_status': 'unverified',
            'is_ai_flagged': False,
            'ai_assessment': 'unverified',
            'ai_confidence': 0.0,
            'ai_explanation': (
                'DeepGuard API key is not configured yet. Paste your DeepGuard API key '
                'in the DeepGuard Integration panel to enable automatic AI detection.'
            ),
            'ai_reasons': [],
            'deepguard_stages': {},
            'deepguard_request_id': '',
            'deepguard_processing_ms': 0,
            'verified_at': None,
        }

    base_url = config.api_url.rstrip('/')
    endpoint = f'{base_url}/api/v1/analyze/image'
    headers = {'Authorization': f'Bearer {config.api_key.strip()}'}

    file_name = filename or Path(image_path).name
    content_type, _ = mimetypes.guess_type(file_name)
    if not content_type:
        content_type = 'image/jpeg'

    try:
        with open(image_path, 'rb') as fp:
            files = {'file': (file_name, fp, content_type)}
            resp = requests.post(endpoint, headers=headers, files=files, timeout=30)

        if resp.status_code == 401:
            return _error_result(
                'DeepGuard rejected the API key (401 Unauthorized). '
                'Please check or regenerate your DeepGuard API key.'
            )
        if resp.status_code == 429:
            return _error_result(
                'DeepGuard API rate limit exceeded (429). Please check your monthly quota.'
            )
        if resp.status_code >= 400:
            return _error_result(
                f'DeepGuard returned HTTP {resp.status_code}: {resp.text[:250]}'
            )

        payload = resp.json()
        data = payload.get('data', payload)

        raw_assessment = data.get('assessment', 'inconclusive')
        status_val, is_flagged = ASSESSMENT_MAP.get(raw_assessment, ('inconclusive', False))

        return {
            'verification_status': status_val,
            'is_ai_flagged': is_flagged,
            'ai_assessment': raw_assessment,
            'ai_confidence': float(data.get('assessment_confidence', 0.0) or 0.0),
            'ai_explanation': data.get('assessment_explanation', ''),
            'ai_reasons': data.get('assessment_reasons', []) or [],
            'deepguard_stages': data.get('stages', {}) or {},
            'deepguard_request_id': data.get('request_id') or payload.get('request_id', ''),
            'deepguard_processing_ms': int(data.get('processing_time_ms', 0) or 0),
            'verified_at': timezone.now(),
        }

    except requests.exceptions.ConnectionError:
        return _error_result(
            f'Could not connect to DeepGuard server at {base_url}. '
            'Make sure your DeepGuard backend is running.'
        )
    except requests.exceptions.Timeout:
        return _error_result('DeepGuard verification timed out after 30 seconds.')
    except Exception as exc:
        logger.exception('Unexpected DeepGuard verification error')
        return _error_result(f'DeepGuard verification failed: {exc}')


def _error_result(message: str) -> dict[str, Any]:
    return {
        'verification_status': 'error',
        'is_ai_flagged': False,
        'ai_assessment': 'error',
        'ai_confidence': 0.0,
        'ai_explanation': message,
        'ai_reasons': [],
        'deepguard_stages': {},
        'deepguard_request_id': '',
        'deepguard_processing_ms': 0,
        'verified_at': timezone.now(),
    }


def apply_verification_to_post(post, result: dict[str, Any]) -> None:
    """Persist verification result fields onto a Post instance."""
    for field, value in result.items():
        setattr(post, field, value)
    post.save(update_fields=list(result.keys()))


def test_deepguard_connection(api_url: str, api_key: str) -> dict[str, Any]:
    """Check DeepGuard server health and basic API key format."""
    base_url = api_url.rstrip('/')
    try:
        resp = requests.get(f'{base_url}/api/v1/health', timeout=6)
        healthy = resp.status_code == 200
        health_data = resp.json() if healthy else {}
    except Exception as exc:
        return {
            'reachable': False,
            'key_format_valid': api_key.strip().startswith('dg_'),
            'message': f'Cannot reach DeepGuard at {base_url}: {exc}',
        }

    key_valid_fmt = api_key.strip().startswith('dg_')
    return {
        'reachable': healthy,
        'key_format_valid': key_valid_fmt,
        'health': health_data,
        'message': (
            'DeepGuard server is online and API key format looks valid.'
            if healthy and key_valid_fmt
            else 'DeepGuard server is online, but API key should start with "dg_".'
            if healthy
            else f'DeepGuard health check returned HTTP {resp.status_code}.'
        ),
    }

