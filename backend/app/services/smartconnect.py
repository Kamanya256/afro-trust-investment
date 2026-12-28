"""Deterministic, explainable SmartConnect ranking."""
import re

INTENTS = {
    "hire": ("hire", "installer", "install", "repair", "technician", "contractor", "plumber", "painter", "designer"),
    "buy": ("buy", "purchase", "materials", "pipes", "cement", "paint", "tiles", "supplies"),
    "project": ("build", "renovate", "construction", "project", "house", "apartment"),
}

def tokens(value):
    return set(re.findall(r"[a-z0-9]+", (value or "").lower()))

def detect_intent(query):
    words = tokens(query)
    scores = {key: len(words.intersection(values)) for key, values in INTENTS.items()}
    best = max(scores, key=scores.get)
    return best if scores[best] else "explore"

def rank_provider(provider, query, category_weights=None, district_id=None):
    """Only rank eligible public profiles; eligibility is enforced by API query."""
    category_weights = category_weights or {}
    words = tokens(query)
    activities = provider.get("activities") or []
    overlap = max((len(words & tokens(a.get("category_name", "") + " " + (a.get("description") or ""))) for a in activities), default=0)
    relation = max((float(category_weights.get(str(a.get("category_id")), 0)) for a in activities), default=0)
    relevance = min(100, max(min(100, overlap * 35), relation * 100))
    location = 100 if district_id is not None and str(provider.get("district_id")) == str(district_id) else (50 if district_id is None else 0)
    # Do not invent ratings, availability, qualifications or experience.
    score = round(0.75 * relevance + 0.25 * location, 2)
    reasons = []
    if overlap: reasons.append("Service description matches your search")
    if relation: reasons.append("Related service category")
    if district_id is not None and location == 100: reasons.append("Serves the selected district")
    return {**provider, "match_score": score, "match_reasons": reasons}

PROJECT_STAGES = {
    "planning": ["land surveyor", "architect", "structural engineer", "quantity surveyor"],
    "foundation": ["building contractor", "excavation", "cement supplier", "aggregate supplier"],
    "construction": ["mason", "steelworker", "roofer", "building materials"],
    "installation": ["electrician", "plumber", "drainage contractor", "solar technician"],
    "finishing": ["painter", "interior designer", "tiler", "carpenter", "landscaper"],
}
