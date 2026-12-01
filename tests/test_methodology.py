import numpy as np
import pandas as pd
import pytest
import utils


def test_feature_engineering_adds_binder_ratio_without_mutating_input():
    x = utils.load_data().iloc[:3][utils.FEATURES]
    before = x.copy()
    out = utils.add_features(x)
    assert 'w_b_ratio' in out
    assert np.allclose(out.w_b_ratio, x.water / (x.cement+x.slag+x.fly_ash))
    pd.testing.assert_frame_equal(x, before)


def test_conformal_uses_finite_sample_order_statistic_and_rejects_too_small():
    assert hasattr(utils, 'conformal_quantile')
    # n=9, ceil((n+1)*.9)=9 -> max, not interpolated percentile.
    assert utils.conformal_quantile(np.arange(1, 10), .1) == 9
    with pytest.raises(ValueError):
        utils.conformal_quantile([1,2,3], .1)


def test_age_groups_include_boundaries_and_long_ages():
    assert hasattr(utils, 'age_groups')
    assert utils.age_groups(pd.Series([1,7,8,28,29,90,91,365])).tolist() == ['1–7','1–7','8–28','8–28','29–90','29–90','91–365','91–365']


def test_prediction_validation_rejects_nan_negative_and_noninteger_age():
    assert hasattr(utils, 'validate_features')
    row = dict(cement=350,slag=100,fly_ash=0,water=180,superplasticizer=6,coarse_agg=970,fine_agg=770,age=28)
    assert len(utils.validate_features([row])) == 1
    for override in ({'cement':0},{'age':0},{'age':28.5},{'age':366},{'water':float('nan')},{'slag':-1},{'water':'oops'},{'water':float('inf')}):
        with pytest.raises(ValueError): utils.validate_features([{**row, **override}])
    with pytest.raises(ValueError): utils.validate_features([])
    with pytest.raises(ValueError): utils.validate_features([row]*501)


def test_corrected_pair_test_widens_ci_for_overlapping_folds():
    assert hasattr(utils, 'corrected_difference')
    dif = np.array([-.1,.2,-.3,.1,.3]*10)
    out = utils.corrected_difference(dif, test_train_ratio=.25)
    assert out['ci_low'] < out['delta'] < out['ci_high']
    naive = 1.96*dif.std(ddof=1)/np.sqrt(len(dif))
    assert out['ci_high']-out['delta'] > naive
