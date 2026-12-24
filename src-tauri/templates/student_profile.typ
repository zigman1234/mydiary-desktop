#let data = json("/data.json")

#set page(
  paper: "a4",
  margin: (top: 15mm, bottom: 15mm, left: 15mm, right: 15mm),
)
#set text(font: "Pretendard", size: 10pt, fill: rgb("#1F2937"), lang: "ko")

#grid(
  columns: (1fr, auto),
  align: (left + bottom, right + bottom),
  [
    #text(size: 18pt, weight: "bold", fill: rgb("#111827"))[학생 관리 기록 카드] \
    #text(size: 8.5pt, weight: "semibold", fill: rgb("#6B7280"))[STUDENT PROFILE & INFORMATION]
  ],
  [
    #set text(size: 9pt, fill: rgb("#4B5563"))
    *출력일자:* #data.printedDate \
    *학생명:* #data.name
  ]
)
#v(2mm)
#line(length: 100%, stroke: 2pt + rgb("#2563EB"))
#v(4mm)

#let sec_title(t) = {
  v(2mm)
  text(size: 10.5pt, weight: "bold", fill: rgb("#1D4ED8"))[■ #t]
  v(1.5mm)
}

#let th_cell(label) = table.cell(fill: rgb("#F9FAFB"), align: center + horizon)[
  #text(size: 9.5pt, weight: "semibold", fill: rgb("#374151"))[#label]
]

#sec_title("기본 인적사항")
#table(
  columns: (20%, 30%, 20%, 30%),
  stroke: 0.6pt + rgb("#D1D5DB"),
  inset: 7pt,
  th_cell("성 명"), [#text(weight: "bold", size: 10.5pt)[#data.name]],
  th_cell("학교 및 학년"), [#data.schoolGrade],

  th_cell("수강 상태"),
  [
    #box(
      fill: if data.isPaused { rgb("#F3F4F6") } else { rgb("#EFF6FF") },
      inset: (x: 6pt, y: 2pt),
      radius: 3pt,
    )[#text(size: 9pt, weight: "semibold", fill: if data.isPaused { rgb("#6B7280") } else { rgb("#1D4ED8") })[#data.statusLabel]]
  ],
  th_cell("최초 입회일"), [#text(weight: "semibold")[#data.enrolledDate]],

  th_cell("주민등록번호"), [#data.residentNumber],
  th_cell("학습 방법"),
  [
    #box(fill: rgb("#EFF6FF"), inset: (x: 6pt, y: 2pt), radius: 3pt)[
      #text(size: 9pt, weight: "semibold", fill: rgb("#1D4ED8"))[#data.studyMethod]
    ]
  ],

  th_cell("휴대전화"), [#text(weight: "semibold")[#data.mobilePhone]],
  th_cell("전화번호"), [#data.phoneNumber],

  th_cell("이메일"), table.cell(colspan: 3)[#data.email],
  th_cell("거주지 주소"), table.cell(colspan: 3)[#data.address],
)

#sec_title("수강 차수 및 등록 이력")
#table(
  columns: (15%, 45%, 15%, 25%),
  stroke: 0.6pt + rgb("#D1D5DB"),
  inset: 6pt,
  table.header(
    table.cell(fill: rgb("#F3F4F6"), align: center)[*차수*],
    table.cell(fill: rgb("#F3F4F6"), align: center)[*수강 기간*],
    table.cell(fill: rgb("#F3F4F6"), align: center)[*상태*],
    table.cell(fill: rgb("#F3F4F6"), align: center)[*비고 / 사유*],
  ),
  ..if data.terms.len() > 0 {
    data.terms.map(t => (
      table.cell(align: center)[#text(weight: "bold")[#t.termNumber 차]],
      table.cell(align: center)[#t.startDate ~ #t.endDate],
      table.cell(align: center)[
        #box(
          fill: if t.status == "paused" { rgb("#F3F4F6") } else { rgb("#DCFCE7") },
          inset: (x: 6pt, y: 2pt),
          radius: 3pt,
        )[#text(size: 8.5pt, weight: "semibold", fill: if t.status == "paused" { rgb("#6B7280") } else { rgb("#16A34A") })[
          #(if t.status == "paused" { "휴회" } else { "수강중" })
        ]]
      ],
      table.cell[#t.reason],
    )).flatten()
  } else {
    (
      table.cell(align: center)[*1차*],
      table.cell(align: center)[#data.enrolledDate ~ #(if data.isPaused { "휴회" } else { "진행중" })],
      table.cell(align: center)[#data.statusLabel],
      table.cell[최초 등록],
    )
  }
)

#sec_title("학부모 (보호자) 정보")
#table(
  columns: (20%, 30%, 20%, 30%),
  stroke: 0.6pt + rgb("#D1D5DB"),
  inset: 7pt,
  th_cell("학부모 성함"), [#data.parentName],
  th_cell("비상 연락처"), [#text(weight: "semibold", fill: rgb("#1D4ED8"))[#data.parentMobilePhone]],
)

#sec_title("특이사항 및 지도 참고내용")
#block(
  width: 100%,
  inset: 9pt,
  radius: 3pt,
  fill: rgb("#F9FAFB"),
  stroke: 0.6pt + rgb("#D1D5DB"),
)[#data.notes]

#v(1fr)
#line(length: 100%, stroke: (paint: rgb("#D1D5DB"), thickness: 0.8pt, dash: "dashed"))
#v(2.5mm)
#grid(
  columns: (1fr, auto),
  text(size: 9pt, fill: rgb("#6B7280"))[MyDiary 학습관리 시스템],
  text(size: 9.5pt, fill: rgb("#111827"))[담당 교사: *#data.teacherName* #box(width: 22mm, stroke: (bottom: 0.8pt + rgb("#111827")))[] (인)],
)
