import pandas as pd
import numpy as np
from sklearn.preprocessing import OneHotEncoder, LabelEncoder, StandardScaler, MinMaxScaler
from sklearn.impute import KNNImputer
from sklearn.decomposition import PCA
from scipy import stats
import datetime
import re
from datetime import datetime
from sklearn.ensemble import IsolationForest


# -----------------------
# 1️⃣ Cleaning & Imputation (GLOBAL)
# -----------------------

def impute_missing_values(df, strategy_numeric='median', strategy_categorical='mode', use_knn=False, n_neighbors=5):
    df = df.copy()
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = df.select_dtypes(include=['object', 'category']).columns.tolist()

    # Categorical imputation
    for col in categorical_cols:
        if strategy_categorical == 'mode':
            df[col] = df[col].fillna(df[col].mode()[0] if not df[col].mode().empty else 'Unknown')
        elif strategy_categorical == 'unknown':
            df[col] = df[col].fillna('Unknown')

    # Numeric imputation
    if use_knn and numeric_cols:
        scaler = MinMaxScaler()
        df_scaled = scaler.fit_transform(df[numeric_cols])
        imputer = KNNImputer(n_neighbors=n_neighbors)
        df[numeric_cols] = scaler.inverse_transform(imputer.fit_transform(df_scaled))
    else:
        for col in numeric_cols:
            if strategy_numeric == 'median':
                df[col] = df[col].fillna(df[col].median())
            elif strategy_numeric == 'mean':
                df[col] = df[col].fillna(df[col].mean())
            elif strategy_numeric == 'zero':
                df[col] = df[col].fillna(0)
    return df


def detect_and_handle_outliers(df, method=None, z_thresh=3):
    if method is None:
        return df
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    for col in numeric_cols:
        if method == 'zscore':
            z_scores = np.abs(stats.zscore(df[col], nan_policy='omit'))
            df.loc[z_scores > z_thresh, col] = np.sign(df.loc[z_scores > z_thresh, col]) * np.percentile(df[col], 95)
        elif method == 'iqr':
            Q1 = df[col].quantile(0.25)
            Q3 = df[col].quantile(0.75)
            IQR = Q3 - Q1
            lower = Q1 - 1.5 * IQR
            upper = Q3 + 1.5 * IQR
            df[col] = np.clip(df[col], lower, upper)
    return df


def convert_data_types(df):
    for col in df.columns:
        if df[col].dtype == 'object':
            try:
                df[col] = pd.to_datetime(df[col])
            except:
                pass
        elif df[col].dtype == 'float64':
            df[col] = df[col].astype(float)
        elif df[col].dtype == 'int64':
            df[col] = df[col].astype(int)
    return df


# -----------------------
# 2️⃣ Validation & Correction
# -----------------------

def remove_duplicates(df, apply=True):
    if apply:
        return df.drop_duplicates()
    return df


def standardize_categorical(df, apply=True):
    if not apply:
        return df
    cat_cols = df.select_dtypes(include=['object', 'category']).columns.tolist()
    for col in cat_cols:
        df[col] = df[col].astype(str).str.strip().str.title()
    return df


def correct_synonyms(df, mapping_dict=None):
    if not mapping_dict:
        return df
    for col, mapping in mapping_dict.items():
        if col in df.columns:
            df[col] = df[col].replace(mapping)
    return df


# -----------------------
# 3️⃣ Feature Engineering & Transformation
# -----------------------

def encode_categorical(df, apply_encoding=False, ordinal_mappings=None):
    if not apply_encoding:
        return df
    df_encoded = df.copy()
    cat_cols = df.select_dtypes(include=['object', 'category']).columns.tolist()
    for col in cat_cols:
        if ordinal_mappings and col in ordinal_mappings:
            order = ordinal_mappings[col]
            mapping = {k: i for i, k in enumerate(order)}
            df_encoded[col] = df_encoded[col].map(mapping).fillna(0)
        else:
            unique_vals = df[col].nunique()
            if unique_vals <= 10:
                dummies = pd.get_dummies(df[col], prefix=col, drop_first=True)
                df_encoded = pd.concat([df_encoded, dummies], axis=1)
                df_encoded.drop(columns=[col], inplace=True)
            else:
                freq_map = df[col].value_counts(normalize=True).to_dict()
                df_encoded[col] = df[col].map(freq_map)
    bool_cols = df_encoded.select_dtypes(include=['bool']).columns
    df_encoded[bool_cols] = df_encoded[bool_cols].astype(int)
    return df_encoded


def scale_numerical(df, method=None):
    if method is None:
        return df
    num_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    if not num_cols:
        return df
    df_scaled = df.copy()
    if method == 'standard':
        scaler = StandardScaler()
    elif method == 'minmax':
        scaler = MinMaxScaler()
    else:
        return df_scaled
    df_scaled[num_cols] = scaler.fit_transform(df_scaled[num_cols])
    return df_scaled


def select_features(df, variance_thresh=None):
    if variance_thresh is None:
        return df
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    low_var_cols = [c for c in numeric_cols if df[c].var() < variance_thresh]
    return df.drop(columns=low_var_cols)


# -----------------------
# 4️⃣ Field Validation & Anomaly Detection
# -----------------------

import re
import pandas as pd
from datetime import datetime

def validate_special_fields(df: pd.DataFrame, user_fields) -> pd.DataFrame:
    """
    Validates domain-specific structured fields such as Aadhaar, PAN, Email, Phone, etc.
    Adds new columns like 'is_valid_<field>' indicating validation success (True/False).
    """
    df_copy = df.copy()

    # -------------------- Aadhaar --------------------
    if hasattr(user_fields, 'aadhaar') and user_fields.aadhaar in df_copy.columns:
        def valid_aadhaar(x):
            return bool(re.fullmatch(r'\d{12}', str(x).strip()))
        df_copy['is_valid_aadhaar'] = df_copy[user_fields.aadhaar].apply(valid_aadhaar)

    # -------------------- PAN --------------------
    if hasattr(user_fields, 'pan') and user_fields.pan in df_copy.columns:
        def valid_pan(x):
            return bool(re.fullmatch(r'[A-Z]{5}[0-9]{4}[A-Z]', str(x).strip().upper()))
        df_copy['is_valid_pan'] = df_copy[user_fields.pan].apply(valid_pan)

    # -------------------- DOB --------------------
    if hasattr(user_fields, 'dob') and user_fields.dob in df_copy.columns:
        df_copy[user_fields.dob] = pd.to_datetime(df_copy[user_fields.dob], errors='coerce')
        df_copy['is_valid_dob'] = df_copy[user_fields.dob].notnull()

    # -------------------- Age --------------------
    if hasattr(user_fields, 'age') and user_fields.age in df_copy.columns:
        df_copy['is_valid_age'] = df_copy[user_fields.age].apply(
            lambda x: pd.notnull(x) and 0 <= float(x) <= 120
        )

    # -------------------- Cross-Check: Age vs DOB --------------------
    if (
        hasattr(user_fields, 'dob') and user_fields.dob in df_copy.columns and
        hasattr(user_fields, 'age') and user_fields.age in df_copy.columns
    ):
        current_year = datetime.now().year
        def age_dob_consistent(row):
            try:
                if pd.notnull(row[user_fields.dob]) and pd.notnull(row[user_fields.age]):
                    return abs((current_year - row[user_fields.dob].year) - int(row[user_fields.age])) <= 1
                return True
            except Exception:
                return False
        df_copy['is_age_dob_consistent'] = df_copy.apply(age_dob_consistent, axis=1)

    # -------------------- Gender --------------------
    if hasattr(user_fields, 'gender') and user_fields.gender in df_copy.columns:
        valid_genders = ['Male', 'Female', 'Other']
        df_copy['is_valid_gender'] = df_copy[user_fields.gender].astype(str).str.title().isin(valid_genders)

    # -------------------- Gender vs Title --------------------
    if (
        hasattr(user_fields, 'gender') and user_fields.gender in df_copy.columns and
        hasattr(user_fields, 'title') and user_fields.title in df_copy.columns
    ):
        def gender_title_match(row):
            title = str(row[user_fields.title]).lower()
            gender = str(row[user_fields.gender]).lower()
            if 'mr' in title and gender != 'male':
                return False
            if ('mrs' in title or 'ms' in title or 'miss' in title) and gender != 'female':
                return False
            return True
        df_copy['is_gender_title_consistent'] = df_copy.apply(gender_title_match, axis=1)

    # -------------------- Email --------------------
    if hasattr(user_fields, 'email') and user_fields.email in df_copy.columns:
        email_regex = r'^[\w\.-]+@[\w\.-]+\.\w+$'
        df_copy['is_valid_email'] = df_copy[user_fields.email].astype(str).apply(
            lambda x: bool(re.fullmatch(email_regex, x.strip()))
        )

    # -------------------- Phone --------------------
    if hasattr(user_fields, 'phone') and user_fields.phone in df_copy.columns:
        df_copy['is_valid_phone'] = df_copy[user_fields.phone].astype(str).apply(
            lambda x: bool(re.fullmatch(r'[6-9]\d{9}$', x.strip()))
        )

    # -------------------- Pincode / Zipcode --------------------
    if hasattr(user_fields, 'pincode') and user_fields.pincode in df_copy.columns:
        df_copy['is_valid_pincode'] = df_copy[user_fields.pincode].astype(str).apply(
            lambda x: bool(re.fullmatch(r'\d{6}$', x.strip()))
        )

    # -------------------- State --------------------
    if hasattr(user_fields, 'state') and user_fields.state in df_copy.columns:
        df_copy['is_valid_state'] = df_copy[user_fields.state].astype(str).apply(
            lambda x: bool(re.fullmatch(r'^[A-Za-z\s]{2,50}$', x.strip()))
        )

    # -------------------- City --------------------
    if hasattr(user_fields, 'city') and user_fields.city in df_copy.columns:
        df_copy['is_valid_city'] = df_copy[user_fields.city].astype(str).apply(
            lambda x: bool(re.fullmatch(r'^[A-Za-z\s]{2,50}$', x.strip()))
        )

    # -------------------- Income --------------------
    if hasattr(user_fields, 'income') and user_fields.income in df_copy.columns:
        df_copy['is_valid_income'] = df_copy[user_fields.income].apply(
            lambda x: pd.notnull(x) and isinstance(x, (int, float)) and x >= 0
        )

    return df_copy



# -----------------------
# 5️⃣ Flexible Versions (Per-column Control)
# -----------------------

def impute_missing_values_flexible(df, global_numeric='none', global_categorical='none',
                                   per_col_map=None, use_knn=False, n_neighbors=5):
    df = df.copy()
    per_col_map = per_col_map or {}
    num_cols = df.select_dtypes(include=[np.number]).columns
    cat_cols = df.select_dtypes(include=['object', 'category']).columns

    for col in cat_cols:
        method = per_col_map.get(col)
        if method == 'mode':
            df[col] = df[col].fillna(df[col].mode()[0] if not df[col].mode().empty else 'Unknown')
        elif method == 'unknown':
            df[col] = df[col].fillna('Unknown')

    for col in num_cols:
        method = per_col_map.get(col)
        if method == 'mean':
            df[col] = df[col].fillna(df[col].mean())
        elif method == 'median':
            df[col] = df[col].fillna(df[col].median())
        elif method == 'zero':
            df[col] = df[col].fillna(0)

    if use_knn and len(num_cols) > 0:
        scaler = MinMaxScaler()
        scaled = scaler.fit_transform(df[num_cols])
        imputer = KNNImputer(n_neighbors=n_neighbors)
        df[num_cols] = scaler.inverse_transform(imputer.fit_transform(scaled))

    return df


def detect_and_handle_outliers_flexible(df, global_method='none', per_col_map=None, z_thresh=3):
    df = df.copy()
    per_col_map = per_col_map or {}
    num_cols = df.select_dtypes(include=[np.number]).columns
    cat_cols = df.select_dtypes(include=['object', 'category']).columns

    for col in num_cols:
        method = per_col_map.get(col, global_method)
        if method == 'zscore':
            z_scores = np.abs(stats.zscore(df[col], nan_policy='omit'))
            df.loc[z_scores > z_thresh, col] = np.sign(df.loc[z_scores > z_thresh, col]) * np.percentile(df[col].dropna(), 95)
        elif method == 'iqr':
            Q1, Q3 = df[col].quantile(0.25), df[col].quantile(0.75)
            IQR = Q3 - Q1
            df[col] = np.clip(df[col], Q1 - 1.5 * IQR, Q3 + 1.5 * IQR)

    for col in cat_cols:
        method = per_col_map.get(col, global_method)
        if method == 'mode':
            mode_val = df[col].mode()[0] if not df[col].mode().empty else None
            if mode_val:
                rare = df[col].value_counts()[df[col].value_counts() == 1].index
                df[col] = df[col].replace(rare, mode_val)
        elif method == 'frequency':
            freq_map = df[col].value_counts(normalize=True).to_dict()
            df[col] = df[col].map(freq_map)
        elif method == 'rare_category':
            rare = df[col].value_counts()[df[col].value_counts() < max(2, int(0.01 * len(df)))].index
            df[col] = df[col].replace(rare, 'Other')

    return df


def encode_categorical_flexible(df, per_col_map=None, ordinal_mappings=None):
    df_encoded = df.copy()
    per_col_map = per_col_map or {}
    ordinal_mappings = ordinal_mappings or {}
    cat_cols = df.select_dtypes(include=['object', 'category']).columns

    for col in cat_cols:
        method = per_col_map.get(col, 'none')
        if method == 'ordinal':
            if col in ordinal_mappings:
                order = ordinal_mappings[col]
                mapping = {k: i for i, k in enumerate(order)}
                df_encoded[col] = df_encoded[col].map(mapping).fillna(0)
            else:
                order = df_encoded[col].value_counts().index
                mapping = {k: i for i, k in enumerate(order)}
                df_encoded[col] = df_encoded[col].map(mapping).fillna(0)
        elif method == 'one_hot':
            dummies = pd.get_dummies(df_encoded[col], prefix=col, drop_first=True)
            df_encoded = pd.concat([df_encoded, dummies], axis=1)
            df_encoded.drop(columns=[col], inplace=True)

    return df_encoded

from sklearn.preprocessing import StandardScaler, MinMaxScaler
import numpy as np

def scale_numerical_flexible(df, global_method='none', per_col_map=None):
    """
    Safely scales numeric columns based on either global or per-column settings.
    Skips scaling entirely if 'none' or empty values are selected.
    """
    per_col_map = per_col_map or {}
    df_scaled = df.copy()

    # 🧩 Guard 1: Skip if user did not select scaling anywhere
    if (not global_method or global_method.lower() == "none") and all(
        (v is None) or (str(v).lower() in ["", "none"]) for v in per_col_map.values()
    ):
        print("⚙️ Skipping scaling (no method selected)")
        return df

    # Identify numeric columns, but skip ID-like and dummy columns
    num_cols = [
        c for c in df.select_dtypes(include=[np.number]).columns
        if c.lower() not in ("id", "index", "serial", "no")
        and not any(c.endswith(suffix) for suffix in ["_Male", "_Female", "_Yes", "_No"])
    ]

    for col in num_cols:
        method = per_col_map.get(col, global_method)
        if not method or str(method).lower() == "none":
            continue

        try:
            if method == "standard":
                scaler = StandardScaler()
                df_scaled[[col]] = scaler.fit_transform(df_scaled[[col]])
            elif method == "minmax":
                scaler = MinMaxScaler()
                df_scaled[[col]] = scaler.fit_transform(df_scaled[[col]])
            else:
                print(f"⚠️ Unknown scaling method '{method}' for column '{col}' — skipping")
        except Exception as e:
            print(f"⚠️ Scaling error on '{col}': {e}")

    print("✅ Scaling completed only for columns:", [
        c for c in num_cols if per_col_map.get(c, global_method) not in ("none", None, "")
    ])

    return df_scaled





