import { Download, ExternalLink } from 'lucide-react'
import { Modal } from '../../shared/ui/Modal'
import { Button } from '../../shared/ui/primitives'
import { copyText } from '../../utils/download'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'

export function QrModal({ data, onClose }) {
  const { tr } = useLanguage()
  const toast = useToast()
  if (!data) return null

  const handleDownload = () => {
    const anchor = document.createElement('a')
    anchor.href = data.dataUrl
    anchor.download = data.fileName || 'clickme-qr.png'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  }

  const handleCopy = async () => {
    const copied = await copyText(data.shortUrl)
    toast[copied ? 'success' : 'error'](
      tr(copied ? 'Ссылка скопирована' : 'Не удалось скопировать ссылку'),
    )
  }

  return (
    <Modal
      title={tr('QR-код ссылки')}
      subtitle={tr('Отсканируйте, чтобы открыть короткую ссылку')}
      size="modal-sm"
      onClose={onClose}
    >
      <div className="qr-box">
        <img className="qr-image" src={data.dataUrl} alt={tr('QR-код ссылки')} />
        <a href={data.shortUrl} target="_blank" rel="noreferrer" className="table-link mono small">
          {data.shortUrl}
        </a>
        <div className="row wrap">
          <Button variant="secondary" onClick={handleCopy}>
            {tr('Копировать')}
          </Button>
          <Button variant="primary" onClick={handleDownload}>
            <Download size={16} />
            {tr('Скачать PNG')}
          </Button>
          <a href={data.shortUrl} target="_blank" rel="noreferrer" className="btn btn-outline">
            <ExternalLink size={16} />
            {tr('Открыть')}
          </a>
        </div>
      </div>
    </Modal>
  )
}
