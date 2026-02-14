import pandas as pd
import numpy as np
import io, datetime
from utils.supabase_client import supabase
# ===========================
# ✅ Correct imports for all backend preprocessing helpers
# ===========================
from preprocessing.structured_validation import (
    remove_duplicates,
    impute_missing_values,
    detect_and_handle_outliers,
    convert_data_types,
    standardize_categorical,
    correct_synonyms,
    encode_categorical,
    scale_numerical,
    select_features,
    validate_special_fields,
    # Add the flexible, per-column versions too:
    impute_missing_values_flexible,
    detect_and_handle_outliers_flexible,
    encode_categorical_flexible,
    scale_numerical_flexible
)

from typing import Optional, List
import os

async def handle_structured_full(
    file,
    uploader: str,
    strategy_numeric: str = 'none',
    strategy_categorical: str = 'none',
    use_knn: bool = False,
    n_neighbors: int = 5,
    scaling_method: str = 'none',
    apply_encoding: bool = True,
    ordinal_mappings: dict = None,
    outlier_method: str = 'none',
    variance_thresh: float = None,
    n_components: float = None,
    apply_pca: float = None,
    user_fields: List[str] = None,

    # ---- new per-column maps ----
    per_col_impute_map: dict = None,
    per_col_encoding_map: dict = None,
    per_col_outlier_map: dict = None,
    per_col_scaling_map: dict = None,

):
    contents = await file.read()
    filename = file.filename.lower()

    try:
        if filename.endswith('.csv'):
            df = pd.read_csv(io.BytesIO(contents))
        elif filename.endswith('.xlsx'):
            df = pd.read_excel(io.BytesIO(contents))
        elif filename.endswith('.json'):
            df = pd.read_json(io.BytesIO(contents))
        else:
            return {"error": "Unsupported structured format"}
    except Exception as e:
        return {"error": f"Failed to read file: {str(e)}"}

    prelen = len(df)

# -------------------------------
# 2️⃣ Cleaning & Imputation
# -------------------------------
# 2️⃣ Cleaning & Imputation
  # -------------------------------
# 2️⃣ Cleaning & Imputation
# -------------------------------
    df = remove_duplicates(df)

    print(f"📦 strategy_numeric = {strategy_numeric}")
    print(f"📦 strategy_categorical = {strategy_categorical}")
    print(f"📦 scaling_method = {scaling_method}")
    print(f"📦 outlier_method = {outlier_method}")

    # ✅ Only apply fallbacks if the user left them blank (not if they said "none")
    if not strategy_numeric or strategy_numeric.strip().lower() in ["", "null"]:
        strategy_numeric = "median"
    if not strategy_categorical or strategy_categorical.strip().lower() in ["", "null"]:
        strategy_categorical = "mode"
    # Do NOT force scaling or outlier methods — honor "none"
    if scaling_method is None:
        scaling_method = "none"
    if outlier_method is None:
        outlier_method = "none"

    # -------------------------------
    # Flexible Imputation
    # -------------------------------
    df = impute_missing_values_flexible(
        df,
        global_numeric=strategy_numeric,
        global_categorical=strategy_categorical,
        per_col_map=(per_col_impute_map or {}),
        use_knn=use_knn,
        n_neighbors=n_neighbors
    )

    # -------------------------------
    # Outlier Handling
    # -------------------------------
    if outlier_method and outlier_method.lower() != "none":
        df = detect_and_handle_outliers_flexible(
            df,
            global_method=outlier_method,
            per_col_map=(per_col_outlier_map or {})
        )
    else:
        print("⚙️ Skipping outlier detection (method = none)")

    # -------------------------------
    # Encoding
    # -------------------------------
    if apply_encoding:
        df = encode_categorical_flexible(
            df,
            per_col_map=(per_col_encoding_map or {}),
            ordinal_mappings=(ordinal_mappings or {})
        )

    # -------------------------------
    # Scaling
    # -------------------------------
    if scaling_method and scaling_method.lower() != "none":
        df = scale_numerical_flexible(
            df,
            global_method=scaling_method,
            per_col_map=(per_col_scaling_map or {})
        )
    else:
        print("⚙️ Skipping scaling (method = none)")



    # -------------------------------
    # 5️⃣ Dimensionality Reduction
    df_final = select_features(df, variance_thresh=variance_thresh)

    # (Optional) PCA – only if explicitly requested and n_components provided
    # from preprocessing.structured_validation import apply_pca as _apply_pca
    # if apply_pca and n_components:
    #     df_final = _apply_pca(df_final, n_components=float(n_components))

    # -------------------------------
    # 🧩 Validate special fields (if any)
    if user_fields:
        try:
            df_final = validate_special_fields(df_final, user_fields)
        except Exception:
            # swallow errors if user_fields isn't a mapping object expected by validator
            pass

    # Convert bool → int
    bool_cols = df_final.select_dtypes(include=['bool']).columns
    if len(bool_cols) > 0:
        df_final[bool_cols] = df_final[bool_cols].astype(int)

    # -------------------------------
    # 6️⃣ Store preprocessed dataset
    # -------------------------------
# 6️⃣ Store preprocessed dataset
    output_buffer = io.BytesIO()
    df_final.to_csv(output_buffer, index=False)
    output_buffer.seek(0)

    # ✅ Use the same directory as your report router
    output_dir = r"D:\06-InsightHub\backend\preprocessed_data"
    os.makedirs(output_dir, exist_ok=True)

    base_name = os.path.splitext(os.path.basename(filename))[0]
    output_filename = f"{base_name}_processed_.csv"
    output_path = os.path.join(output_dir, output_filename)

    # ✅ Save processed DataFrame
    df_final.to_csv(output_path, index=False)
    print(f"✅ Processed file saved to: {output_path}")


    metadata = {
        "filename": file.filename,
        "uploader": uploader,
        "type": "structured",
        "columns": list(df_final.columns),
        "rows": int(len(df_final)),
        "duplicates_count": int(df.duplicated().sum()),
        "null_percentage": float(df.isnull().mean().mean()) * 100,
        "saved_path": output_path
    }

    return {
        "status": "success",
        "message": "Structured dataset successfully processed and saved locally ✅",
        "metadata": metadata,
        "prevlen": prelen,
        "preprocessed_data_preview": df_final.head(5).to_dict(orient='records')
    }
