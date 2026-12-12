Attribute VB_Name = "ArabicEq"
Option Explicit
' ===================================================================
'  Arabic Math Editor - Word integration
'  Author: Mohammed Hassan Al-Metwally
'  - InsertArabicEquation : opens the editor, inserts the equation
'  - ArabicEqEditSelected : edits the selected equation
'  - double-click on an equation edits it
'  Works with Office 2010 and later (32-bit and 64-bit).
' ===================================================================
Public gArabicEqEvents As ArabicEqEvents
Public Const ARABIC_EQ_TAG As String = "ARABIC-EQ:"

#If VBA7 Then
Private Declare PtrSafe Sub Sleep Lib "kernel32" (ByVal dwMilliseconds As Long)
#Else
Private Declare Sub Sleep Lib "kernel32" (ByVal dwMilliseconds As Long)
#End If

' Runs when Word starts. If your Normal.dotm already has an
' AutoExec, delete this one and add the line  ArabicEqStart  inside yours.
Public Sub AutoExec()
    ArabicEqStart
End Sub

Public Sub ArabicEqStart()
    On Error Resume Next
    If gArabicEqEvents Is Nothing Then
        Set gArabicEqEvents = New ArabicEqEvents
        Set gArabicEqEvents.App = Application
    End If
End Sub

Public Sub InsertArabicEquation()
    ArabicEqStart
    RunArabicEditor "", Nothing, Nothing, ""
End Sub

Public Sub ArabicEqEditSelected()
    ArabicEqStart
    On Error Resume Next
    If Selection.ShapeRange.Count > 0 Then
        If Left$(Selection.ShapeRange(1).AlternativeText, Len(ARABIC_EQ_TAG)) = ARABIC_EQ_TAG Then Selection.ShapeRange(1).ConvertToInlineShape.Select
    End If
    On Error GoTo 0
    If EditFromSelection(Selection, True) Then Exit Sub
    Tell U("062D062F0651062F0020064506390627062F0644062900200623062F0631062C062A0647062700200645064600200645062D06310631002006270644064506390627062F06440627062A002006270644063906310628064A060C00200623064800200636063900200627064406450624063406310020062F0627062E06440020062C062F064806440020064506460647060C0020062B0645002006230639062F0020062706440645062D0627064806440629002E"), "Select an equation inserted by the Arabic Math Editor, or put the cursor inside a table from it, then try again."
End Sub

' Moves the selected equation in front of the text, free to drag over it,
' or puts a floating equation back in the line. Editing a floating equation puts it back in the line first.
Public Sub ArabicEqFloatToggle()
    ArabicEqStart
    Dim s As InlineShape, sh As Shape, code As String
    On Error Resume Next
    If Selection.ShapeRange.Count > 0 Then
        Set sh = Selection.ShapeRange(1)
        If Left$(sh.AlternativeText, Len(ARABIC_EQ_TAG)) = ARABIC_EQ_TAG Then
            sh.ConvertToInlineShape.Select
            Exit Sub
        End If
    End If
    Set s = FindEquation(Selection)
    If s Is Nothing Then
        Tell U("062D062F0651062F0020064506390627062F0644062900200623062F0631062C062A0647062700200645064600200645062D06310631002006270644064506390627062F06440627062A002006270644063906310628064A060C00200623064800200636063900200627064406450624063406310020062F0627062E06440020062C062F064806440020064506460647060C0020062B0645002006230639062F0020062706440645062D0627064806440629002E"), "Select an equation inserted by the Arabic Math Editor, then try again."
        Exit Sub
    End If
    code = ShapeCode(s)
    Set sh = s.ConvertToShape
    If sh Is Nothing Then Exit Sub
    sh.WrapFormat.Type = 3
    If code <> "" Then sh.AlternativeText = ARABIC_EQ_TAG & code
    sh.Select
End Sub

' Opens what the editor made at the selection: a picture (equation, drawing) or a table.
' insideTable = False keeps double-clicks inside table cells for normal typing.
Public Function EditFromSelection(ByVal sel As Selection, ByVal insideTable As Boolean) As Boolean
    On Error Resume Next
    Dim s As InlineShape, code As String, reg As Range, cellTxt As String
    EditFromSelection = False
    Set s = FindEquation(sel)
    If Not s Is Nothing Then
        EditFromSelection = True
        RunArabicEditor ShapeCode(s), s, Nothing, ""
        Exit Function
    End If
    If Not insideTable Then
        If sel.Information(12) Then Exit Function
    End If
    If FindArabicTable(sel, code, reg, cellTxt) Then
        EditFromSelection = True
        RunArabicEditor code, Nothing, reg, cellTxt
    End If
End Function

' the code an editor picture carries: in its alternative text, or in the link copied from the web editor
Public Function ShapeCode(ByVal s As InlineShape) As String
    On Error Resume Next
    ShapeCode = ""
    If Left$(s.AlternativeText, Len(ARABIC_EQ_TAG)) = ARABIC_EQ_TAG Then
        ShapeCode = Mid$(s.AlternativeText, Len(ARABIC_EQ_TAG) + 1)
        Exit Function
    End If
    If s.Range.Hyperlinks.Count > 0 Then ShapeCode = LinkCode(s.Range.Hyperlinks(1))
End Function

Private Function LinkCode(ByVal h As Hyperlink) As String
    On Error Resume Next
    Dim a As String, k As Long
    LinkCode = ""
    a = h.Address
    If InStr(LCase$(a), "math-editor") = 0 And InStr(LCase$(a), "claude.ai/artifact") = 0 Then Exit Function
    LinkCode = h.SubAddress
    If LinkCode = "" Then
        k = InStr(a, "#")
        If k > 0 Then LinkCode = Mid$(a, k + 1)
    End If
End Function

' a table pasted from the editor: the cursor is inside it, or on the small edit line under it
Public Function FindArabicTable(ByVal sel As Selection, ByRef code As String, ByRef reg As Range, ByRef cellTxt As String) As Boolean
    On Error Resume Next
    Dim t As Table, p As Range, linkPara As Range, k As Long
    FindArabicTable = False
    Set t = Nothing
    Set linkPara = Nothing
    code = ""
    If sel.Information(12) Then
        Set t = sel.Tables(1)
    Else
        Set p = sel.Paragraphs(1).Range
        If p.Hyperlinks.Count > 0 Then
            If Len(LinkCode(p.Hyperlinks(1))) > 0 Then
                Set linkPara = p
                For k = 1 To 3
                    Set p = p.Previous(4, 1)
                    If p Is Nothing Then Exit For
                    If p.Information(12) Then
                        Set t = p.Tables(1)
                        Exit For
                    End If
                Next k
            End If
        End If
    End If
    If t Is Nothing Then Exit Function
    If Left$(t.Descr, Len(ARABIC_EQ_TAG)) = ARABIC_EQ_TAG Then code = Mid$(t.Descr, Len(ARABIC_EQ_TAG) + 1)
    If code = "" And Left$(t.Title, Len(ARABIC_EQ_TAG)) = ARABIC_EQ_TAG Then code = Mid$(t.Title, Len(ARABIC_EQ_TAG) + 1)
    If linkPara Is Nothing Then
        Set p = t.Range.Next(4, 1)
        For k = 1 To 3
            If p Is Nothing Then Exit For
            If p.Information(12) Then Exit For
            If p.Hyperlinks.Count > 0 Then
                If Len(LinkCode(p.Hyperlinks(1))) > 0 Then
                    Set linkPara = p
                    Exit For
                End If
            End If
            Set p = p.Next(4, 1)
        Next k
    End If
    If code = "" And Not linkPara Is Nothing Then code = LinkCode(linkPara.Hyperlinks(1))
    If code = "" Then Exit Function
    Set reg = t.Range.Duplicate
    If Not linkPara Is Nothing Then reg.End = linkPara.End
    cellTxt = TableCellsText(t)
    FindArabicTable = True
End Function

' the text typed in Word in each cell (rows split by ChrW(30), cells by ChrW(31)), so editing keeps it
Private Function TableCellsText(ByVal t As Table) As String
    On Error Resume Next
    Dim c As Cell, s As String, txt As String, r As Long
    r = 0
    For Each c In t.Range.Cells
        txt = c.Range.Text
        If Len(txt) >= 2 Then txt = Left$(txt, Len(txt) - 2)
        If c.Range.InlineShapes.Count > 0 Then txt = Replace(Replace(txt, "/", ""), Chr(1), "")
        If c.RowIndex <> r Then
            If r > 0 Then s = s & ChrW(30)
            r = c.RowIndex
        Else
            s = s & ChrW(31)
        End If
        s = s & txt
    Next c
    TableCellsText = s
End Function

Private Sub DeleteRegion(ByVal reg As Range)
    On Error Resume Next
    Dim k As Long
    For k = 1 To 5
        If reg.Tables.Count = 0 Then Exit For
        reg.Tables(1).Delete
    Next k
    If reg.End > reg.Start Then reg.Delete
End Sub

Public Function FindEquation(ByVal sel As Selection) As InlineShape
    On Error Resume Next
    Dim r As Range, s As InlineShape
    Set FindEquation = Nothing
    If sel.InlineShapes.Count > 0 Then
        Set s = sel.InlineShapes(1)
    Else
        Set r = sel.Range.Duplicate
        r.MoveEnd 1, 1
        If r.InlineShapes.Count > 0 Then Set s = r.InlineShapes(1)
        If s Is Nothing Then
            Set r = sel.Range.Duplicate
            r.MoveStart 1, -1
            If r.InlineShapes.Count > 0 Then Set s = r.InlineShapes(r.InlineShapes.Count)
        End If
    End If
    If Not s Is Nothing Then
        If Len(ShapeCode(s)) > 0 Then Set FindEquation = s
    End If
End Function

Public Sub RunArabicEditor(ByVal code As String, ByVal target As InlineShape, ByVal region As Range, ByVal cellTxt As String)
    Dim fso As Object, sh As Object, exe As String, base As String, cmd As String
    Set fso = CreateObject("Scripting.FileSystemObject")
    Set sh = CreateObject("WScript.Shell")
    exe = EditorPath(fso, sh)
    If exe = "" Then
        Tell U("0644064500200623062C062F002006280631064606270645062C002000AB0645062D06310631002006270644064506390627062F06440627062A002006270644063906310628064A00BB002E0020062B06280651062A06470020062B0645002006270641062A062D06470020064506310629002006480627062D062F0629060C0020062B0645002006230639062F0020062706440645062D0627064806440629002E"), "The Arabic Math Editor program was not found. Install it, open it once, then try again."
        Exit Sub
    End If

    Randomize
    Dim work As String
    work = PickWorkDir(fso, sh)
    If work = "" Then
        Tell U("064406270020064A0648062C062F00200645062C0644062F0020064506240642062A0020064A0645064306460020062706440643062A06270628062900200641064A0647002E002006270637064406280020064506460020064506330624064806440020062706440646063806270645002006270644063306450627062D0020064406280631064606270645062C00200057006F0072006400200628062706440643062A06270628062900200641064A00200645062C0644062F002000540045004D0050002E"), "No writable temporary folder was found. Ask your IT administrator to allow Word to write to your TEMP folder."
        Exit Sub
    End If
    base = work & "\eq-" & Format(Now, "yyyymmddhhnnss") & "-" & CStr(Int(Rnd * 100000))
    On Error GoTo failedEarly
    cmd = Chr(34) & exe & Chr(34) & " --word --out " & Chr(34) & base & Chr(34)
    If Len(code) > 0 Then
        WriteText fso, base & ".in.txt", code
        cmd = cmd & " --in " & Chr(34) & base & ".in.txt" & Chr(34)
    End If
    If Len(cellTxt) > 0 Then
        WriteUnicode fso, base & ".cells.txt", cellTxt
        cmd = cmd & " --cells " & Chr(34) & base & ".cells.txt" & Chr(34)
    End If

    Application.StatusBar = U("0645062D06310631002006270644064506390627062F06440627062A002006270644063906310628064A002006450641062A0648062D202600200623064306450644002006270644064506390627062F064406290020064806270636063A0637002000AB0625062F06310627062C00200641064A00200057006F0072006400BB002006230648002000AB062A062D062F064A062B00200641064A00200057006F0072006400BB002E")
    sh.Run cmd, 1, False

    Do
        DoEvents
        Sleep 150
        If fso.FileExists(base & ".done") Then Exit Do
        If fso.FileExists(base & ".cancel") Then
            CleanUp fso, base
            Application.StatusBar = ""
            Exit Sub
        End If
    Loop
    Application.StatusBar = ""

    On Error GoTo failed
    Dim newCode As String, parts() As String, rng As Range, shp As InlineShape
    newCode = ReadText(fso, base & ".code.txt")
    parts = Split(ReadText(fso, base & ".size.txt"), ";")

    If Not target Is Nothing Then
        Set rng = target.Range
    ElseIf Not region Is Nothing Then
        Set rng = region
    Else
        Set rng = Selection.Range
    End If
    ' a table comes back as a real Word table
    If fso.FileExists(base & ".table.html") Then
        If Not target Is Nothing Then
            rng.Delete
        ElseIf Not region Is Nothing Then
            DeleteRegion rng
        End If
        rng.InsertFile FileName:=base & ".table.html", ConfirmConversions:=False
        CleanUp fso, base
        Exit Sub
    End If
    If Not region Is Nothing Then DeleteRegion rng
    If Not target Is Nothing Then
        ' editing a picture: take the old one out first, so only the updated equation stays
        Dim stp As Long, oldDoc As Document, gone As Boolean
        On Error Resume Next
        Set oldDoc = target.Range.Document
        If target.Range.Hyperlinks.Count > 0 Then target.Range.Hyperlinks(1).Delete
        stp = target.Range.Start
        target.Delete
        gone = (Err.Number = 0)
        Err.Clear
        On Error GoTo failed
        If gone Then Set rng = oldDoc.Range(stp, stp)
    End If
    Set shp = rng.Document.InlineShapes.AddPicture(FileName:=base & ".png", LinkToFile:=False, SaveWithDocument:=True, Range:=rng)
    shp.AlternativeText = ARABIC_EQ_TAG & newCode
    shp.LockAspectRatio = True
    shp.Width = Val(parts(0))
    shp.Height = Val(parts(1))
    shp.Range.Font.Position = -CLng(Val(parts(2)))
    shp.Range.Select
    Selection.Collapse 0
    CleanUp fso, base
    Exit Sub
failedEarly:
    CleanUp fso, base
    Application.StatusBar = ""
    Tell U("062A06390630065106310020062A0634063A064A06440020062706440645062D06310631002E002006270641062A062D002000AB0645062D06310631002006270644064506390627062F06440627062A002006270644063906310628064A00BB002006450646002006420627062606450629002006270628062F06230020064506310629002006480627062D062F06290020062B0645002006230639062F0020062706440645062D0627064806440629002E"), "The editor could not start (" & Err.Number & ": " & Err.Description & "). Open Arabic Math Editor from the Start menu once, then try again."
    Exit Sub
failed:
    CleanUp fso, base
    Tell U("062A063906300651063100200625062F06310627062C002006270644064506390627062F0644062900200641064A00200627064406450633062A0646062F002E"), "The equation could not be inserted: " & Err.Description
End Sub

'' A folder Word can write to: schools often lock the profile folder, so try several places
Private Function PickWorkDir(ByVal fso As Object, ByVal sh As Object) As String
    Dim cand As Variant, d As String, t As String, ts As Object
    PickWorkDir = ""
    For Each cand In Array(sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\ArabicMathEditor\work", _
                           sh.ExpandEnvironmentStrings("%TEMP%") & "\ArabicMathEditor", _
                           sh.ExpandEnvironmentStrings("%TMP%") & "\ArabicMathEditor", _
                           sh.ExpandEnvironmentStrings("%APPDATA%") & "\ArabicMathEditor\work", _
                           sh.ExpandEnvironmentStrings("%USERPROFILE%") & "\.ArabicMathEditor", _
                           sh.ExpandEnvironmentStrings("%PUBLIC%") & "\ArabicMathEditor")
        d = CStr(cand)
        On Error Resume Next
        Err.Clear
        MakeDeep fso, d
        t = d & "\w-" & CStr(Int(Rnd * 1000000)) & ".tmp"
        Set ts = fso.CreateTextFile(t, True, False)
        If Err.Number = 0 Then
            ts.Write "ok"
            ts.Close
            fso.DeleteFile t, True
            If Err.Number = 0 Then
                PickWorkDir = d
                On Error GoTo 0
                Exit Function
            End If
        End If
        Err.Clear
        On Error GoTo 0
    Next cand
End Function

Private Sub MakeDeep(ByVal fso As Object, ByVal d As String)
    Dim par As String
    If fso.FolderExists(d) Then Exit Sub
    par = fso.GetParentFolderName(d)
    If par <> "" And par <> d Then MakeDeep fso, par
    fso.CreateFolder d
End Sub

Private Function EditorPath(ByVal fso As Object, ByVal sh As Object) As String
    Dim p As String, ts As Object, cand As Variant
    EditorPath = ""
    p = sh.ExpandEnvironmentStrings("%APPDATA%") & "\ArabicMathEditor\exe-path.txt"
    If fso.FileExists(p) Then
        Set ts = fso.OpenTextFile(p, 1, False, -1)
        p = Trim$(ts.ReadAll)
        ts.Close
        If fso.FileExists(p) Then EditorPath = p: Exit Function
    End If
    For Each cand In Array(sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\ArabicMathEditor\ArabicMathEditor.exe", _
                           sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Microsoft\WindowsApps\ArabicMathEditor.exe", _
                           sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\ArabicMathEditor\ArabicMathEditor.exe")
        If fso.FileExists(cand) Then EditorPath = cand: Exit Function
    Next cand
End Function

Private Sub WriteText(ByVal fso As Object, ByVal path As String, ByVal txt As String)
    Dim ts As Object
    Set ts = fso.CreateTextFile(path, True, False)
    ts.Write txt
    ts.Close
End Sub

Private Sub WriteUnicode(ByVal fso As Object, ByVal path As String, ByVal txt As String)
    Dim ts As Object
    Set ts = fso.CreateTextFile(path, True, True)
    ts.Write txt
    ts.Close
End Sub

Private Function ReadText(ByVal fso As Object, ByVal path As String) As String
    Dim ts As Object
    Set ts = fso.OpenTextFile(path, 1, False, 0)
    ReadText = Trim$(ts.ReadAll)
    ts.Close
End Function

Private Sub CleanUp(ByVal fso As Object, ByVal base As String)
    On Error Resume Next
    Dim ext As Variant
    For Each ext In Array(".png", ".code.txt", ".size.txt", ".done", ".cancel", ".in.txt", ".cells.txt", ".table.html")
        If fso.FileExists(base & ext) Then fso.DeleteFile base & ext, True
    Next ext
End Sub

Private Sub Tell(ByVal arabic As String, ByVal english As String)
    Application.StatusBar = arabic
    MsgBox english, vbInformation, "Arabic Math Editor"
End Sub

Private Function U(ByVal h As String) As String
    Dim i As Long, s As String
    For i = 1 To Len(h) Step 4
        s = s & ChrW(CLng("&H" & Mid$(h, i, 4)))
    Next i
    U = s
End Function
