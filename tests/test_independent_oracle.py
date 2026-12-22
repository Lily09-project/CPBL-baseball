from random import Random

import pytest
from src.analytics.league import log5_win_probability, pythagorean_win_pct


def test_independent_odds_and_run_ratio():
    rng = Random(20261222)
    for _ in range(500):
        a, b = rng.randint(1, 999), rng.randint(1, 999)
        odds_ratio = (a / (1000 - a)) / (b / (1000 - b))
        assert log5_win_probability(a / 1000, b / 1000) == pytest.approx(odds_ratio / (1 + odds_ratio))
        for exponent in (1, 1.83, 2):
            expected = 1 / (1 + (b / a) ** exponent)
            assert pythagorean_win_pct(a, b, exponent) == pytest.approx(expected)
    with pytest.raises(ValueError):
        pythagorean_win_pct(-1, 0)
