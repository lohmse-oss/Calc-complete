# Fall C: Sollwerte aus einer Kundenmappe V6.0 (P2, nicht im Repository) und die anonymisierte Projektakte dazu.
# Aufruf: python3 -I fall-c.py <mappe_v60.xlsx> <ziel.json>
# Gelesen werden nur Zahlen (berechnete Werte, wie Excel sie gespeichert hat): MGMT-Übersicht je Jahr (V6.0: Zeilen 39–107,
# vier Zeilen höher als in V6.1), Laufzeitsummen, Preise (PREISE M, S, T, U) und die Kosten der Implementierungsteams.
# Die Projektakte liegt fertig in test/daten/fall-c-projekt.json (einmalig mit dem früheren Import erzeugt, siehe LIESMICH.md).
import json, sys, openpyxl

wb = openpyxl.load_workbook(sys.argv[1], data_only=True, read_only=True)
g = {}
def take(blatt, refs):
    ws = wb[blatt]
    for ref in refs:
        v = ws[ref].value
        if isinstance(v, (int, float)) and not isinstance(v, bool): g[f'{blatt}!{ref}'] = v
take('MGMT', [f'{c}{r}' for r in range(39, 108) for c in 'EFGH'] + ['O96', 'O97'] + [f'P{r}' for r in range(101, 108)])
take('PREISE', [f'{c}{r}' for r in range(6, 66) for c in 'MOSTU'])
take('IMP_FTE', ['I65', 'I66', 'I67'])
json.dump(g, open(sys.argv[2], 'w', encoding='utf-8'), indent=0, sort_keys=True)
print(len(g), 'Sollwerte geschrieben')
