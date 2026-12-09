#!/bin/bash
# Rechnet eine Mappe mit LibreOffice neu und speichert sie als xlsx. Aufruf: recalc.sh <eingabe.xlsx> <ausgabeordner>
soffice --headless --calc --convert-to xlsx:"Calc MS Excel 2007 XML" --outdir "$2" "$1" >/dev/null 2>&1
