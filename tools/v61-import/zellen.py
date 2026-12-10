# Liest die Eingabezellen einer Kalkulationsmappe V6.1 (Werte, wie Excel oder LibreOffice sie zuletzt berechnet haben) und
# schreibt sie als JSON { Blatt: { Zelle: Wert } }. Daraus baut src/import-v61.js die Projektakte.
# Aufruf: python3 -I zellen.py <mappe.xlsx> <zellen.json>
# Die Mappe muss berechnete Werte enthalten (in Excel gespeichert oder mit tools/referenzfall/recalc.sh neu berechnet).
# Dazu das Pseudoblatt _VERWEISE: welche Zeile der IMP-Blätter auf welche Quellzeile verweist ({"IMP_OPEX!33": "OPEX!35"}).
# Wer in der Mappe Zeilen löscht oder einfügt, verschiebt diese Verweise; der Import folgt ihnen.
# Und das Pseudoblatt _FORMELN: Preisformeln (PREISE S–U), die nicht der Vorlage folgen, also von Hand überschrieben sind;
# deren Wert steht dann mit im Blatt PREISE.
import json, re, sys, datetime, openpyxl
from openpyxl.utils import range_boundaries, get_column_letter as CL

BEREICHE = {
    'COCKPIT': ['D12:D24', 'M7:T22'],
    'FTE_PROD': ['I4', 'K6:T15', 'B28:T57', 'Y19:Y21', 'L62:T91'],
    'FTE_OH': ['G6:P16', 'B20:P29', 'U15'],
    'SZ': ['C6:I29', 'K33:L41', 'J5', 'AA5', 'AR5', 'BI5', 'BZ5', 'L6:R29', 'AC6:AI29', 'AT6:AZ29', 'BK6:BQ29', 'CB6:CH29',
           'X42', 'AO42', 'BF42', 'BW42', 'CN42'],
    'CAPEX': ['L2', 'A7:N56'],
    'OPEX': ['A7:F26', 'A35:F104'],
    'FREMD': ['A8:E27'],
    'MIETE': ['A8:F20', 'A28:F40'],
    'SOPRO': ['B7:F26'],
    'IMP_FTE': ['C8:G80'],
    'IMP_OPEX': ['J4', 'G7:G120'],
    'IMP_MIETE': ['I4', 'F7:F45'],
    'PREISE': ['A6:L65'],
    'CBD': ['BB8:BB272', 'BE8:DL272'],
    'DB': ['B36:C46'],
    'MGMT': ['E40:N40', 'B76:B92', 'P76:P92'],
    'OtO': ['D14:D15'],
}

def wert(v):
    if isinstance(v, datetime.datetime): return v.date().isoformat()
    if isinstance(v, datetime.date): return v.isoformat()
    if isinstance(v, str) and v.strip() == '': return None
    return v

wb = openpyxl.load_workbook(sys.argv[1], data_only=True, read_only=True)
aus = {}
for blatt, bereiche in BEREICHE.items():
    if blatt not in wb.sheetnames: continue
    ws = wb[blatt]; d = aus.setdefault(blatt, {})
    for b in bereiche:
        c0, r0, c1, r1 = range_boundaries(b if ':' in b else b + ':' + b)
        for row in ws.iter_rows(min_row=r0, max_row=r1, min_col=c0, max_col=c1):
            for c in row:
                v = wert(getattr(c, 'value', None))
                if v is not None: d[f'{CL(c.column)}{c.row}'] = v
# Verweise der IMP-Blätter (Formeln, nicht Werte): Spalte B in IMP_OPEX/IMP_MIETE, Spalte C in IMP_FTE
VERWEIS = re.compile(r"^=\$?'?(OPEX|MIETE|FTE_OH|FTE_PROD)'?!\$?[A-Z]{1,3}\$?(\d+)$")
wf = openpyxl.load_workbook(sys.argv[1], data_only=False, read_only=True)
for blatt, sp, r0 in (('IMP_OPEX', 2, 7), ('IMP_MIETE', 2, 7), ('IMP_FTE', 3, 8)):
    if blatt not in wf.sheetnames: continue
    for row in wf[blatt].iter_rows(min_row=r0, max_row=200, min_col=sp, max_col=sp):
        for c in row:
            m = VERWEIS.match(str(getattr(c, 'value', '') or '').strip())
            if m: aus.setdefault('_VERWEISE', {})[f'{blatt}!{c.row}'] = f'{m.group(1)}!{m.group(2)}'
# Preise, deren Formel nicht der Vorlage folgt (in der Mappe überschrieben): Pseudoblatt _FORMELN
VORLAGE = {'S': '=IFERROR((O{r}/M{r}),"")', 'T': '=IFERROR((P{r}/O{r})*S{r},"")', 'U': '=IFERROR((Q{r}/O{r})*S{r},"")'}
if 'PREISE' in wf.sheetnames:
    for row in wf['PREISE'].iter_rows(min_row=6, max_row=65, min_col=19, max_col=21):
        for c in row:
            f = getattr(c, 'value', None)
            if f is None: continue
            soll = VORLAGE[CL(c.column)].format(r=c.row)
            if str(f).replace(' ', '') != soll:
                aus.setdefault('_FORMELN', {})[f'PREISE!{CL(c.column)}{c.row}'] = str(f)
                v = wert(wb['PREISE'][f'{CL(c.column)}{c.row}'].value)   # der von Hand gesetzte Preis selbst
                if v is not None: aus.setdefault('PREISE', {})[f'{CL(c.column)}{c.row}'] = v
json.dump(aus, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
print(sum(len(v) for v in aus.values()), 'Zellen geschrieben')
