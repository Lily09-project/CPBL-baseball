import pytest
from src.analytics.league import log5_win_probability, pythagorean_win_pct


def test_symmetric_and_unequal_run_expectations():
    assert pythagorean_win_pct(0, 0) == 0.5
    assert pythagorean_win_pct(6, 3, 2) == pytest.approx(0.8)
    with pytest.raises(ValueError):
        pythagorean_win_pct(-1, 3)
    for i in range(11):
        for j in range(11):
            a, b = i / 10, j / 10
            result = log5_win_probability(a, b)
            assert 0 <= result <= 1
            assert result + log5_win_probability(b, a) == pytest.approx(1)
