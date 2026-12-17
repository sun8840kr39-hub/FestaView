"""Validated planning inputs: user plans are distinct from observed review evidence."""
FIELDS = {
    "eventName": ("우리 행사명", 200),
    "targetAudience": ("행사 대상", 1000),
    "venue": ("행사 장소", 1000),
    "purpose": ("작성 목적", 200),
    "keyGoals": ("중요 목표", 2000),
    "constraints": ("운영 제약 조건·예산", 4000),
    "draftScope": ("이번 초안의 범위", 500),
    "proposalLevel": ("제안 수준", 500),
    "evidenceStyle": ("후기 근거 활용", 500),
    "documentStatus": ("자료 상태", 500),
    "documentNote": ("자료 준비 메모", 2000),
}


def parse_event_conditions(body):
    value = body.get("event_conditions", {})
    if not isinstance(value, dict) or set(value) - set(FIELDS):
        raise ValueError("행사 조건의 항목과 형식을 확인해 주세요")
    result = {}
    for key, raw in value.items():
        if not isinstance(raw, str) or len(raw) > FIELDS[key][1]:
            raise ValueError(f"{FIELDS[key][0]}은 {FIELDS[key][1]}자 이하의 문자열로 입력해 주세요")
        if raw.strip():
            result[key] = raw.strip()
    purpose = body.get("draft_purpose", "")
    if not isinstance(purpose, str) or len(purpose) > FIELDS["purpose"][1]:
        raise ValueError("작성 목적의 형식을 확인해 주세요")
    if purpose.strip():
        if result.get("purpose") and result["purpose"] != purpose.strip():
            raise ValueError("행사 조건과 초안의 작성 목적이 다릅니다")
        result["purpose"] = purpose.strip()
    return result


def target_name(project, conditions):
    return conditions.get("eventName") or project.get("title") or "우리 행사"


def condition_summary(project, conditions):
    lines = [f"우리 행사: {target_name(project, conditions)}", f"참고 축제 후기 데이터: {project['festival_name']}"]
    lines += [f"{label}: {conditions[key]}" for key, (label, _) in FIELDS.items() if key in conditions and key != "eventName"]
    return "\n".join(lines)
