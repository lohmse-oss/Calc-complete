# Liest die Sollwerte aus der neu berechneten Mappe (Ausgabe von strip.py) und schreibt test/daten/kalk-v61-fall<Fall>.json.
# Aufruf: python3 extract.py <fallA_neu_berechnet.xlsx> <fallA_eingaben.xlsx> <ziel.json>
import json, sys, openpyxl
from openpyxl.utils import column_index_from_string as CI

def load(p):
    wb = openpyxl.load_workbook(p, data_only=True, read_only=True)
    return {ws.title: {c.coordinate: c.value for row in ws.iter_rows() for c in row if getattr(c, 'value', None) is not None} for ws in wb.worksheets}

b = load(sys.argv[1]); g = {}
def take(s, refs):
    for r in refs: g[f'{s}!{r}'] = b[s].get(r)
take('MGMT', [f'{c}{r}' for r in [42,44,45,46,47,48,49,50,52,53,54,55,56,57,58,60,61,62,63,64,66,67,72,73] + list(range(84, 94)) + [95,96,97,98,99,100,101] for c in 'EFG'] + ['O101', 'O100'])
take('FTE_PROD', [f'{c}{r}' for c in 'KLM' for r in [8,9,10,14,16,19,20,22,23]] + ['V62','W62','X62','BX62','DE62','EL62','V63','W63','BX63','DE63','AR28','AS28','AR29','AS29','AG28','AG29','BC62','BC63','E28','E29','L62','M62','L63','M63','Y19','Y20','Y21','K11','K12','K13','K15','I4'])
take('FTE_OH', [f'{c}{r}' for c in 'GHI' for r in [14,16]] + ['BJ20','BK20','BL20','BJ21','AC20','U15','R17'])
take('SZ', ['X46','AO46','X45','AO45','X40','AO40','X41','X39','AO39','X35','AO35'])
take('CAPEX', ['J7','M7','J8','M8','P7','Q7','R7','AA7','AL7','AW7','BH7','BT7','CE7','GC7','P8','BH8','GC8','BH63','EI63'])
take('CBD', ['AJ274','AJ20','AJ21','AJ52','AJ104','AJ125','AJ196','AJ218','AJ220','AJ9','AJ10','AL9','AL20','AL52'])
take('PREISE', [f'{c}{r}' for c in 'MOPQSTU' for r in (6,7,8)])
take('OPEX', ['JN7','JO7','JP7','JN35','JO35','JP35'])
take('COCKPIT', ['M15','M17','M18'])
# Fall B: Sonderprozesse, Implementierung (Team, Umlage), Schichtmodelle 3–5, OtO-Werte, Vollkosten-Stundensatz, GWG
take('MGMT', [f'{c}{r}' for r in [77,78,79,80,81,82,84,85,86,87,88] for c in 'EFGP'] + [f'P{r}' for r in range(105, 112)] +
     ['O107','O111','M15','M16','M17','M19','M24','C24','H22','H24'])
take('SOPRO', ['H27','J34','K34','L34','T34','AA34','AE34'])
take('IMP_FTE', [f'{c}{r}' for c in 'EFGHIJ' for r in (8, 18, 48)] + ['I65','I66','I67','J65','J66','J67'])
take('VII_IMP_GES', [f'{c}{r}' for c in 'CDE' for r in range(7, 14)])
take('SZ', [f'{c}{r}' for c in ['BF','BW','CN'] for r in (35, 39, 40, 45, 46)])
take('FTE_PROD', [f'{c}{r}' for c in ['BX','DE','EL'] for r in (64, 65, 66)] + [f'{c}{r}' for c in ['AG','AR','AS'] for r in (30, 31, 32)] + ['V16','E30','E31','E32'])
take('OtO', ['B19','B21','B23','B25','B27','B35','B37','B39','D15','D16'])
take('CAPEX', ['K57','K58','L2','B7','B8'])
take('CBD', ['AJ22','AJ23','AJ24','AJ247','AJ248'] + [f'AJ{r}' for r in range(268, 273)] + [f'V{r}' for r in range(268, 273)])
# Schichtmodelle: Zuschlagszonen und Belegung 7 × 24 der Modelle 1 bis 5
ws = openpyxl.load_workbook(sys.argv[2])['SZ']
def grid(c0):
    c = CI(c0); return [[ws.cell(6 + h, c + d).value or 0 for h in range(24)] for d in range(7)]
g['_sz'] = {'zonen': [[ws.cell(6 + h, 3 + d).value for h in range(24)] for d in range(7)],
            'zuschlaege': {ws.cell(r, 11).value: ws.cell(r, 12).value for r in range(33, 42)},
            'modelle': [{'name': ws[f'{n}5'].value, 'belegung': grid(c), 'wochenKorrektur': ws[k].value} for n, c, k in [('J','L','X42'), ('AA','AC','AO42'), ('AR','AT','BF42'), ('BI','BK','BW42'), ('BZ','CB','CN42')]]}
json.dump(g, open(sys.argv[3], 'w'), indent=0, default=str)
print(len(g), 'Sollwerte geschrieben,', sum(1 for v in g.values() if v is None), 'leer')
