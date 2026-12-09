# Entfernt verbundene Zellen aus der LibreOffice-Ausgabe (openpyxl kann deren Bereichsangaben nicht lesen).
# Aufruf: python3 strip.py <ein.xlsx> <aus.xlsx>
import zipfile,re,sys
src,dst=sys.argv[1],sys.argv[2]
zi=zipfile.ZipFile(src); zo=zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED)
for it in zi.infolist():
    data=zi.read(it.filename)
    if it.filename.startswith('xl/worksheets/sheet'):
        data=re.sub(rb'<mergeCells[^>]*>.*?</mergeCells>',b'',data,flags=re.S)
    zo.writestr(it,data)
zo.close()
