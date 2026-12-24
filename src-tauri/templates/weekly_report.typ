#let data = json("/data.json")

// 과밀 데이터에서도 A4 1장에 정확히 수납되도록 동적 밀도 조절
#let total_items = data.scheduleItems.len()
#let max_slot_density = {
  let counts = (:)
  for item in data.scheduleItems {
    let h_str = item.startTime.split(":").at(0, default: "0")
    let key = str(item.dayOfWeek) + "_" + h_str
    let cur = counts.at(key, default: 0)
    counts.insert(key, cur + 1)
  }
  let m = 0
  for (_, v) in counts {
    if v > m { m = v }
  }
  m
}

#let is_dense = total_items > 18 or max_slot_density >= 3
#let is_ultra_dense = total_items > 30 or max_slot_density >= 4

#let card_font = if is_ultra_dense { 5.4pt } else if is_dense { 6.3pt } else { 7.4pt }
#let addr_font = if is_ultra_dense { 5.0pt } else if is_dense { 5.8pt } else { 6.8pt }
#let cell_inset = if is_ultra_dense { 1.4pt } else if is_dense { 1.8pt } else { 2.4pt }
#let row_reg_h = if is_ultra_dense { 15.2mm } else if is_dense { 16.0mm } else { 17.5mm }
#let sun_row_h = if is_ultra_dense { 13.5mm } else if is_dense { 14.5mm } else { 15.8mm }
#let note_font = if is_ultra_dense { 6.2pt } else if is_dense { 6.8pt } else { 7.6pt }

#set page(
  paper: "a4",
  margin: (top: 5mm, bottom: 3mm, left: 5mm, right: 5mm),
)
#set text(font: "Pretendard", size: card_font, lang: "ko")

#let parse_hour(t) = {
  let raw = t.trim()
  if raw == "" { return -1 }
  let parts = raw.split(":")
  let digits = parts.at(0).matches(regex("\\d+"))
  if digits.len() == 0 { return -1 }
  int(digits.at(0).text)
}

#let items_for_slot(day_of_week, hour) = {
  data.scheduleItems.filter(it => {
    if int(it.dayOfWeek) != day_of_week { return false }
    let h = parse_hour(it.startTime)
    if h < 0 { return false }
    if hour == 9 { h <= 9 }
    else if hour == 20 { h >= 20 }
    else { h == hour }
  })
}

#let sunday_items_for_slot(hour) = {
  data.scheduleItems.filter(it => {
    if int(it.dayOfWeek) != 7 { return false }
    let h = parse_hour(it.startTime)
    if h < 0 { return false }
    if hour == 10 { h <= 10 }
    else if hour == 13 { h == 12 or h == 13 }
    else if hour == 18 { h >= 18 }
    else { h == hour }
  })
}

#let render_cards(items) = {
  if items.len() == 0 { return [] }
  stack(
    spacing: if is_ultra_dense { 1pt } else { 1.8pt },
    ..items.enumerate().map(((idx, item)) => {
      let sep = if idx > 0 {
        line(length: 100%, stroke: 0.35pt + rgb("#CBD5E1"))
      } else { none }
      let block_body = block(width: 100%, spacing: 0pt)[
        #set par(leading: 0.38em)
        #text(weight: "bold", fill: rgb("#0F172A"))[#item.startTime #item.studentName]
        #if item.subject != "" {
          [\ ]
          text(weight: "bold", fill: rgb("#1D4ED8"))[\[#item.subject\]]
        }
        #if item.address != "" and not is_ultra_dense {
          [\ ]
          text(size: addr_font, fill: rgb("#475569"))[#item.address]
        }
        #for pl in item.phoneLines {
          if pl != "" {
            [\ ]
            text(size: addr_font, fill: rgb("#475569"))[#pl]
          }
        }
        #if item.statusNote != "" {
          [\ ]
          text(weight: "bold", fill: rgb("#DC2626"))[※ => #item.statusNote]
        }
      ]
      if sep != none { stack(spacing: 1pt, sep, block_body) } else { block_body }
    })
  )
}

#align(center)[
  #text(size: 13.5pt, fill: rgb("#0F172A"))[#data.title]
]
#v(1.5mm)

#let day_labels = data.dayLabels
#let d0 = day_labels.at(0, default: "월")
#let d1 = day_labels.at(1, default: "화")
#let d2 = day_labels.at(2, default: "수")
#let d3 = day_labels.at(3, default: "목")
#let d4 = day_labels.at(4, default: "금")
#let d5 = day_labels.at(5, default: "토")

#let time_rows = (
  ("1시", 13), ("2시", 14), ("3시", 15), ("4시", 16),
  ("5시", 17), ("6시", 18), ("7시", 19), ("8시", 20),
)

#let make_row(label, hour) = (
  table.cell(fill: rgb("#F8FAFC"), align: center + horizon)[#text(weight: "bold", size: 8.5pt)[#label]],
  table.cell(fill: white)[#render_cards(items_for_slot(1, hour))],
  table.cell(fill: white)[#render_cards(items_for_slot(2, hour))],
  table.cell(colspan: 2, fill: white)[#render_cards(items_for_slot(3, hour))],
  table.cell(fill: white)[#render_cards(items_for_slot(4, hour))],
  table.cell(colspan: 2, fill: white)[#render_cards(items_for_slot(5, hour))],
  table.cell(fill: white)[#render_cards(items_for_slot(6, hour))],
)

#let render_note_section(title, lines) = [
  #text(size: note_font + 0.6pt, weight: "bold")[▶ #title]
  #for l in lines [
    \ #text(size: note_font)[• #l]
  ]
  #v(1.5pt)
]

#table(
  columns: (6.18%, 15.28%, 15.28%, 7.26%, 9.10%, 15.28%, 7.26%, 9.10%, 15.28%),
  rows: (
    5.5mm, 5.5mm, 7mm, row_reg_h, row_reg_h, 6mm,
    row_reg_h, row_reg_h, row_reg_h, row_reg_h, row_reg_h, row_reg_h, row_reg_h, row_reg_h,
    6mm, sun_row_h, sun_row_h, sun_row_h, sun_row_h
  ),
  stroke: 0.5pt + rgb("#475569"),
  inset: cell_inset,
  align: left + top,

  // Row 1: 최상단 타이틀
  table.cell(colspan: 9, fill: rgb("#F1F5F9"), align: center + horizon)[
    #text(size: 9.5pt, weight: "bold")[학원수업 / 방문수업]
  ],
  // Row 2: 요일 헤더
  table.cell(fill: rgb("#F1F5F9"))[],
  table.cell(fill: rgb("#F1F5F9"), align: center + horizon)[#text(size: 8.8pt, weight: "bold")[#d0]],
  table.cell(fill: rgb("#F1F5F9"), align: center + horizon)[#text(size: 8.8pt, weight: "bold")[#d1]],
  table.cell(colspan: 2, fill: rgb("#F1F5F9"), align: center + horizon)[#text(size: 8.8pt, weight: "bold")[#d2]],
  table.cell(fill: rgb("#F1F5F9"), align: center + horizon)[#text(size: 8.8pt, weight: "bold")[#d3]],
  table.cell(colspan: 2, fill: rgb("#F1F5F9"), align: center + horizon)[#text(size: 8.8pt, weight: "bold")[#d4]],
  table.cell(fill: rgb("#EBDEF1"), align: center + horizon)[#text(size: 8.8pt, weight: "bold")[#d5]],

  // Row 3~5: 오전 9시~11시
  ..make_row("9시", 9),
  ..make_row("10시", 10),
  ..make_row("11시", 11),

  // Row 6: 점심시간
  table.cell(fill: rgb("#FEF9C3"), align: center + horizon)[#text(weight: "bold", size: 8.5pt)[12:00]],
  table.cell(colspan: 8, fill: rgb("#FEF9C3"), align: center + horizon)[
    #text(weight: "bold", size: 8.5pt)[12:00 ~ 13:00 점심 및 이동 시간]
  ],

  // Row 7~14: 오후 1시~8시
  ..time_rows.map(((lbl, hr)) => make_row(lbl, hr)).flatten(),

  // Row 15: 하단 섹션 헤더
  table.cell(colspan: 3, fill: rgb("#DFE6F7"), align: center + horizon)[
    #text(weight: "bold", size: 8.5pt)[■ 기타 업무 (전달물 / 특이사항)]
  ],
  table.cell(colspan: 6, fill: rgb("#EBDEF1"), align: center + horizon)[
    #text(weight: "bold", size: 8.5pt)[#data.sundayLabel]
  ],

  // Row 16~19: 좌측 기타업무 통합 + 우측 일요일 2열
  table.cell(rowspan: 4, colspan: 3, fill: rgb("#F1F5F9"))[
    #render_note_section("금주 주요사항", data.mainNotes)
    #render_note_section("전주 결석", data.prevAbsentNotes)
    #render_note_section("특이사항", data.specialNotes)
  ],
  table.cell(align: center + horizon, fill: white)[#text(weight: "bold", size: 8.5pt)[10시]],
  table.cell(colspan: 2, fill: white)[#render_cards(sunday_items_for_slot(10))],
  table.cell(align: center + horizon, fill: white)[#text(weight: "bold", size: 8.5pt)[3시]],
  table.cell(colspan: 2, fill: white)[#render_cards(sunday_items_for_slot(15))],

  table.cell(align: center + horizon, fill: white)[#text(weight: "bold", size: 8.5pt)[11시]],
  table.cell(colspan: 2, fill: white)[#render_cards(sunday_items_for_slot(11))],
  table.cell(align: center + horizon, fill: white)[#text(weight: "bold", size: 8.5pt)[4시]],
  table.cell(colspan: 2, fill: white)[#render_cards(sunday_items_for_slot(16))],

  table.cell(align: center + horizon, fill: white)[#text(weight: "bold", size: 8.5pt)[1시]],
  table.cell(colspan: 2, fill: white)[#render_cards(sunday_items_for_slot(13))],
  table.cell(align: center + horizon, fill: white)[#text(weight: "bold", size: 8.5pt)[5시]],
  table.cell(colspan: 2, fill: white)[#render_cards(sunday_items_for_slot(17))],

  table.cell(align: center + horizon, fill: white)[#text(weight: "bold", size: 8.5pt)[2시]],
  table.cell(colspan: 2, fill: white)[#render_cards(sunday_items_for_slot(14))],
  table.cell(align: center + horizon, fill: white)[#text(weight: "bold", size: 8.5pt)[6시]],
  table.cell(colspan: 2, fill: white)[#render_cards(sunday_items_for_slot(18))],
)
