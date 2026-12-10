# Füllt die Excel-Vorlage V6.1 mit den Eingaben eines Referenzfalls (gleiche Werte wie test/fall-a.js bzw. test/fall-d.js).
# Aufruf: python3 fill.py <Vorlage_V6.1.xlsx> <ziel.xlsx> [A|D1|D2]
#   A  Referenzfall A: 01.01.2028–30.06.2030
#   D1 wie A, aber Teiljahre am Anfang und Ende und unter 12 Monaten: 16.04.2028–15.03.2029
#   D2 wie A, aber innerhalb eines Jahres: 01.03.2028–31.10.2028
#   B  wie A, dazu drei Funktionen in den Schichtmodellen 3–5, Sonderprozesse, Implementierungsteam, Umlage der
#      Implementierung über die Laufzeit, Angebotswährung USD (OtO) und eine Verteilung aller neuen Positionen
import openpyxl, datetime as dt, sys
fall=sys.argv[3] if len(sys.argv)>3 else 'A'
D={'B': dict(start=dt.datetime(2027,7,1), sop=dt.datetime(2028,1,1), eop=dt.datetime(2030,6,30), stapler=[2,3], ffz=(2028,2030), it=(2028,2029),
             mengen=[[40000,42000,21000],[300000,310000,160000],[12,12,6]]),
   'A': dict(start=dt.datetime(2027,7,1), sop=dt.datetime(2028,1,1), eop=dt.datetime(2030,6,30), stapler=[2,3], ffz=(2028,2030), it=(2028,2029),
             mengen=[[40000,42000,21000],[300000,310000,160000],[12,12,6]]),
   'D1': dict(start=dt.datetime(2027,10,16), sop=dt.datetime(2028,4,16), eop=dt.datetime(2029,3,15), stapler=[2,3], ffz=(2028,2029), it=(2028,2028),
             mengen=[[28000,8000],[210000,60000],[8.5,2.5]]),
   'D2': dict(start=dt.datetime(2027,9,1), sop=dt.datetime(2028,3,1), eop=dt.datetime(2028,10,31), stapler=[2], ffz=(2028,2028), it=(2028,2028),
             mengen=[[27000],[200000],[8]])}[fall]
wb=openpyxl.load_workbook(sys.argv[1])
def put(s,ref,v): wb[s][ref]=v
c='COCKPIT'
put(c,'D12','Bayern'); put(c,'D14',D['start']); put(c,'D15',6)
put(c,'D16',D['sop']); put(c,'D17',D['eop'])
put(c,'P7',0.04)   # OPEX-Gewinn abweichend
put(c,'O8',0.02)   # CAPEX-Risiko abweichend
# Personal direkt
f='FTE_PROD'
put(f,'B28','Lager'); put(f,'D28',6); put(f,'F28',0.5); put(f,'I28','SO-SA 3'); put(f,'K28',4)
put(f,'B29','Stapler'); put(f,'D29',7); put(f,'F29',0); put(f,'I29','MO-FR 1')
for col,v in zip('KL',D['stapler']): put(f,f'{col}29',v)
# Overhead
o='FTE_OH'
put(o,'B20','Teamleiter'); put(o,'C20',55000); put(o,'E20',0.05); put(o,'G20',1)
put(o,'B21','Disponent'); put(o,'C21',48000); put(o,'E21',0); put(o,'G21',0.5)
# CAPEX
k='CAPEX'
for col,v in zip('CDEFGHLN',['FFZ & Fahrzeuge','Schubmaststapler',45000,2,D['ffz'][0],D['ffz'][1],5000,'JA']): put(k,f'{col}7',v)
for col,v in zip('CDEFGHN',['IT (Hard-/Software/Infrastruktur)','Scanner',800,10,D['it'][0],D['it'][1],'NEIN']): put(k,f'{col}8',v)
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
for i,(n,menge) in enumerate(zip(['Wareneingang Palette','Kommission Position','Fixpauschale Monat'],D['mengen'])):
    r=6+i; put(pr,f'A{r}',n)
    for j,v in enumerate(menge): put(pr,'CDE'[j]+str(r),v)
# CBD Verteilung: BB=Fixanteil, BE/BF/BG = Anteile Preis 1..3
cb='CBD'
alloc={9:(1,[0,0,1]),10:(1,[0,0,1]),20:(0.2,[0.4,0.6,0]),21:(0.5,[1,0,0]),52:(1,[0.5,0.5,0]),53:(1,[0,0,1]),
       104:(1,[1,0,0]),125:(0,[0.3,0.7,0]),196:(1,[0,0,1]),218:(1,[0.5,0.5,0]),220:(1,[0,0,1])}
for r,(fx,sh) in alloc.items():
    put(cb,f'BB{r}',fx)
    for col,v in zip(['BE','BF','BG'],sh): put(cb,f'{col}{r}',v)
if fall=='B':
    # Personal in den Schichtmodellen 3–5 (MO-FR 2, SO-FR 3, 24/7)
    for r,(n,lg,zl,sm,fte) in zip([30,31,32],[('Versand',6,0,'MO-FR 2',3),('Kommission',6,0.3,'SO-FR 3',5),('Pforte',7,0,'24/7',1.2)]):
        put(f,f'B{r}',n); put(f,f'D{r}',lg); put(f,f'F{r}',zl); put(f,f'I{r}',sm); put(f,f'K{r}',fte)
    # Sonderprozesse (Monatsbasis)
    s='SOPRO'
    put(s,'B7','Sonderprozesse'); put(s,'C7','Inventur'); put(s,'E7',1800); put(s,'F7',1)
    put(s,'B8','Sondereinzelkosten'); put(s,'C8','Zertifizierung'); put(s,'E8',250); put(s,'F8',2)
    # Implementierungsteam: FTE je Woche ab der Projektierung (Spalten K…): Teamleiter (Standortteam aus FTE_OH),
    # Lager (Standortteam aus FTE_PROD), Projektleitung (Anlaufteam mit festem Satz der Vorlage)
    i='IMP_FTE'
    for col in 'KLMN': put(i,f'{col}8',1)
    for col in 'KL': put(i,f'{col}18',2)
    for col in 'KLMNOP': put(i,f'{col}48',0.5)
    # Implementierung über die Laufzeit umlegen
    put(c,'D24','Laufzeit')
    # Angebotswährung
    put('OtO','D14','USD')
    # Verteilung der neuen Positionen: Personal Zeilen 22–24, Sonderprozesse 247/248, Implementierung 268–272
    for r,(fx,sh) in {22:(0.3,[0.5,0.5,0]),23:(0,[0,1,0]),24:(1,[0,0,1]),247:(1,[0,0,1]),248:(0.5,[1,0,0]),
                      268:(1,[0,0,1]),269:(1,[0,0,1]),270:(1,[0,0,1]),271:(1,[0,0,1]),272:(1,[0,0,1])}.items():
        put(cb,f'BB{r}',fx)
        for col,v in zip(['BE','BF','BG'],sh): put(cb,f'{col}{r}',v)
wb.save(sys.argv[2])
