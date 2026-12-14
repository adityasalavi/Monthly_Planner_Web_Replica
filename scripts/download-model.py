from pathlib import Path
from shutil import rmtree
from urllib.request import urlretrieve

from huggingface_hub import snapshot_download


MODEL_ID = "onnx-community/Qwen3-0.6B-ONNX"
MODEL_DIR = Path("public/models") / MODEL_ID
OCR_LANG_DIR = Path("public/ocr/lang-data")

snapshot_download(
    repo_id=MODEL_ID,
    local_dir=MODEL_DIR,
    allow_patterns=[
        "*.json",
        "*.txt",
        "*.model",
        "onnx/model_q4f16.onnx",
        "onnx/model_q4f16.onnx_data",
        "LICENSE",
        "LICENSE.*",
    ],
)

if not (MODEL_DIR / "onnx/model_q4f16.onnx").is_file():
    raise SystemExit(
        f"Expected quantized model file was not downloaded for {MODEL_ID}."
    )

download_cache = MODEL_DIR / ".cache"
if download_cache.exists():
    rmtree(download_cache)

OCR_LANG_DIR.mkdir(parents=True, exist_ok=True)
for language in ("eng", "mar"):
    url = (
        "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/"
        f"{language}.traineddata.gz"
    )
    urlretrieve(url, OCR_LANG_DIR / f"{language}.traineddata.gz")
