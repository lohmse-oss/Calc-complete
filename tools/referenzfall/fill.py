# Füllt die Excel-Vorlage V6.1 mit den Eingaben von Referenzfall A (gleiche Werte wie test/kalk-kern-test.js).
# Aufruf: python3 fill.py <Vorlage_V6.1.xlsx> <fallA.xlsx>
import openpyxl, datetime as dt, sys
wb=openpyxl.load_workbook(sys.argv[1])
def put(s,ref,v): wb[s][ref]=v
c='COCKPIT'
put(c,'D12','Bayern'); put(c,'D14',dt.datetime(2027,7,1)); put(c,'D15',6)
put(c,'D16',dt.datetime(2028,1,1)); put(c,'D17',dt.datetime(2030,6,30))
put(c,'P7',0.04)   # OPEX-Gewinn abweichend
put(c,'O8',0.02)   # CAPEX-Risiko abweichend
# Personal direkt
f='FTE_PROD'
put(f,'B28','Lager'); put(f,'D28',6); put(f,'F28',0.5); put(f,'I28','SO-SA 3'); put(f,'K28',4)
put(f,'B29','Stapler'); put(f,'D29',7); put(f,'F29',0); put(f,'I29','MO-FR 1'); put(f,'K29',2); put(f,'L29',3)
# Overhead
o='FTE_OH'
put(o,'B20','Teamleiter'); put(o,'C20',55000); put(o,'E20',0.05); put(o,'G20',1)
put(o,'B21','Disponent'); put(o,'C21',48000); put(o,'E21',0); put(o,'G21',0.5)
# CAPEX
k='CAPEX'
for col,v in zip('CDEFGHLN',['FFZ & Fahrzeuge','Schubmaststapler',45000,2,2028,2030,5000,'JA']): put(k,f'{col}7',v)
for col,v in zip('CDEFGHN',['IT (Hard-/Software/Infrastruktur)','Scanner',800,10,2028,2029,'NEIN']): put(k,f'{col}8',v)
# OPEX Leasing + Verbrauch
p='OPEX'
put(p,'B7','FFZ '); put(p,'C7','Leasing Stapler'); put(p,'E7',1200); put(p,'F7',3)
put(p,'A35','JA'); put(p,'B35','Energie'); put(p,'C35','Strom'); put(p,'E35',2500); put(p,'F35',1)
# FREMD
put('FREMD','A8','JA'); put('FREMD','B8','Reinigungs-DL'); put('FREMD','C8','Reinigung'); put('FREMD','D8',1500); put('FREMD','E8',1)
# MIETE
m='MIETE'
put(m,'C8','Halle'); put(m,'D8',5000); put(m,'E8',5.5); put(m,'F8','JA')
put(m,'C10','Büro'); put(m,'D10',200); put(m,'E10',12); put(m,'F10','NEIN')
# Preise + Mengen
pr='PREISE'
for i,(n,menge) in enumerate([('Wareneingang Palette',[40000,42000,21000]),('Kommission Position',[300000,310000,160000]),('Fixpauschale Monat',[12,12,6])]):
    r=6+i; put(pr,f'A{r}',n)
    for j,v in enumerate(menge): put(pr,'CDE'[j]+str(r),v)
# CBD Verteilung: BB=Fixanteil, BE/BF/BG = Anteile Preis 1..3
cb='CBD'
alloc={9:(1,[0,0,1]),10:(1,[0,0,1]),20:(0.2,[0.4,0.6,0]),21:(0.5,[1,0,0]),52:(1,[0.5,0.5,0]),53:(1,[0,0,1]),
       104:(1,[1,0,0]),125:(0,[0.3,0.7,0]),196:(1,[0,0,1]),218:(1,[0.5,0.5,0]),220:(1,[0,0,1])}
for r,(fx,sh) in alloc.items():
    put(cb,f'BB{r}',fx)
    for col,v in zip(['BE','BF','BG'],sh): put(cb,f'{col}{r}',v)
wb.save(sys.argv[2])
