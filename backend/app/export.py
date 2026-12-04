"""
Экспорт данных аккредитации в Excel (.xlsx).

Используется openpyxl. Формирует книгу с листами:
  - «Спортсмены» — сводная таблица по действующим версиям карточек
  - «Соревнования» — все результаты выступлений
"""

from __future__ import annotations

import io
from datetime import date, datetime

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HEADER_FILL = PatternFill("solid", fgColor="0F172A")
HEADER_FONT = Font(color="F8FAFC", bold=True, size=11)
TITLE_FONT = Font(color="0F172A", bold=True, size=13)

THIN = Side(style="thin", color="CBD5E1")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

GENDER_LABELS = {"male": "Мужской", "female": "Женский"}


def _autosize(ws, widths: list[int]) -> None:
    for index, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(index)].width = width


def _write_header(ws, headers: list[str], row: int = 1) -> None:
    for index, title in enumerate(headers, start=1):
        cell = ws.cell(row=row, column=index, value=title)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = BORDER


def _style_row(ws, row: int, columns: int) -> None:
    for index in range(1, columns + 1):
        cell = ws.cell(row=row, column=index)
        cell.border = BORDER
        cell.alignment = Alignment(vertical="center", wrap_text=True)


def build_athletes_export(
    athletes: list[dict],
    competitions: list[dict],
    title: str = "Аккредитация спортсменов",
) -> bytes:
    """
    Формирует .xlsx-файл.

    athletes — список словарей с полями:
        id, last_name, first_name, middle_name, birth_date, gender,
        sport_rank, belt, version_number, created_at
    competitions — список словарей с полями:
        last_name, first_name, tournament_name, year, placement, weight_category
    """
    wb = Workbook()

    # --- Лист «Спортсмены» ---
    ws = wb.active
    ws.title = "Спортсмены"

    ws.cell(row=1, column=1, value=title).font = TITLE_FONT
    ws.cell(row=2, column=1, value=f"Сформировано: {datetime.now().strftime('%d.%m.%Y %H:%M')}").font = Font(
        color="64748B", size=10
    )

    headers = [
        "№",
        "Фамилия",
        "Имя",
        "Отчество",
        "Дата рождения",
        "Возраст",
        "Пол",
        "Пояс",
        "Спортивный разряд",
        "Версия карточки",
        "Создана",
    ]
    _write_header(ws, headers, row=4)

    for offset, athlete in enumerate(athletes):
        row = 5 + offset

        birth = athlete.get("birth_date")
        age = ""
        if birth:
            try:
                born = birth if isinstance(birth, date) else datetime.strptime(str(birth), "%Y-%m-%d").date()
                today = date.today()
                age = today.year - born.year - ((today.month, today.day) < (born.month, born.day))
            except (ValueError, TypeError):
                age = ""

        created = athlete.get("created_at")
        created_str = (
            created.strftime("%d.%m.%Y") if isinstance(created, datetime) else (created or "")
        )

        values = [
            athlete.get("id"),
            athlete.get("last_name") or "",
            athlete.get("first_name") or "",
            athlete.get("middle_name") or "",
            birth.strftime("%d.%m.%Y") if isinstance(birth, date) else (birth or ""),
            age,
            GENDER_LABELS.get(athlete.get("gender") or "", athlete.get("gender") or ""),
            athlete.get("belt") or "",
            athlete.get("sport_rank") or "",
            athlete.get("version_number") or "",
            created_str,
        ]

        for index, value in enumerate(values, start=1):
            ws.cell(row=row, column=index, value=value)

        _style_row(ws, row, len(headers))

    _autosize(ws, [6, 16, 14, 18, 16, 10, 12, 20, 22, 16, 14])
    ws.freeze_panes = "A5"

    # --- Лист «Соревнования» ---
    if competitions:
        ws2 = wb.create_sheet("Соревнования")

        ws2.cell(row=1, column=1, value="Результаты выступлений").font = TITLE_FONT

        comp_headers = [
            "Фамилия",
            "Имя",
            "Турнир",
            "Год",
            "Место",
            "Весовая категория",
        ]
        _write_header(ws2, comp_headers, row=3)

        for offset, comp in enumerate(competitions):
            row = 4 + offset
            values = [
                comp.get("last_name") or "",
                comp.get("first_name") or "",
                comp.get("tournament_name") or "",
                comp.get("year") or "",
                comp.get("placement") or "",
                comp.get("weight_category") or "",
            ]
            for index, value in enumerate(values, start=1):
                ws2.cell(row=row, column=index, value=value)
            _style_row(ws2, row, len(comp_headers))

        _autosize(ws2, [16, 14, 34, 8, 12, 20])
        ws2.freeze_panes = "A4"

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()
