import pandas as pd
import io
import numpy as np
from scipy.stats import zscore
import numpy as np
import pandas as pd
from scipy import stats
# --- Utility: Detect Missing Values ---
def recommend_numerical_imputation(df):
    recs, reasons = {}, {}
    for col in df.select_dtypes(include=["number"]).columns:
        missing_ratio = df[col].isnull().mean()
        if missing_ratio == 0: continue
        skew = df[col].skew()
        if abs(skew) < 0.5:
            method, reason = "mean_imputation", "Data approximately normal; mean preserves distribution."
        elif abs(skew) < 2:
            method, reason = "median_imputation", "Slightly skewed data; median is robust."
        else:
            method, reason = "knn_imputation", "Highly skewed or complex distribution; KNN can capture patterns."
        recs[col], reasons[col] = method, reason
    return recs, reasons

def recommend_categorical_imputation(df):
    recs, reasons = {}, {}
    for col in df.select_dtypes(include=["object", "category"]).columns:
        missing_ratio = df[col].isnull().mean()
        unique_count = df[col].nunique()
        if missing_ratio == 0: continue
        if missing_ratio > 0.4:
            method, reason = "drop_column", "Too many missing values; dropping may be better."
        elif unique_count < 10:
            method, reason = "mode_imputation", "Few unique values; mode keeps consistency."
        else:
            method, reason = "fill_with_unknown", "High cardinality; fill with 'Unknown' to preserve structure."
        recs[col], reasons[col] = method, reason
    return recs, reasons


def recommend_datetime_imputation(df):
    recs, reasons = {}, {}
    for col in df.select_dtypes(include=["datetime64"]).columns:
        missing_ratio = df[col].isnull().mean()
        if missing_ratio == 0: continue
        if df[col].is_monotonic_increasing:
            method, reason = "forward_fill", "Sequential time data; forward fill maintains continuity."
        else:
            method, reason = "median_or_drop", "Non-sequential timestamps; median or drop."
        recs[col], reasons[col] = method, reason
    return recs, reasons

def detect_outliers(df):
    numeric_df = df.select_dtypes(include=["number"])
    if numeric_df.empty:
        return {
            "outlier_count": {},
            "outlier_ratio": {},
            "method_recommendation": {}
        }

    # Compute Z-scores
    z_scores = (numeric_df - numeric_df.mean()) / numeric_df.std(ddof=0)
    outlier_mask = (z_scores.abs() > 3)

    # Count and ratio per column
    outlier_counts = outlier_mask.sum().to_dict()
    total = len(numeric_df)
    outlier_ratio = {col: (count / total) for col, count in outlier_counts.items()}

    # Recommendation logic
    method_recommendation = {}
    for col, ratio in outlier_ratio.items():
        if ratio == 0:
            method_recommendation[col] = "none"
        elif ratio < 0.01:
            method_recommendation[col] = "zscore"
        elif ratio >= 0.01:
            method_recommendation[col] = "iqr"
        else:
            method_recommendation[col] = "none"

    return {
        "outlier_count": outlier_counts,       # ✅ number of outlier rows per column
        "outlier_ratio": outlier_ratio,        # ✅ percentage (ratio)
        "method_recommendation": method_recommendation
    }


def recommend_encoding(df):
    recs = {}
    for col in df.select_dtypes(include=["object", "category"]).columns:
        unique_count = df[col].nunique()
        if unique_count <= 5:
            recs[col] = "one_hot_encoding"
        elif unique_count <= 20:
            recs[col] = "ordinal_encoding"
        else:
            recs[col] = "hash_encoding"
    return recs

def recommend_scaling(df):
    recs = {}
    for col in df.select_dtypes(include=["number"]).columns:
        if df[col].max() - df[col].min() > 1000:
            recs[col] = "standardization (Z-score)"
        else:
            recs[col] = "normalization (Min-Max)"
    return recs

async def analyze_structured(file):
    contents = await file.read()
    filename = file.filename.lower()

    # Load data
    try:
        if filename.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(contents))
        elif filename.endswith(".xlsx"):
            df = pd.read_excel(io.BytesIO(contents))
        elif filename.endswith(".json"):
            df = pd.read_json(io.BytesIO(contents))
        else:
            return {"error": "Unsupported format"}
    except Exception as e:
        return {"error": f"Failed to read file: {str(e)}"}

    # Summary info
    info = {
        "rows": int(len(df)),
        "columns": list(df.columns),
        "missing_columns": list(df.columns[df.isnull().any()]),
        "missing_percentage": float(df.isnull().sum().sum() / (df.shape[0] * df.shape[1]))
    }

    # Generate recommendations
    num_rec, num_reason = recommend_numerical_imputation(df)
    cat_rec, cat_reason = recommend_categorical_imputation(df)
    date_rec, date_reason = recommend_datetime_imputation(df)
    enc_rec = recommend_encoding(df)
    scale_rec = recommend_scaling(df)
    outliers = detect_outliers(df)

    # Combine reasoning
    reasoning = {**num_reason, **cat_reason, **date_reason}

    return {
        "status": "analysis_complete",
        "info": info,
        "recommendations": {
            "missing_values": {
                "numerical": num_rec,
                "categorical": cat_rec,
                "datetime": date_rec,
            },
            "encoding": enc_rec,
            "scaling": scale_rec,
            "outliers": outliers,
        },
        "reasoning": reasoning,
        "data_sample": df.head(5).to_dict(orient="records"),
    }
