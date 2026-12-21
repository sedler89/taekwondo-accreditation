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
ACCRED_STATUS_LABELS = {
    "active": "Активная",
    "expired": "Истекла",
    "revoked": "Отозвана",
}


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
    title: str = "Аккредитация спортсменов",
) -> bytes:
    """
    Формирует .xlsx-файл с реестром спортсменов.

    athletes — список словарей с полями:
        id, last_name, first_name, middle_name, birth_date, gender,
        belt, sport_rank, club_name, accred_status, accred_valid_until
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
        "Пол",
        "Пояс",
        "Разряд",
        "Клуб",
        "Статус аккредитации",
        "Дата истечения",
    ]
    _write_header(ws, headers, row=4)

    for offset, athlete in enumerate(athletes):
        row = 5 + offset

        birth = athlete.get("birth_date")
        birth_str = ""
        if birth:
            try:
                born = birth if isinstance(birth, date) else datetime.strptime(str(birth), "%Y-%m-%d").date()
                birth_str = born.strftime("%d.%m.%Y")
            except (ValueError, TypeError):
                birth_str = ""

        accred_until = athlete.get("accred_valid_until")
        accred_until_str = ""
        if accred_until:
            try:
                valid = accred_until if isinstance(accred_until, date) else datetime.strptime(str(accred_until), "%Y-%m-%d").date()
                accred_until_str = valid.strftime("%d.%m.%Y")
            except (ValueError, TypeError):
                accred_until_str = ""

        values = [
            athlete.get("id"),
            athlete.get("last_name") or "",
            athlete.get("first_name") or "",
            athlete.get("middle_name") or "",
            birth_str,
            GENDER_LABELS.get(athlete.get("gender") or "", athlete.get("gender") or ""),
            athlete.get("belt") or "",
            athlete.get("sport_rank") or "",
            athlete.get("club_name") or "",
            ACCRED_STATUS_LABELS.get(athlete.get("accred_status") or "", "Нет"),
            accred_until_str,
        ]

        for index, value in enumerate(values, start=1):
            ws.cell(row=row, column=index, value=value)

        _style_row(ws, row, len(headers))

    _autosize(ws, [6, 16, 14, 18, 16, 12, 24, 20, 20, 18, 16])
    ws.freeze_panes = "A5"

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()
