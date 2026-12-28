def _find_quote(quote: str, pages: Mapping[int, _Text], stated_page: int) -> _Match | None:
    needle = _fold(quote).text
    if not needle:
        return None
    order = [stated_page, *(p for p in pages if p != stated_page)]
    order = [p for p in order if p in pages]
    for page in order:
        at = pages[page].text.find(needle)
        if at >= 0:
            return _Match(page, 100.0, at, at + len(needle))
    if len(needle) < EXACT_ONLY_BELOW:
        return None
    cutoff = FUZZY_CUTOFF if len(needle) >= 30 else FUZZY_CUTOFF_SHORT
    best: _Match | None = None
    for page in order:  # the stated page wins ties
        found = fuzz.partial_ratio_alignment(needle, pages[page].text, score_cutoff=cutoff)
        if found is not None and (best is None or found.score > best.score):
            best = _Match(page, found.score, found.dest_start, found.dest_end)
    return best
