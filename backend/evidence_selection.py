"""Validate the optional, explicit evidence scope of an action-generation request."""


def parse_evidence_selection(body, limit=30):
    if 'tag_ids' not in body and 'review_ids' not in body:
        return None  # Backwards compatibility for the team's existing workspace.
    result = {}
    for field in ('tag_ids', 'review_ids'):
        values = body.get(field)
        if not isinstance(values, list) or not values:
            raise ValueError(f'{field}는 비어 있지 않은 목록이어야 합니다.')
        if len(values) > limit:
            raise ValueError(f'{field}는 최대 {limit}개까지 선택할 수 있습니다.')
        if any(not isinstance(value, str) or not value.strip() or len(value) > 100 for value in values):
            raise ValueError(f'{field}의 ID 값이 올바르지 않습니다.')
        result[field] = list(dict.fromkeys(value.strip() for value in values))
    return result


def validate_evidence_rows(selection, rows):
    """Every requested review must belong to the project festival/category/tag scope."""
    if {row['review_id'] for row in rows} != set(selection['review_ids']):
        raise ValueError('선택한 후기 중 이 축제·운영 항목·세부 과제에 속하지 않는 근거가 있습니다.')
    actual_tags = {row['tag_id'] or 'untagged' for row in rows}
    if actual_tags != set(selection['tag_ids']):
        raise ValueError('선택한 과제마다 하나 이상의 부정 후기 근거가 필요합니다.')
