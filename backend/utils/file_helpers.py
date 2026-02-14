import os, zipfile
import cv2
import numpy as np
import pytesseract

def extract_zip(zip_path, extract_to):
    os.makedirs(extract_to, exist_ok=True)
    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        zip_ref.extractall(extract_to)

def get_all_images(folder_path):
    image_extensions = [".jpg", ".jpeg", ".png", ".tif", ".bmp"]
    image_files = []
    for root, _, files in os.walk(folder_path):
        for f in files:
            if os.path.splitext(f)[1].lower() in image_extensions:
                rel_path = os.path.relpath(os.path.join(root, f), folder_path)
                image_files.append((os.path.join(root, f), rel_path))
    return image_files

def compute_blur_score(image_path):
    img = cv2.imread(image_path)
    if img is None:
        return None
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return round(cv2.Laplacian(gray, cv2.CV_64F).var(), 2)

def extract_text(image_path):
    img = cv2.imread(image_path)
    if img is None:
        return ""
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return pytesseract.image_to_string(gray)
