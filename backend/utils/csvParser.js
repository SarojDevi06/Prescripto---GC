// Lightweight RFC-4180 compliant CSV parser for admin bulk imports (hospitals & doctors)

const normalizeHeader = (header = '') =>
    String(header || '')
        .replace(/^\uFEFF/, '')
        .trim()
        .toLowerCase()
        .replace(/[\s_-]+/g, '')

export const splitCsvLine = (line = '') => {
    const cells = []
    let current = ''
    let inQuotes = false

    for (let i = 0; i < line.length; i++) {
        const ch = line[i]
        const next = line[i + 1]

        if (ch === '"') {
            if (inQuotes && next === '"') {
                current += '"'
                i++
            } else {
                inQuotes = !inQuotes
            }
        } else if (ch === ',' && !inQuotes) {
            cells.push(current.trim())
            current = ''
        } else {
            current += ch
        }
    }

    cells.push(current.trim())
    return cells
}

export const parseCsvText = (csvText = '') => {
    const cleanText = String(csvText || '').replace(/^\uFEFF/, '').trim()
    if (!cleanText) {
        return { headers: [], rows: [], error: 'CSV content is empty' }
    }

    // Split physical lines while preserving quoted newlines
    const rawLines = []
    let buffer = ''
    let inQuotes = false

    for (let i = 0; i < cleanText.length; i++) {
        const ch = cleanText[i]
        if (ch === '"') {
            if (inQuotes && cleanText[i + 1] === '"') {
                buffer += '""'
                i++
                continue
            }
            inQuotes = !inQuotes
            buffer += ch
        } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
            if (ch === '\r' && cleanText[i + 1] === '\n') i++
            if (buffer.trim()) rawLines.push(buffer)
            buffer = ''
        } else {
            buffer += ch
        }
    }
    if (buffer.trim()) rawLines.push(buffer)

    if (rawLines.length < 2) {
        return {
            headers: [],
            rows: [],
            error: 'CSV must contain a header row and at least one data row'
        }
    }

    const rawHeaders = splitCsvLine(rawLines[0])
    const headers = rawHeaders.map(normalizeHeader)
    const rows = []

    for (let idx = 1; idx < rawLines.length; idx++) {
        const values = splitCsvLine(rawLines[idx])
        if (values.every(v => !v)) continue

        const rowObj = { _rowNumber: idx + 1 }
        headers.forEach((h, colIdx) => {
            if (h) rowObj[h] = values[colIdx] !== undefined ? values[colIdx].trim() : ''
        })
        rows.push(rowObj)
    }

    return { headers, rows, error: null }
}

export const parseListField = (value = '') => {
    if (Array.isArray(value)) {
        return value.map(item => String(item || '').trim()).filter(Boolean)
    }
    return String(value || '')
        .split(/[|;]+/)
        .map(item => item.trim())
        .filter(Boolean)
}
