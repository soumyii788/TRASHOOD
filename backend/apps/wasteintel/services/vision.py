"""
WasteIntel AI Vision service:
- Strict image upload validation via Pillow
- Live Vision AI integration via GEMINI_API_KEY or OPENAI_API_KEY (when configured)
- Clearly labelled deterministic DEMO_FALLBACK when live AI credentials are absent or unavailable
"""
import base64
import io
import json
import logging
import os
import urllib.error
import urllib.request
from decimal import Decimal

from django.conf import settings
from PIL import Image, UnidentifiedImageError
from rest_framework.exceptions import ValidationError

from apps.wasteintel.models import AnalysisMode, LanguageCode, WasteCategory
from apps.wasteintel.services.defaults import GUIDANCE_LIBRARY

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
ALLOWED_IMAGE_FORMATS = {'JPEG', 'PNG', 'WEBP'}
VALID_CATEGORIES = {choice for choice, _ in WasteCategory.choices}
CONFIDENCE_UNCERTAIN_THRESHOLD = 0.70

KEYWORD_HINTS = {
    WasteCategory.PLASTIC: ['plastic', 'bottle', 'pet', 'hdpe', 'polythene', 'wrapper', 'container', 'pouch', 'bucket'],
    WasteCategory.PAPER: ['paper', 'newspaper', 'book', 'magazine', 'notebook', 'receipt', 'document', 'sheet'],
    WasteCategory.CARDBOARD: ['cardboard', 'carton', 'box', 'corrugated', 'parcel', 'amazon', 'flipkart'],
    WasteCategory.METAL: ['metal', 'iron', 'steel', 'aluminium', 'aluminum', 'copper', 'brass', 'tin', 'can', 'wire', 'rod'],
    WasteCategory.GLASS: ['glass', 'jar', 'wine', 'beer', 'mirror', 'ketchup'],
    WasteCategory.EWASTE: ['e-waste', 'ewaste', 'phone', 'laptop', 'charger', 'cable', 'battery', 'pcb', 'circuit', 'keyboard', 'mouse', 'electronic'],
    WasteCategory.ORGANIC: ['organic', 'food', 'peel', 'fruit', 'vegetable', 'kitchen', 'leaf', 'leaves', 'garden', 'compost', 'wet'],
    WasteCategory.TEXTILES: ['textile', 'cloth', 'clothes', 'shirt', 'jeans', 'cotton', 'fabric', 'bedsheet', 'towel', 'garment'],
}

CATEGORY_LABELS = {
    WasteCategory.PLASTIC: {'en': 'Plastic', 'hi': 'प्लास्टिक', 'hinglish': 'Plastic'},
    WasteCategory.PAPER: {'en': 'Paper', 'hi': 'कागज', 'hinglish': 'Paper'},
    WasteCategory.CARDBOARD: {'en': 'Cardboard', 'hi': 'गत्ता (कार्डबोर्ड)', 'hinglish': 'Cardboard (Gatta)'},
    WasteCategory.METAL: {'en': 'Metal', 'hi': 'धातु (मेटल)', 'hinglish': 'Metal'},
    WasteCategory.GLASS: {'en': 'Glass', 'hi': 'कांच', 'hinglish': 'Glass (Kaanch)'},
    WasteCategory.EWASTE: {'en': 'E-Waste', 'hi': 'ई-कचरा (इलेक्ट्रॉनिक)', 'hinglish': 'E-Waste'},
    WasteCategory.ORGANIC: {'en': 'Organic Waste', 'hi': 'जैविक / गीला कचरा', 'hinglish': 'Organic / Wet Waste'},
    WasteCategory.TEXTILES: {'en': 'Textiles', 'hi': 'कपड़ा / टेक्सटाइल', 'hinglish': 'Textiles / Kapda'},
    WasteCategory.OTHER: {'en': 'Mixed / Other Waste', 'hi': 'मिश्रित कचरा', 'hinglish': 'Mixed / Other Waste'},
}

PROVIDER_NOTICES = {
    'en': 'Demo fallback mode active (no live AI vision API key configured or provider unreachable). Result is a heuristic estimate, not real vision inference.',
    'hi': 'डेमो फॉलबैक मोड सक्रिय है (लाइव AI विज़न API कुंजी उपलब्ध नहीं है)। यह वास्तविक AI विज़न परिणाम नहीं है, बल्कि एक अनुमानित डेमो विश्लेषण है।',
    'hinglish': 'Demo fallback mode active hai (live AI vision API key set nahi hai ya unreachable hai). Yeh real AI vision result nahi, balki ek transparent demo fallback hai.',
}


def validate_waste_image(uploaded_file):
    """
    Validate uploaded image extension, file size, and actual image integrity via Pillow.
    Returns (raw_bytes, mime_type, metadata_dict).
    """
    if uploaded_file is None:
        raise ValidationError({'image': 'An image file is required.'})

    name = getattr(uploaded_file, 'name', '') or ''
    ext = os.path.splitext(name.lower())[1]
    if ext not in ALLOWED_EXTENSIONS:
        raise ValidationError({
            'image': f'Unsupported image extension "{ext}". Allowed: .jpg, .jpeg, .png, .webp.'
        })

    max_mb = getattr(settings, 'WASTEINTEL_MAX_IMAGE_MB', 5)
    max_bytes = max_mb * 1024 * 1024
    if getattr(uploaded_file, 'size', 0) > max_bytes:
        raise ValidationError({'image': f'Image size must not exceed {max_mb} MB.'})

    uploaded_file.seek(0)
    raw_bytes = uploaded_file.read()
    uploaded_file.seek(0)
    if not raw_bytes:
        raise ValidationError({'image': 'Uploaded image file is empty.'})
    if len(raw_bytes) > max_bytes:
        raise ValidationError({'image': f'Image size must not exceed {max_mb} MB.'})

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            fmt = (img.format or '').upper()
            if fmt not in ALLOWED_IMAGE_FORMATS:
                raise ValidationError({'image': f'Unsupported image format "{fmt}".'})
            width, height = img.size
            rgb = img.convert('RGB').resize((32, 32))
            pixels = list(rgb.getdata())
            avg_r = sum(p[0] for p in pixels) / len(pixels)
            avg_g = sum(p[1] for p in pixels) / len(pixels)
            avg_b = sum(p[2] for p in pixels) / len(pixels)
    except ValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError({'image': 'Invalid or corrupted image file.'}) from exc

    mime_map = {
        'JPEG': 'image/jpeg',
        'PNG': 'image/png',
        'WEBP': 'image/webp',
    }
    metadata = {
        'width': width,
        'height': height,
        'format': fmt,
        'avg_rgb': [round(avg_r, 1), round(avg_g, 1), round(avg_b, 1)],
    }
    return raw_bytes, mime_map[fmt], metadata


def _build_vision_prompt(language, user_notes):
    lang_names = {
        LanguageCode.ENGLISH: 'English',
        LanguageCode.HINDI: 'Hindi (Devanagari script)',
        LanguageCode.HINGLISH: 'Hinglish (conversational Hindi written in Roman/Latin script)',
    }
    target_lang = lang_names.get(language, 'English')
    notes_clause = f'User notes: "{user_notes}".' if user_notes else 'No user notes provided.'
    return (
        'You are WasteIntel AI for TRASHOOD, an Indian waste intelligence and recycling platform. '
        'Analyze the waste item(s) in the image and respond ONLY with a valid JSON object (no markdown fences) '
        'with these exact keys:\n'
        '- "predicted_category": one of ["plastic", "paper", "cardboard", "metal", "glass", "e-waste", "organic", "textiles", "other"]\n'
        '- "confidence_score": float between 0.0 and 1.0\n'
        '- "is_uncertain": boolean (true if confidence_score < 0.70 or image shows mixed/unclear items)\n'
        f'- "uncertainty_explanation": string in {target_lang} explaining uncertainty or what to verify (empty string only if very confident)\n'
        f'- "segregation_guidance": string in {target_lang} with actionable sorting/cleaning steps\n'
        f'- "disposal_method": string in {target_lang} with safe disposal/collection advice\n'
        f'- "reuse_opportunities": array of 2-3 short strings in {target_lang}\n'
        f'- "analysis_summary": concise 1-2 sentence identification summary in {target_lang}\n'
        f'{notes_clause}'
    )


def _normalize_ai_payload(raw_json, *, language, mode, provider_name, notice=''):
    category = str(raw_json.get('predicted_category', WasteCategory.OTHER)).strip().lower()
    if category not in VALID_CATEGORIES:
        category = WasteCategory.OTHER

    try:
        conf = float(raw_json.get('confidence_score', 0.5))
    except (TypeError, ValueError):
        conf = 0.5
    conf = max(0.0, min(1.0, round(conf, 3)))

    is_uncertain = bool(raw_json.get('is_uncertain', conf < CONFIDENCE_UNCERTAIN_THRESHOLD))
    if conf < CONFIDENCE_UNCERTAIN_THRESHOLD:
        is_uncertain = True

    lib = GUIDANCE_LIBRARY.get(category, GUIDANCE_LIBRARY[WasteCategory.OTHER]).get(
        language, GUIDANCE_LIBRARY[WasteCategory.OTHER]['en']
    )

    reuse = raw_json.get('reuse_opportunities')
    if not isinstance(reuse, list) or not reuse:
        reuse = lib['reuse']
    else:
        reuse = [str(item) for item in reuse[:5]]

    return {
        'predicted_category': category,
        'confidence_score': Decimal(str(conf)).quantize(Decimal('0.001')),
        'is_uncertain': is_uncertain,
        'uncertainty_explanation': str(raw_json.get('uncertainty_explanation') or '').strip(),
        'segregation_guidance': str(raw_json.get('segregation_guidance') or lib['segregation']).strip(),
        'disposal_method': str(raw_json.get('disposal_method') or lib['disposal']).strip(),
        'reuse_opportunities': reuse,
        'analysis_summary': str(raw_json.get('analysis_summary') or '').strip(),
        'analysis_mode': mode,
        'provider_name': provider_name,
        'is_ai_fallback': mode == AnalysisMode.DEMO_FALLBACK,
        'provider_notice': notice,
        'raw_ai_metadata': raw_json,
    }


def _extract_json_object(text):
    cleaned = text.strip()
    if cleaned.startswith('```'):
        lines = cleaned.splitlines()
        if lines[0].startswith('```'):
            lines = lines[1:]
        if lines and lines[-1].startswith('```'):
            lines = lines[:-1]
        cleaned = '\n'.join(lines).strip()
    return json.loads(cleaned)


def _call_gemini_vision(image_bytes, mime_type, language, user_notes):
    api_key = getattr(settings, 'GEMINI_API_KEY', '')
    model = getattr(settings, 'GEMINI_VISION_MODEL', 'gemini-2.0-flash')
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}'
    b64 = base64.b64encode(image_bytes).decode('ascii')
    body = {
        'contents': [{
            'parts': [
                {'text': _build_vision_prompt(language, user_notes)},
                {'inline_data': {'mime_type': mime_type, 'data': b64}},
            ]
        }],
        'generationConfig': {
            'temperature': 0.2,
            'responseMimeType': 'application/json',
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
        method='POST',
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode('utf-8'))

    text = data['candidates'][0]['content']['parts'][0]['text']
    parsed = _extract_json_object(text)
    return _normalize_ai_payload(
        parsed,
        language=language,
        mode=AnalysisMode.AI_VISION,
        provider_name=f'gemini:{model}',
        notice='Analyzed by live Gemini Vision model.',
    )


def _call_openai_vision(image_bytes, mime_type, language, user_notes):
    api_key = getattr(settings, 'OPENAI_API_KEY', '')
    model = getattr(settings, 'OPENAI_VISION_MODEL', 'gpt-4o-mini')
    b64 = base64.b64encode(image_bytes).decode('ascii')
    body = {
        'model': model,
        'response_format': {'type': 'json_object'},
        'temperature': 0.2,
        'messages': [{
            'role': 'user',
            'content': [
                {'type': 'text', 'text': _build_vision_prompt(language, user_notes)},
                {'type': 'image_url', 'image_url': {'url': f'data:{mime_type};base64,{b64}'}},
            ],
        }],
    }
    req = urllib.request.Request(
        'https://api.openai.com/v1/chat/completions',
        data=json.dumps(body).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {api_key}',
        },
        method='POST',
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode('utf-8'))

    text = data['choices'][0]['message']['content']
    parsed = _extract_json_object(text)
    return _normalize_ai_payload(
        parsed,
        language=language,
        mode=AnalysisMode.AI_VISION,
        provider_name=f'openai:{model}',
        notice='Analyzed by live OpenAI Vision model.',
    )


def _demo_fallback_analysis(*, filename, user_notes, language, image_meta, fallback_reason=''):
    """
    Transparent, deterministic demo fallback when no live Vision AI API key is configured
    or when the external provider errors. Never pretends to be live AI inference.
    """
    combined_text = f'{filename} {user_notes}'.lower()
    matches = []
    for cat, words in KEYWORD_HINTS.items():
        score = sum(1 for w in words if w in combined_text)
        if score > 0:
            matches.append((cat, score))
    matches.sort(key=lambda item: item[1], reverse=True)

    avg_r, avg_g, avg_b = image_meta.get('avg_rgb', [128, 128, 128])
    if matches:
        predicted = matches[0][0]
        # Even with keyword match, keep confidence modest & honest in fallback mode
        confidence = 0.66 if len(matches) == 1 else 0.52
        hint_source = 'filename/notes heuristic'
    else:
        # Very light color-tone heuristic solely for deterministic demo variety
        if avg_g > avg_r + 18 and avg_g > avg_b + 12:
            predicted = WasteCategory.ORGANIC
        elif avg_b > avg_r + 15:
            predicted = WasteCategory.PLASTIC
        elif avg_r > avg_b + 22 and avg_g > avg_b + 10:
            predicted = WasteCategory.CARDBOARD
        else:
            predicted = WasteCategory.OTHER
        confidence = 0.42
        hint_source = 'basic image tone heuristic (no descriptive keywords)'

    is_uncertain = True  # Demo fallback is always flagged as requiring visual confirmation
    cat_label = CATEGORY_LABELS[predicted].get(language, CATEGORY_LABELS[predicted]['en'])

    uncertainty_texts = {
        'en': (
            f'Confidence is {int(confidence * 100)}% because WasteIntel is running in DEMO FALLBACK mode '
            f'using {hint_source}. Please verify the material manually or configure GEMINI_API_KEY / OPENAI_API_KEY for live vision AI.'
        ),
        'hi': (
            f'विश्वास स्तर {int(confidence * 100)}% है क्योंकि सिस्टम अभी डेमो फॉलबैक मोड ({hint_source}) में चल रहा है। '
            f'सही वर्गीकरण के लिए सामग्री की पुष्टि करें या लाइव विज़न AI कुंजी जोड़ें।'
        ),
        'hinglish': (
            f'Confidence {int(confidence * 100)}% hai kyunki WasteIntel abhi DEMO FALLBACK mode ({hint_source}) par chal raha hai. '
            f'Collector pickup par final material verify karega; live AI ke liye GEMINI_API_KEY ya OPENAI_API_KEY configure karein.'
        ),
    }

    summary_texts = {
        'en': f'Demo fallback estimate: likely {cat_label} ({int(confidence * 100)}% confidence — manual check advised).',
        'hi': f'डेमो फॉलबैक अनुमान: संभावित श्रेणी {cat_label} ({int(confidence * 100)}% विश्वास — जांच आवश्यक)।',
        'hinglish': f'Demo fallback estimate: lagbhag {cat_label} ({int(confidence * 100)}% confidence — verification recommended).',
    }

    lib = GUIDANCE_LIBRARY.get(predicted, GUIDANCE_LIBRARY[WasteCategory.OTHER]).get(
        language, GUIDANCE_LIBRARY[WasteCategory.OTHER]['en']
    )

    raw_meta = {
        'fallback_reason': fallback_reason or 'No AI vision API key configured',
        'hint_source': hint_source,
        'image_meta': image_meta,
        'keyword_matches': matches,
    }

    return _normalize_ai_payload(
        {
            'predicted_category': predicted,
            'confidence_score': confidence,
            'is_uncertain': is_uncertain,
            'uncertainty_explanation': uncertainty_texts.get(language, uncertainty_texts['en']),
            'segregation_guidance': lib['segregation'],
            'disposal_method': lib['disposal'],
            'reuse_opportunities': lib['reuse'],
            'analysis_summary': summary_texts.get(language, summary_texts['en']),
            'fallback_details': raw_meta,
        },
        language=language,
        mode=AnalysisMode.DEMO_FALLBACK,
        provider_name='deterministic-demo-fallback',
        notice=PROVIDER_NOTICES.get(language, PROVIDER_NOTICES['en']),
    )


def analyze_waste_image(*, image_bytes, mime_type, image_meta, filename='', user_notes='', language=LanguageCode.ENGLISH):
    """
    Analyze a validated waste image using a configured real AI vision provider
    (Gemini or OpenAI), falling back cleanly to a clearly labelled demo fallback.
    """
    gemini_key = getattr(settings, 'GEMINI_API_KEY', '').strip()
    openai_key = getattr(settings, 'OPENAI_API_KEY', '').strip()
    fallback_reason = ''

    if gemini_key:
        try:
            return _call_gemini_vision(image_bytes, mime_type, language, user_notes)
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, json.JSONDecodeError) as exc:
            logger.warning('Gemini vision call failed; falling back cleanly: %s', exc)
            fallback_reason = f'Gemini vision request failed: {type(exc).__name__}'

    if openai_key:
        try:
            return _call_openai_vision(image_bytes, mime_type, language, user_notes)
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, json.JSONDecodeError) as exc:
            logger.warning('OpenAI vision call failed; falling back cleanly: %s', exc)
            fallback_reason = f'OpenAI vision request failed: {type(exc).__name__}'

    return _demo_fallback_analysis(
        filename=filename,
        user_notes=user_notes,
        language=language,
        image_meta=image_meta,
        fallback_reason=fallback_reason,
    )
