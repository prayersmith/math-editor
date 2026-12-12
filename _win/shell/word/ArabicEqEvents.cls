VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
END
Attribute VB_Name = "ArabicEqEvents"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = False
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
Option Explicit
' Double-click on an equation or drawing from the Arabic Math Editor, or on the small edit line
' under one of its tables, opens it for editing. Double-clicks inside table cells stay normal typing.
Public WithEvents App As Word.Application

Private Sub App_WindowBeforeDoubleClick(ByVal Sel As Selection, Cancel As Boolean)
    On Error Resume Next
    If EditFromSelection(Sel, False) Then Cancel = True
End Sub
