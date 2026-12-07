const normalizeHeader = (value) => String(value || '')
  .trim()
  .toLowerCase()
  .replace(/\s+/g, '')

const HEADER_ALIASES = {
  originalurl: ['originalurl', 'url', 'link', 'ссылка', 'адрес', 'оригинальнаяссылка'],
  title: ['title', 'name', 'название', 'заголовок'],
  alias: ['alias', 'shortcode', 'алиас', 'код'],
  group: ['group', 'группа'],
  maxclicks: ['maxclicks', 'clickslimit', 'limit', 'лимит', 'лимитпереходов'],
  expiresat: ['expiresat', 'expires', 'дата', 'датаокончания'],
  tags: ['tags', 'теги'],
  password: ['password', 'пароль'],
}

const resolveHeader = (header) => {
  const normalized = normalizeHeader(header)
  return Object.entries(HEADER_ALIASES).find(([, aliases]) => aliases.includes(normalized))?.[0] || null
}

const parseRows = (text, delimiter) => {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === delimiter) {
      row.push(cell.trim())
      cell = ''
    } else if (char === '\n') {
      row.push(cell.trim())
      if (row.some((value) => value !== '')) rows.push(row)
      row = []
      cell = ''
    } else if (char !== '\r') {
      cell += char
    }
  }
  row.push(cell.trim())
  if (row.some((value) => value !== '')) rows.push(row)
  return rows
}

export const parseCsv = (text) => {
  const source = String(text || '').replace(/^\uFEFF/, '').trim()
  if (!source) return []
  const firstLine = source.split(/\r?\n/, 1)[0]
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ','
  const rows = parseRows(source, delimiter)
  if (rows.length < 2) return []
  const headers = rows[0].map(resolveHeader)
  if (!headers.includes('originalurl')) {
    throw new Error('В CSV нужен столбец url/originalUrl/ссылка')
  }
  return rows.slice(1).map((values) => {
    const item = {}
    headers.forEach((header, index) => {
      if (header && values[index] !== undefined && values[index] !== '') {
        item[header] = values[index]
      }
    })
    return item
  }).filter((item) => item.originalurl)
}

export const buildCsvPayload = (rows, groups = []) => {
  const groupMap = new Map(groups.map((group) => [group.name.toLowerCase(), group.id]))
  return rows.map((row) => {
    const payload = { originalUrl: row.originalurl }
    if (row.title) payload.title = row.title
    if (row.alias) payload.alias = row.alias
    if (row.password) payload.password = row.password
    if (row.group) {
      const groupId = groupMap.get(String(row.group).toLowerCase())
      if (groupId) payload.groupId = groupId
    }
    if (row.maxclicks) {
      const maxClicks = Number(row.maxclicks)
      if (Number.isInteger(maxClicks) && maxClicks > 0) payload.maxClicks = maxClicks
    }
    if (row.expiresat) payload.expiresAt = row.expiresat
    if (row.tags) {
      payload.tags = String(row.tags)
        .split(/[|,]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 10)
    }
    return payload
  })
}
