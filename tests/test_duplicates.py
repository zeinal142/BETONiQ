"""TDD Siklus 1: Audit duplikat eksak vs duplikat fitur dan pemisahan bebas leakage."""
import pytest
from utils import (
    load_data,
    FEATURES,
    TARGET,
    analyze_duplicates,
    prepare_dedup_regimes,
    split_leakage_free,
)


def test_analyze_duplicates_identifies_exact_and_conflicting_feature_duplicates():
    df = load_data("data/Concrete_Data.xls")
    report = analyze_duplicates(df)

    assert report["n_total"] == 1030
    assert report["n_exact_duplicates"] == 25
    assert report["n_unique_exact"] == 1005
    assert report["n_feature_duplicates"] == 34
    assert report["n_unique_features"] == 996
    assert report["n_conflicting_feature_groups"] == 9
    assert report["max_target_span_mpa"] == pytest.approx(32.9983, abs=1e-3)


def test_prepare_dedup_regimes_returns_three_consistent_datasets():
    df = load_data("data/Concrete_Data.xls")
    regimes = prepare_dedup_regimes(df)

    assert set(regimes.keys()) == {"raw", "exact_dedup", "feature_consolidated"}
    assert len(regimes["raw"]) == 1030
    assert len(regimes["exact_dedup"]) == 1005
    assert len(regimes["feature_consolidated"]) == 996
    # Pada feature_consolidated, tidak boleh ada dua baris dengan 8 fitur identik
    assert int(regimes["feature_consolidated"].duplicated(subset=FEATURES).sum()) == 0


def test_split_leakage_free_prevents_identical_feature_vectors_crossing_train_and_test():
    df = load_data("data/Concrete_Data.xls")
    train_df, test_df = split_leakage_free(df, test_size=0.2, random_state=42)

    train_sigs = set(train_df[FEATURES].round(6).itertuples(index=False, name=None))
    test_sigs = set(test_df[FEATURES].round(6).itertuples(index=False, name=None))
    assert train_sigs.isdisjoint(test_sigs)
    # Distinct measurements for identical X must NOT be discarded from evaluation.
    assert int(test_df.duplicated(subset=FEATURES + [TARGET]).sum()) == 0
    expected_test = df[df[FEATURES].apply(tuple, axis=1).isin(test_sigs)].drop_duplicates()
    assert len(expected_test) == len(test_df)
    assert TARGET in train_df.columns and TARGET in test_df.columns
