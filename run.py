"""Single-command local launcher for ClearCover."""

import uvicorn

if __name__ == "__main__":
    print("ClearCover running at http://127.0.0.1:8000 (zero login required)")
    uvicorn.run("clearcover.app:app", host="127.0.0.1", port=8000, reload=False)
