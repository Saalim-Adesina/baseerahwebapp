import json
import os
from typing import Optional, Tuple

from azure.core.credentials import AzureKeyCredential
from azure.identity import DefaultAzureCredential
from azure.ai.documentintelligence import DocumentIntelligenceClient
from azure.ai.documentintelligence.models import (
    AnalyzeDocumentRequest,
    DocumentContentFormat,
)


_DATA_DIR = os.path.join(os.path.dirname(__file__), "data")

# File types Document Intelligence can parse. Any file with these extensions
# anywhere under the data directory (including the "Seed Documents" folder and
# any other sub-directory) is considered a screenable document.
_SUPPORTED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp", ".heif"}


def list_available_decks() -> list[str]:
    """Discover every screenable document under the data directory.

    Walks ``data/`` recursively so files inside sub-folders such as
    ``Seed Documents`` are detected. Returns paths relative to the data
    directory using forward slashes (e.g. ``"Seed Documents/report.pdf"``).
    """
    decks: list[str] = []
    if os.path.isdir(_DATA_DIR):
        for root, _dirs, files in os.walk(_DATA_DIR):
            for name in files:
                if os.path.splitext(name)[1].lower() in _SUPPORTED_EXTENSIONS:
                    rel = os.path.relpath(os.path.join(root, name), _DATA_DIR)
                    decks.append(rel.replace(os.sep, "/"))
    return sorted(decks)


AVAILABLE_DECKS = list_available_decks()
DEFAULT_DECK = "pitch_deck.pdf" if "pitch_deck.pdf" in AVAILABLE_DECKS else (
    AVAILABLE_DECKS[0] if AVAILABLE_DECKS else "pitch_deck.pdf"
)


def resolve_deck_path(deck: str) -> Tuple[Optional[str], Optional[str]]:
    """Resolve a deck reference to an absolute path and display name.

    Accepts, in order of precedence:
      1. An absolute/relative filesystem path that exists as-is (uploaded files).
      2. A path relative to the data directory, including sub-folders.
      3. A bare filename matched against any discovered document (case-insensitive).

    Returns ``(absolute_path, display_name)`` or ``(None, None)`` if unresolved.
    """
    if not deck:
        return None, None

    if os.path.exists(deck):
        return deck, os.path.basename(deck)

    # Relative to the data directory (handles forward or OS separators).
    candidate = os.path.join(_DATA_DIR, *deck.split("/"))
    if os.path.exists(candidate):
        return candidate, deck

    # Fall back to a basename match anywhere under the data directory.
    target = os.path.basename(deck).lower()
    for rel in list_available_decks():
        if os.path.basename(rel).lower() == target:
            return os.path.join(_DATA_DIR, *rel.split("/")), rel

    return None, None


# Extract text, tables, and figures from a document (PDF or image) using
# Azure AI Document Intelligence (prebuilt-layout model).
def analyze_pitch_deck(deck: str = DEFAULT_DECK) -> str:
    """Extract document content from a discovered document or an uploaded file path."""
    if not deck:
        return json.dumps({"error": "No document selected."})

    resolved_path, deck_name = resolve_deck_path(deck)
    if not resolved_path:
        return json.dumps(
            {
                "error": f"Unknown document '{deck}'.",
                "available_decks": list_available_decks(),
            }
        )

    if not os.path.exists(resolved_path):
        return json.dumps(
            {
                "error": f"Document file not found: {resolved_path}",
                "available_decks": list_available_decks(),
            }
        )

    endpoint = os.getenv("DOC_INTELLIGENCE_ENDPOINT")
    key = os.getenv("DOC_INTELLIGENCE_KEY")

    if not endpoint:
        return json.dumps({"error": "DOC_INTELLIGENCE_ENDPOINT is not set in .env"})

    credential = AzureKeyCredential(key) if key else DefaultAzureCredential()
    client = DocumentIntelligenceClient(endpoint=endpoint, credential=credential)

    with open(resolved_path, "rb") as f:
        poller = client.begin_analyze_document(
            "prebuilt-layout",
            AnalyzeDocumentRequest(bytes_source=f.read()),
            output_content_format=DocumentContentFormat.MARKDOWN,
        )
    result = poller.result()

    tables = []
    for table in (result.tables or []):
        cells = [
            {
                "row": cell.row_index,
                "column": cell.column_index,
                "text": cell.content,
            }
            for cell in table.cells
        ]
        tables.append(
            {
                "rows": table.row_count,
                "columns": table.column_count,
                "cells": cells,
            }
        )

    figures = []
    for i, figure in enumerate(result.figures or []):
        pages = sorted({r.page_number for r in (figure.bounding_regions or [])})
        caption = figure.caption.content if getattr(figure, "caption", None) else None
        figures.append({"index": i, "pages": pages, "caption": caption})

    return json.dumps(
        {
            "page_count": len(result.pages or []),
            "table_count": len(tables),
            "figure_count": len(figures),
            "deck": deck_name,
            "file_path": resolved_path,
            "tables": tables,
            "figures": figures,
            "markdown": result.content,
        }
    )
