#let data = json("/data.json")

#set page(
  paper: "a4",
  margin: (top: 15mm, bottom: 15mm, left: 15mm, right: 15mm),
)
#set text(font: "Pretendard", size: 9.5pt, fill: rgb("#1F2937"), lang: "ko")

#grid(
  columns: (1fr, auto),
  align: (left + bottom, right + bottom),
  [
    #text(size: 18pt, weight: "bold", fill: rgb("#111827"))[수업 일지 및 학습 보고서] \
    #text(size: 8.5pt, weight: "semibold", fill: rgb("#6B7280"))[STUDENT CLASS RECORDS & REPORT]
  ],
  [
    #set text(size: 9pt, fill: rgb("#4B5563"))
    *학생명:* #text(size: 10pt, weight: "bold", fill: rgb("#111827"))[#data.studentName] #data.schoolGrade \
    *조회 기간:* #data.periodTitle \
    *총 수업 횟수:* *#data.totalCount 회차*
  ]
)
#v(2mm)
#line(length: 100%, stroke: 2pt + rgb("#2563EB"))
#v(4mm)

#table(
  columns: (7%, 14%, 15%, 18%, 46%),
  stroke: 0.6pt + rgb("#D1D5DB"),
  inset: 6pt,
  fill: (_, row) => if row == 0 { rgb("#F3F4F6") } else if calc.even(row) { rgb("#FAFAFA") } else { white },
  table.header(
    table.cell(align: center)[*회차*],
    table.cell(align: center)[*수업일자*],
    table.cell(align: center)[*수업시간*],
    table.cell(align: center)[*과정 / 진도*],
    table.cell(align: center)[*수업 내용 및 지도 사항*],
  ),
  ..if data.records.len() > 0 {
    data.records.map(r => (
      table.cell(align: center)[#text(weight: "semibold")[#r.roundNumber]],
      table.cell(align: center)[#r.classDate],
      table.cell(align: center)[#r.classTime],
      table.cell[#text(weight: "semibold", fill: rgb("#1D4ED8"))[#r.course]],
      table.cell[#r.content],
    )).flatten()
  } else {
    (
      table.cell(colspan: 5, align: center, inset: 18pt)[
        #text(fill: rgb("#6B7280"))[등록된 수업 일지가 없습니다.]
      ],
    )
  }
)

#v(6mm)
#line(length: 100%, stroke: (paint: rgb("#D1D5DB"), thickness: 0.8pt, dash: "dashed"))
#v(2.5mm)
#grid(
  columns: (1fr, auto),
  text(size: 9pt, fill: rgb("#6B7280"))[MyDiary 학습관리 시스템 | 성장의 기록],
  text(size: 9.5pt, fill: rgb("#111827"))[지도 교사: *#data.teacherName* #box(width: 22mm, stroke: (bottom: 0.8pt + rgb("#111827")))[] (인)],
)
