"""Fungsi bantu bersama untuk notebook dan aplikasi Streamlit."""
import numpy as np
import pandas as pd

# Nama kolom asli (urutan sama dengan file Concrete_Data.xls) -> nama singkat
RAW_TO_SHORT = {
    0: "cement", 1: "slag", 2: "fly_ash", 3: "water",
    4: "superplasticizer", 5: "coarse_agg", 6: "fine_agg",
    7: "age", 8: "strength",
}
FEATURES = ["cement", "slag", "fly_ash", "water",
            "superplasticizer", "coarse_agg", "fine_agg", "age"]
TARGET = "strength"
LABELS = {
    "cement": "Semen (kg/m³)",
    "slag": "Blast Furnace Slag (kg/m³)",
    "fly_ash": "Fly Ash (kg/m³)",
    "water": "Air (kg/m³)",
    "superplasticizer": "Superplasticizer (kg/m³)",
    "coarse_agg": "Agregat Kasar (kg/m³)",
    "fine_agg": "Agregat Halus (kg/m³)",
    "age": "Umur Beton (hari)",
}


def load_data(path="data/Concrete_Data.xls"):
    """Membaca dataset .xls langsung dengan xlrd dan mengganti nama kolom menjadi singkat."""
    import xlrd
    book = xlrd.open_workbook(str(path))
    sheet = book.sheet_by_index(0)
    rows = [[sheet.cell_value(r, c) for c in range(sheet.ncols)] for r in range(1, sheet.nrows)]
    df = pd.DataFrame(rows, columns=[RAW_TO_SHORT[i] for i in range(sheet.ncols)], dtype=float)
    df["age"] = df["age"].astype(int)
    return df


def add_features(X):
    """Feature engineering: rasio air/semen dan log umur beton."""
    X = pd.DataFrame(X).copy()
    X["w_c_ratio"] = X["water"] / X["cement"]
    X["w_b_ratio"] = X["water"] / (X["cement"] + X["slag"] + X["fly_ash"])
    X["log_age"] = np.log1p(X["age"])
    return X


AGE_LABELS = ["1–7", "8–28", "29–90", "91–365"]


def age_groups(age):
    return pd.cut(age, [0, 7, 28, 90, 365], labels=AGE_LABELS)


def conformal_quantile(scores, alpha=0.1):
    scores = np.asarray(scores, dtype=float)
    if scores.ndim != 1 or not len(scores) or not np.isfinite(scores).all() or (scores < 0).any() or not 0 < alpha < 1:
        raise ValueError("Skor konformal harus hingga, nonnegatif; 0 < alpha < 1.")
    k = int(np.ceil((len(scores) + 1) * (1 - alpha)))
    if k > len(scores):
        raise ValueError("Sampel kalibrasi terlalu sedikit untuk level yang diminta.")
    return float(np.sort(scores)[k-1])


def validate_features(rows):
    if not isinstance(rows, list) or not 1 <= len(rows) <= 500:
        raise ValueError("Masukkan 1–500 baris campuran.")
    try:
        frame = pd.DataFrame(rows)[FEATURES].astype(float)
    except (KeyError, TypeError, ValueError) as exc:
        raise ValueError("Delapan kolom wajib lengkap dan numerik: " + ", ".join(FEATURES)) from exc
    if not np.isfinite(frame.to_numpy()).all() or (frame < 0).any().any():
        raise ValueError("Nilai harus hingga, tidak kosong, dan tidak negatif.")
    if (frame.cement <= 0).any() or (frame.water <= 0).any():
        raise ValueError("Semen dan air harus lebih besar dari nol.")
    if ((frame.age < 1) | (frame.age > 365) | (frame.age % 1 != 0)).any():
        raise ValueError("Umur harus bilangan bulat antara 1 dan 365 hari.")
    return frame


def corrected_difference(differences, test_train_ratio=0.25):
    """Approximate Nadeau–Bengio corrected resampled t, NOT iid-fold t."""
    from scipy.stats import t
    d = np.asarray(differences, dtype=float)
    if len(d) < 2 or not np.isfinite(d).all():
        raise ValueError("Minimal dua selisih hingga diperlukan.")
    mean = float(d.mean())
    se = float(np.sqrt((1/len(d)+test_train_ratio)*d.var(ddof=1)))
    margin = float(t.ppf(.975, len(d)-1)*se)
    p = float(2*t.sf(abs(mean/se), len(d)-1)) if se else float(mean == 0)
    return {"delta":mean,"ci_low":mean-margin,"ci_high":mean+margin,"p":p,"se_corrected":se}



def feature_groups(df):
    """Exact X identity, without target-dependent grouping or rounding."""
    return pd.Series(pd.MultiIndex.from_frame(df[FEATURES]).factorize(sort=True)[0], index=df.index)


def analyze_duplicates(df):
    exact = df.drop_duplicates(subset=FEATURES + [TARGET])
    spans = df.groupby(FEATURES)[TARGET].agg(["min", "max"])
    spans = spans["max"] - spans["min"]
    return {
        "n_total": len(df),
        "n_exact_duplicates": len(df) - len(exact),
        "n_unique_exact": len(exact),
        "n_feature_duplicates": int(df.duplicated(subset=FEATURES).sum()),
        "n_unique_features": int(df[FEATURES].drop_duplicates().shape[0]),
        "n_conflicting_feature_groups": int((spans > 0).sum()),
        "max_target_span_mpa": float(spans.max()),
    }


def prepare_dedup_regimes(df):
    """Median of distinct measurements is a sensitivity study, not ground truth."""
    raw = df[FEATURES + [TARGET]].copy()
    exact = raw.drop_duplicates().copy()
    consolidated = exact.groupby(FEATURES, as_index=False, sort=False)[TARGET].median()
    return {"raw": raw, "exact_dedup": exact, "feature_consolidated": consolidated}


def split_leakage_free(df, test_size=0.2, random_state=42):
    """Split X groups; preserve distinct y replicates on unweighted evaluation."""
    from sklearn.model_selection import train_test_split
    groups = feature_groups(df)
    representatives = df.assign(_group=groups).drop_duplicates("_group")
    strata = pd.cut(representatives["age"], [0, 7, 28, 90, np.inf], labels=False)
    _, test_groups = train_test_split(representatives["_group"], test_size=test_size,
                                      random_state=random_state, stratify=strata)
    in_test = groups.isin(test_groups)
    return df.loc[~in_test].copy(), df.loc[in_test].drop_duplicates(subset=FEATURES + [TARGET]).copy()

