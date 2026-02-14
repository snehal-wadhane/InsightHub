import json, datetime
from utils.supabase_client import supabase

async def handle_semistructured_data(file, uploader: str):
    contents = await file.read()
    filename = file.filename.lower()

    try:
        data = json.loads(contents)
        keys = list(data.keys()) if isinstance(data, dict) else []
    except Exception:
        return {"error": "Invalid semi-structured format (expect JSON/XML)"}

    supabase.storage.from_("raw-data").upload(f"semi/{filename}", contents)

    metadata = {
        "filename": file.filename,
        "uploader": uploader,
        "type": "semi",
        "keys": keys,
        "upload_time": datetime.datetime.now().isoformat()
    }
    supabase.table("datasets").insert(metadata).execute()
    return {"status": "success", "metadata": metadata}
