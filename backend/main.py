from fastapi import FastAPI, UploadFile, File, Form, Request, APIRouter,HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, FileResponse
from typing import Optional, List
import json
import io
import os
import datetime
import pandas as pd
import plotly.express as px
from fpdf import FPDF
import numpy as np
# Import custom ingestion and analysis modules
from ingestion.structured_ingest import handle_structured_full
from ingestion.semistructured_ingest import handle_semistructured_data
from ingestion.unstructured_ingest import handle_unstructured_bulk_zip
from analysis.structured_analysis import analyze_structured


# =====================================================
# APP INITIALIZATION
# =====================================================
app = FastAPI(title="InsightHub - Data Ingestion API")

# CORS settings — allow frontend on port 3000
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],  # add whichever your frontend runs on
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =====================================================
# VISUALIZATION HELPER FUNCTIONS
# =====================================================
def create_gender_state_trends(df, gender_col='Gender', state_col='State', target_col='Exam_Score'):
    """
    Generate simple bar charts showing average target by Gender and State
    """
    charts = {}

    # Gender Trend
    if gender_col in df.columns and target_col in df.columns:
        gender_avg = df.groupby(gender_col)[target_col].mean().reset_index()
        fig = px.bar(gender_avg, x=gender_col, y=target_col, title=f'Average {target_col} by {gender_col}')
        charts['gender_chart'] = fig.to_image(format="png")

    # State Trend
    if state_col in df.columns and target_col in df.columns:
        state_avg = df.groupby(state_col)[target_col].mean().reset_index()
        fig = px.bar(state_avg, x=state_col, y=target_col, title=f'Average {target_col} by {state_col}')
        charts['state_chart'] = fig.to_image(format="png")

    return charts


# =====================================================
# PDF REPORT GENERATOR
# =====================================================
def generate_pdf_report(df, charts, metadata):
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Arial", "B", 16)
    pdf.cell(0, 10, "InsightHub Structured Data Report", ln=True, align="C")
    pdf.ln(10)

    # Metadata Section
    pdf.set_font("Arial", "", 12)
    pdf.cell(0, 8, f"Filename: {metadata['filename']}", ln=True)
    pdf.cell(0, 8, f"Uploader: {metadata['uploader']}", ln=True)
    pdf.cell(0, 8, f"Rows: {metadata['rows']}", ln=True)
    pdf.cell(0, 8, f"Columns: {len(metadata['columns'])}", ln=True)
    pdf.cell(0, 8, f"Preprocessed Columns: {', '.join(metadata['columns'][:5])}...", ln=True)
    pdf.ln(10)

    # Charts
    for chart_name, chart_png in charts.items():
        pdf.image(io.BytesIO(chart_png), w=180)
        pdf.ln(5)

    # Save PDF to buffer
    pdf_buffer = io.BytesIO()
    pdf.output(pdf_buffer)
    pdf_buffer.seek(0)
    return pdf_buffer


# =====================================================
# ROUTES
# =====================================================
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    print(f"Validation error for request: {request.url}")
    print(exc.errors())  # Detailed error output
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()},
    )
@app.post("/analyze/structured")
async def analyze_structured_endpoint(file: UploadFile, uploader: str = Form(...)):
    result = await analyze_structured(file)

    # Convert any DataFrame parts safely
    def clean_for_json(obj):
        if isinstance(obj, pd.DataFrame):
            return obj.replace([np.nan, np.inf, -np.inf], None).to_dict(orient="records")
        elif isinstance(obj, dict):
            return {k: clean_for_json(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [clean_for_json(v) for v in obj]
        elif isinstance(obj, (float, np.floating)):
            if np.isnan(obj) or np.isinf(obj):
                return None
        return obj

    safe_result = clean_for_json(result)

    return safe_result
    # return await analyze_structured(file)
    
@app.post("/structured/custom")
async def ingest_structured_custom(
    request: Request,
    file: UploadFile = File(...),
    uploader: Optional[str] = Form(None),
    strategy_numeric: Optional[str] = Form(None),
    strategy_categorical: Optional[str] = Form(None),
    use_knn: Optional[bool] = Form(False),
    n_neighbors: Optional[int] = Form(5),
    scaling_method: Optional[str] = Form(None),
    apply_encoding: Optional[bool] = Form(True),
    ordinal_mappings: Optional[str] = Form(None),
    outlier_method: Optional[str] = Form(None),
    variance_thresh: Optional[str] = Form(None),
    apply_pca: Optional[bool] = Form(False),
    n_components: Optional[str] = Form(None),
    additional_fields_json: Optional[str] = Form("[]")
):
    form_data = await request.form()
    print("=== Incoming Form Data Start ===")
    for key, value in form_data.items():
        print(f"Key: {key}, Value: {value}, Value Type: {type(value)}")
    print("=== Incoming Form Data End ===")

    # Parse numeric options safely
    final_variance_thresh = float(form_data.get("variance_thresh")) if form_data.get("variance_thresh") else None
    final_n_components = float(form_data.get("n_components")) if form_data.get("n_components") else None

    # Parse JSON strings
    ordinal_map = None
    if ordinal_mappings:
        try:
            ordinal_map = json.loads(ordinal_mappings)
        except Exception as e:
            return {"error": f"Invalid ordinal_mappings JSON: {str(e)}"}

    processed_fields = []
    if additional_fields_json and additional_fields_json.strip() not in ('[]', 'null', ''):
        try:
            processed_fields = json.loads(additional_fields_json)
        except Exception as e:
            return {"error": f"Invalid additional_fields JSON: {str(e)}"}

    # ✅ Build a dynamic user_fields object
    class UserFields:
        def __init__(self):
            self.aadhaar = "AadhaarNo"
            self.pan = "PAN"
            self.dob = "DOB"
            self.age = "Age"
            self.gender = "Gender"
            self.title = "Title"
            self.email = "Email"
            self.phone = "Phone"
            self.pincode = "Pincode"
            self.state = "State"
            self.city = "City"
            self.income = "Income"
            self.additional_fields = []

    user_fields = UserFields()
    user_fields.additional_fields = processed_fields

    # Run the full structured handling pipeline
    result = await handle_structured_full(
    file=file,
    uploader=uploader or "anonymous",
    strategy_numeric=strategy_numeric or "median",
    strategy_categorical=strategy_categorical or "mode",
    use_knn=use_knn,
    n_neighbors=n_neighbors,
    scaling_method=scaling_method,
    apply_encoding=apply_encoding,
    ordinal_mappings=ordinal_map,
    outlier_method=outlier_method,
    variance_thresh=final_variance_thresh,
    apply_pca=apply_pca,
    n_components=final_n_components,
    user_fields=user_fields,

    # 🧩 Parse per-column maps from frontend
    per_col_impute_map=json.loads(form_data.get("per_col_impute_map", "{}")),
    per_col_encoding_map=json.loads(form_data.get("per_col_encoding_map", "{}")),
    per_col_outlier_map=json.loads(form_data.get("per_col_outlier_map", "{}")),
    per_col_scaling_map=json.loads(form_data.get("per_col_scaling_map", "{}")),
)
 


    # ✅ Ensure JSON-safe serialization
    def clean_for_json(obj):
        if isinstance(obj, pd.DataFrame):
            return obj.replace([np.nan, np.inf, -np.inf], None).to_dict(orient="records")
        elif isinstance(obj, dict):
            return {k: clean_for_json(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [clean_for_json(v) for v in obj]
        elif isinstance(obj, (float, np.floating)):
            if np.isnan(obj) or np.isinf(obj):
                return None
        return obj

    safe_result = clean_for_json({
        "message": "Structured dataset successfully processed with custom preprocessing ✅",
        "metadata": result["metadata"],
        "prevlen": result["prevlen"],
        "preview": result["preprocessed_data_preview"]
    })

    return safe_result



# @app.post("/structured/custom")
# async def ingest_structured_custom(
#     request: Request,
#     file: UploadFile = File(...),
#     uploader: Optional[str] = Form(None),
#     strategy_numeric: Optional[str] = Form(None),
#     strategy_categorical: Optional[str] = Form(None),
#     use_knn: Optional[bool] = Form(False),
#     n_neighbors: Optional[int] = Form(5),
#     scaling_method: Optional[str] = Form(None),
#     apply_encoding: Optional[bool] = Form(True),
#     ordinal_mappings: Optional[str] = Form(None),
#     outlier_method: Optional[str] = Form(None),
#     variance_thresh: Optional[str] = Form(None),
#     apply_pca: Optional[bool] = Form(False),
#     n_components: Optional[str] = Form(None),
#     additional_fields_json: Optional[str] = Form("[]")
# ):
#     form_data = await request.form()
#     print("=== Incoming Form Data Start ===")
#     for key, value in form_data.items():
#         print(f"Key: {key}, Value: {value}, Value Type: {type(value)}")
#     print("=== Incoming Form Data End ===")

#     # Parse optional numeric inputs
#     final_variance_thresh = float(form_data.get("variance_thresh")) if form_data.get("variance_thresh") else None
#     final_n_components = float(form_data.get("n_components")) if form_data.get("n_components") else None

#     # Parse JSON-like form fields
#     ordinal_map = None
#     if ordinal_mappings:
#         try:
#             ordinal_map = json.loads(ordinal_mappings)
#         except Exception as e:
#             return {"error": f"Invalid ordinal_mappings JSON: {str(e)}"}

#     processed_fields: List[str] = []
#     try:
#         if additional_fields_json and additional_fields_json.strip() not in ('[]', 'null', ''):
#             processed_fields = json.loads(additional_fields_json)
#     except Exception as e:
#         return {"error": f"Invalid additional_fields JSON: {str(e)}"}

#     result = await handle_structured_full(
#         file=file,
#         uploader=uploader or "anonymous",
#         strategy_numeric=strategy_numeric or "median",
#         strategy_categorical=strategy_categorical or "mode",
#         use_knn=use_knn,
#         n_neighbors=n_neighbors,
#         scaling_method=scaling_method,
#         apply_encoding=apply_encoding,
#         ordinal_mappings=ordinal_map,
#         outlier_method=outlier_method,
#         variance_thresh=final_variance_thresh,
#         apply_pca=apply_pca,
#         n_components=final_n_components,
#         user_fields=processed_fields
#     )

#     return {
#         "message": "Structured dataset successfully processed with custom preprocessing ✅",
#         "metadata": result["metadata"],
#         "prevlen": result["prevlen"],
#         "preview": result["preprocessed_data_preview"]
#     }


@app.post("/ingest")
async def ingest_data(
    file: UploadFile = File(...),
    dataset_type: str = Form(...),  # structured / semi / unstructured
    uploader: str = Form("anonymous")
):
    if dataset_type == "structured":
        result = await handle_structured_full(file, uploader)
        return {
            "message": "Structured dataset successfully processed ✅",
            "metadata": result["metadata"],
            "prevlen": result["prevlen"],
            "preview": result["preprocessed_data_preview"]
        }
    elif dataset_type == "semi":
        return await handle_semistructured_data(file, uploader)
    elif dataset_type == "unstructured":
        return await handle_unstructured_bulk_zip(file, uploader)
    else:
        return {"error": "Invalid dataset_type. Use structured, semi, or unstructured."}

from fastapi import UploadFile, File, Query, Request
import uuid

# In-memory store for all uploaded datasets
DATASETS = {}

@app.post("/api/upload")
async def upload_dataset(file: UploadFile = File(...)):
    """
    Upload dataset (CSV or JSON) and store it in memory.
    Returns a unique file_id for later reference.
    """
    content = await file.read()
    filename = file.filename
    file_id = str(uuid.uuid4())

    if filename.endswith(".csv"):
        df = pd.read_csv(io.BytesIO(content))
    elif filename.endswith(".json"):
        df = pd.read_json(io.BytesIO(content))
    else:
        return {"error": "Unsupported file type. Please upload CSV or JSON."}

    DATASETS[file_id] = df
    return {
        "message": "File uploaded successfully",
        "file_id": file_id,
        "filename": filename,
        "rows": len(df),
        "columns": list(df.columns),
    }


@app.get("/api/columns")
async def get_columns(file_id: str = Query(...)):
    """
    Returns metadata for a specific uploaded dataset.
    """
    if file_id not in DATASETS:
        return {"error": "Invalid or expired file_id. Please re-upload the dataset."}

    df = DATASETS[file_id]
    columns = []
    for col in df.columns:
        columns.append({
            "name": col,
            "dtype": str(df[col].dtype),
            "unique_values": df[col].dropna().unique().tolist()[:20],
        })
    return {"columns": columns}


import numpy as np
import math

# @app.get("/api/query")
# async def query_dataset(request: Request, file_id: str = Query(...)):
#     if file_id not in DATASETS:
#         return {"error": "Invalid or expired file_id. Please re-upload the dataset."}

#     df = DATASETS[file_id].copy()
#     params = dict(request.query_params)
#     params.pop("file_id", None)

#     # Apply filters dynamically
#     for key, value in params.items():
#         if key not in df.columns:
#             continue

#         series = df[key]
#         dtype = str(series.dtype)

#         try:
#             # Handle numeric filters
#             if any(op in value for op in [">", "<", "="]):
#                 val = float(value.strip("><= "))
#                 if ">" in value:
#                     df = df[df[key] > val]
#                 elif "<" in value:
#                     df = df[df[key] < val]
#                 elif "=" in value:
#                     df = df[df[key] == val]

#             # Handle range filters like "20-30"
#             elif "-" in value and dtype in ["int64", "float64"]:
#                 start, end = map(float, value.split("-"))
#                 df = df[(df[key] >= start) & (df[key] <= end)]

#             # Handle string or categorical filters
#             else:
#                 df = df[df[key].astype(str).str.lower() == value.lower()]

#         except Exception:
#             continue

#     # Clean DataFrame for JSON
#     df = df.replace([np.nan, np.inf, -np.inf], None)

#     # ✅ Return only filtered rows, not summary
#     return {
#         "row_count": int(len(df)),
#         "rows": df.to_dict(orient="records")
#     }
import numpy as np

@app.get("/api/query")
async def query_dataset(request: Request, file_id: str = Query(...)):
    if file_id not in DATASETS:
        return {"error": "Invalid or expired file_id. Please re-upload the dataset."}

    df = DATASETS[file_id].copy()
    params = dict(request.query_params)
    params.pop("file_id", None)

    # Apply filters...
    for key, value in params.items():
        if key not in df.columns:
            continue
        series = df[key]
        dtype = str(series.dtype)
        try:
            if any(op in value for op in [">", "<", "="]):
                val = float(value.strip("><= "))
                if ">" in value:
                    df = df[df[key] > val]
                elif "<" in value:
                    df = df[df[key] < val]
                elif "=" in value:
                    df = df[df[key] == val]
            else:
                df = df[df[key].astype(str).str.strip().str.lower() == value.strip().lower()]
        except Exception:
            continue

    # ✅ Aggregations
    numeric_summary = {}
    categorical_summary = {}
    for col in df.columns:
        if np.issubdtype(df[col].dtype, np.number):
            numeric_summary[col] = {
                "mean": float(df[col].mean()) if not df[col].empty else None,
                "median": float(df[col].median()) if not df[col].empty else None,
                "min": float(df[col].min()) if not df[col].empty else None,
                "max": float(df[col].max()) if not df[col].empty else None,
            }
        else:
            categorical_summary[col] = {
                "unique_count": int(df[col].nunique()),
                "top_values": df[col].value_counts().head(3).to_dict(),
            }

    return {
        "row_count": int(len(df)),
        "rows": df.to_dict(orient="records"),
        "numeric_summary": numeric_summary,
        "categorical_summary": categorical_summary,
    }



# =====================================================
# FILE REPORT ROUTES (using Router)
# =====================================================
from fastapi import APIRouter, Query
import os, pandas as pd

# =========================
# REPORT ROUTER
# =========================
report_router = APIRouter(prefix="/api", tags=["reports"])

@report_router.get("/reports1")
async def list_preprocessed_reports():
    folder = r"D:\06-InsightHub\backend\preprocessed_data"
    files = []
    for filename in os.listdir(folder):
        filepath = os.path.join(folder, filename)
        if os.path.isfile(filepath):
            stat = os.stat(filepath)
            created_time = datetime.datetime.fromtimestamp(stat.st_ctime).strftime("%Y-%m-%d %H:%M:%S")
            files.append({"id": filename, "name": filename, "date": created_time})
    return files

@report_router.get("/report")
async def download_report(id: str):
    folder = r"D:\06-InsightHub\backend\preprocessed_data"
    path = os.path.join(folder, id)
    if not os.path.exists(path):
        return JSONResponse(status_code=404, content={"error": "File not found"})
    return FileResponse(path, filename=id, media_type="application/octet-stream")

@report_router.delete("/reports")
async def delete_report(id: str):
    folder = r"D:\06-InsightHub\backend\preprocessed_data"
    path = os.path.join(folder, id)
    if os.path.exists(path):
        os.remove(path)
        return {"message": "File deleted"}
    return JSONResponse(status_code=404, content={"error": "File not found"})


# =========================
# ANALYSIS ROUTER
# =========================
analysis_router = APIRouter(prefix="/api", tags=["analysis"])

DATA_DIR = r"D:\06-InsightHub\backend\preprocessed_data"
# ===== Add near your other imports =====
import tempfile, math
from fastapi import Body
from fastapi.responses import FileResponse
from typing import Dict, Any
from scipy import stats  # pip install scipy
# For profiling: pip install ydata-profiling
# If import fails, we handle it gracefully.

# ===== Utility loader for file (reuse DATA_DIR) =====
def _load_df_from_data_dir(filename: str) -> pd.DataFrame:
    filepath = os.path.join(DATA_DIR, filename)
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"File not found: {filepath}")
    if filename.lower().endswith(".csv"):
        return pd.read_csv(filepath)
    if filename.lower().endswith(".json"):
        return pd.read_json(filepath)
    raise ValueError("Unsupported file type (CSV/JSON only)")

# ===== (5) Columns for a file (to pick target etc.) =====
@analysis_router.get("/file-columns")
def file_columns(file: str = Query(...)):
    df = _load_df_from_data_dir(file)
    cols = [{"name": c, "dtype": str(df[c].dtype)} for c in df.columns]
    return {"columns": cols}

# ===== (2) Distributions (histograms) & (2) Outliers (IQR) =====
@analysis_router.get("/distributions")
def distributions(file: str = Query(...), bins: int = 20):
    df = _load_df_from_data_dir(file)
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    out = {"distributions": {}, "percentiles": {}, "numeric_cols": numeric_cols}

    for col in numeric_cols:
        series = df[col].dropna()
        if len(series) == 0:
            out["distributions"][col] = {"bins": [], "counts": []}
            out["percentiles"][col] = {}
            continue
        counts, bin_edges = np.histogram(series, bins=bins)
        out["distributions"][col] = {
            "bins": bin_edges.tolist(),
            "counts": counts.tolist(),
        }
        out["percentiles"][col] = {
            "p01": float(np.percentile(series, 1)),
            "p25": float(np.percentile(series, 25)),
            "p50": float(np.percentile(series, 50)),
            "p75": float(np.percentile(series, 75)),
            "p99": float(np.percentile(series, 99)),
        }

    # IQR-based outliers per numeric column
    outlier_counts: Dict[str, int] = {}
    for col in numeric_cols:
        s = df[col].dropna()
        if len(s) == 0:
            outlier_counts[col] = 0
            continue
        q1, q3 = np.percentile(s, [25, 75])
        iqr = q3 - q1
        lower, upper = q1 - 1.5 * iqr, q3 + 1.5 * iqr
        outlier_counts[col] = int(((s < lower) | (s > upper)).sum())

    # Missing per column
    missing = df.isna().sum().to_dict()

    return {
        "distributions": out["distributions"],
        "percentiles": out["percentiles"],
        "outliers": outlier_counts,
        "missing": missing,
    }

# ===== (3) Statistical tests (normality, skew, kurtosis, mean, std) =====
@analysis_router.get("/stats")
def stats_tests(file: str = Query(...), shapiro_max: int = 5000):
    df = _load_df_from_data_dir(file)
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    result: Dict[str, Any] = {}
    for col in numeric_cols:
        s = df[col].dropna()
        if len(s) == 0:
            continue
        # Subsample for Shapiro if huge
        sample = s.sample(min(len(s), shapiro_max), random_state=42) if len(s) > shapiro_max else s
        try:
            w, p = stats.shapiro(sample)  # p < 0.05 => reject normality
            normality_p = float(p)
        except Exception:
            normality_p = None
        result[col] = {
            "count": int(len(s)),
            "mean": float(np.mean(s)),
            "std": float(np.std(s, ddof=1)) if len(s) > 1 else 0.0,
            "skew": float(stats.skew(s)) if len(s) > 2 else 0.0,
            "kurtosis": float(stats.kurtosis(s)) if len(s) > 3 else 0.0,
            "normality_p": normality_p,
        }
    return {"stats": result}

# ===== (4) Data profiling (HTML) =====
@analysis_router.get("/profile")
def profile(file: str = Query(...)):
    try:
        from ydata_profiling import ProfileReport  # type: ignore
    except Exception:
        raise HTTPException(status_code=500, detail="ydata-profiling not installed. Run: pip install ydata-profiling")

    df = _load_df_from_data_dir(file)
    profile = ProfileReport(df, title=f"Profile: {file}", minimal=True)
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".html")
    profile.to_file(tmp.name)
    return FileResponse(tmp.name, media_type="text/html", filename=f"profile_{os.path.basename(file)}.html")

# ===== (8) AutoML (light) — RandomForest for classification/regression =====
@analysis_router.post("/automl")
def automl(payload: Dict[str, Any] = Body(...)):
    """
    JSON body: { "file": "...", "target": "...", "test_size": 0.2 }
    """
    file = payload.get("file")
    target = payload.get("target")
    test_size = float(payload.get("test_size", 0.2))
    if not file or not target:
        raise HTTPException(status_code=400, detail="file and target are required")

    df = _load_df_from_data_dir(file)
    if target not in df.columns:
        raise HTTPException(status_code=400, detail=f"target '{target}' not in dataset")

    # Drop rows with missing target
    df = df.dropna(subset=[target])

    # Determine task
    y = df[target]
    is_classification = (y.dtype == "object") or (y.nunique() <= 20)
    X = df.drop(columns=[target])

    # One-hot encode categoricals
    X = pd.get_dummies(X, drop_first=True)
    # Fill missing
    X = X.fillna(X.median(numeric_only=True))
    if is_classification and y.dtype != "object":
        y = y.astype("category")

    from sklearn.model_selection import train_test_split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=test_size, random_state=42, stratify=y if is_classification else None)

    if is_classification:
        from sklearn.ensemble import RandomForestClassifier
        from sklearn.metrics import accuracy_score, f1_score
        model = RandomForestClassifier(n_estimators=200, random_state=42)
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        metrics = {
            "task": "classification",
            "accuracy": float(accuracy_score(y_test, y_pred)),
            "f1_macro": float(f1_score(y_test, y_pred, average="macro")),
        }
    else:
        from sklearn.ensemble import RandomForestRegressor
        from sklearn.metrics import r2_score, mean_absolute_error, mean_squared_error
        model = RandomForestRegressor(n_estimators=300, random_state=42)
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        metrics = {
            "task": "regression",
            "r2": float(r2_score(y_test, y_pred)),
            "mae": float(mean_absolute_error(y_test, y_pred)),
            "rmse": float(math.sqrt(mean_squared_error(y_test, y_pred))),
        }

    # Feature importances
    importances = getattr(model, "feature_importances_", None)
    feat_importances = []
    if importances is not None:
        fi_pairs = sorted(zip(X.columns.tolist(), importances.tolist()), key=lambda x: x[1], reverse=True)[:20]
        feat_importances = [{"feature": f, "importance": float(v)} for f, v in fi_pairs]

    return {
        "n_train": int(len(X_train)),
        "n_test": int(len(X_test)),
        "metrics": metrics,
        "feature_importances": feat_importances,
    }

@analysis_router.get("/preprocessed-datasets")
def list_preprocessed_datasets():
    """Return all available preprocessed CSV or JSON files."""
    if not os.path.exists(DATA_DIR):
        os.makedirs(DATA_DIR, exist_ok=True)
        return {"datasets": []}

    files = [f for f in os.listdir(DATA_DIR) if f.endswith(".csv") or f.endswith(".json")]
    return {"datasets": files}

@analysis_router.get("/analysis")
def analyze_dataset(file: str = Query(...)):
    """Perform basic trend & summary analysis on selected file."""
    filepath = os.path.join(DATA_DIR, file)
    if not os.path.exists(filepath):
        return {"error": "File not found"}

    # Read data
    if file.endswith(".csv"):
        df = pd.read_csv(filepath)
    elif file.endswith(".json"):
        df = pd.read_json(filepath)
    else:
        return {"error": "Unsupported file type"}

    # --- Numeric summary ---
    summary = {}
    for col in df.select_dtypes(include=["int64", "float64"]).columns:
        summary[col] = {
            "mean": float(df[col].mean()),
            "min": float(df[col].min()),
            "max": float(df[col].max()),
        }

    # --- Multi-column chart ---
    numeric_cols = df.select_dtypes(include=["int64", "float64"]).columns.tolist()
    trend_data = []

    if "date" in df.columns:
        grouped = df.groupby("date")[numeric_cols].mean(numeric_only=True).reset_index()
        trend_data = grouped.rename(columns={"date": "name"}).to_dict(orient="records")
    else:
        for i in range(min(len(df), 100)):
            row = {"name": str(i)}
            for col in numeric_cols:
                row[col] = float(df[col].iloc[i])
            trend_data.append(row)

    return {
        "file": file,
        "summary": summary,
        "trend_data": trend_data,
        "row_count": len(df)
    }


# =========================
# REGISTER BOTH ROUTERS
# =========================
app.include_router(report_router)
app.include_router(analysis_router)

# =====================================================
# MAIN ENTRY POINT
# =====================================================
if __name__ == "__main__":
    import uvicorn
    try:
        uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
    except KeyboardInterrupt:
        print("Server stopped gracefully.")
