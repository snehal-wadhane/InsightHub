import os, tempfile, datetime
from fastapi import UploadFile
from utils.supabase_client import supabase
from utils.file_helpers import extract_zip, get_all_images

async def handle_unstructured_bulk_zip(file: UploadFile, uploader: str):
    # Save zip temporarily
    temp_dir = tempfile.mkdtemp()
    zip_path = os.path.join(temp_dir, file.filename)
    with open(zip_path, "wb") as f:
        f.write(await file.read())

    # Extract zip
    extract_dir = os.path.join(temp_dir, "extracted")
    extract_zip(zip_path, extract_dir)

    # Process all images
    images = get_all_images(extract_dir)
    metadata_list = []

    for abs_path, rel_path in images:
        # Upload to Supabase, preserving folder structure
        import uuid

        unique_id = uuid.uuid4().hex
        storage_path = f"unstructured/{unique_id}_{rel_path.replace(os.sep, '/')}"

        with open(abs_path, "rb") as img_file:
            supabase.storage.from_("raw-data").upload(
                storage_path,
                img_file.read(),
                {"cacheControl": "3600"}
            )

        # Save minimal metadata to Supabase table
        metadata = {
            "filename": os.path.basename(rel_path),
            "uploader": uploader,
            "type": "unstructured",
            "columns": ["a","a"],
            "rows": 10,
            
        }
        supabase.table("datasets").insert(metadata).execute()
        metadata_list.append(metadata)

    return {
        "status": "success",
        "images_processed": len(images),
        "metadata_preview": metadata_list[:5]  # preview first 5 images
    }
