import { useState } from 'react'
import { Upload } from 'lucide-react'
import * as linksApi from '../../api/links'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Modal } from '../../shared/ui/Modal'
import { Button, Field } from '../../shared/ui/primitives'
import { buildCsvPayload, parseCsv } from '../../utils/csv'

export function BulkCreateModal({ groups, onClose, onDone }) {
  const { tr } = useLanguage()
  const toast = useToast()
  const [text, setText] = useState('')
  const [rows, setRows] = useState([])
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)

  const applyText = (value) => {
    setText(value)
    setResult(null)
    if (!value.trim()) {
      setRows([])
      setError('')
      return
    }
    try {
      const parsed = parseCsv(value)
      setRows(parsed)
      setError(parsed.length ? '' : tr('В CSV не найдено строк со ссылками'))
    } catch (parseError) {
      setRows([])
      setError(parseError.message)
    }
  }

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    applyText(await file.text())
  }

  const handleSubmit = async () => {
    if (!rows.length) {
      setError(tr('Добавьте CSV-файл или вставьте строки'))
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const response = await linksApi.bulkCreate(buildCsvPayload(rows, groups))
      setResult(response)
      onDone()
      if (response.createdCount) {
        toast.success(tr('Создано ссылок: {count}', { count: response.createdCount }))
      }
      if (response.failedCount) {
        toast.error(tr('Не создано: {count}', { count: response.failedCount }))
      }
    } catch (requestError) {
      setError(getApiError(requestError, tr('Не удалось создать ссылки')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={tr('Массовое создание из CSV')}
      subtitle={tr('Столбцы: url (обязательно), title, alias, group, maxClicks, expiresAt, tags, password')}
      onClose={onClose}
      footer={
        result ? (
          <Button variant="primary" onClick={onClose}>{tr('Готово')}</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>{tr('Отмена')}</Button>
            <Button variant="primary" onClick={handleSubmit} loading={submitting} disabled={!rows.length}>
              <Upload size={16} />
              {tr('Создать {count}', { count: rows.length || '' })}
            </Button>
          </>
        )
      }
    >
      <div className="stack">
        <Field
          label={tr('CSV-файл')}
          hint={tr('Максимум 500 строк. Разделитель — запятая или точка с запятой.')}
        >
          <input className="input" type="file" accept=".csv,text/csv" onChange={handleFile} />
        </Field>
        <Field
          label={fileName
            ? tr('Содержимое: {name}', { name: fileName })
            : tr('Или вставьте CSV вручную')}
        >
          <textarea
            className="textarea"
            rows={8}
            value={text}
            onChange={(event) => applyText(event.target.value)}
            placeholder={'url,title,alias,group,maxClicks,tags\nhttps://example.com,Пример,example,Маркетинг,100,акция|лендинг'}
          />
        </Field>
        {error ? <div className="form-error">{error}</div> : null}
        {rows.length ? (
          <div className="muted small">
            {tr('Распознано строк: {count}. Первая ссылка: {url}', {
              count: rows.length,
              url: rows[0].originalurl,
            })}
          </div>
        ) : null}
        {result ? (
          <div className="stack">
            <div className="form-success">
              {tr('Создано: {created}. Ошибок: {failed}.', {
                created: result.createdCount,
                failed: result.failedCount,
              })}
            </div>
            {result.failed?.length ? (
              <div className="stack small">
                {result.failed.slice(0, 10).map((item) => (
                  <div key={item.index} className="form-error">
                    {tr('Строка {row}: {message}', {
                      row: item.index + 2,
                      message: item.message,
                    })}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
