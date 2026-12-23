// Nút nhỏ chọn ngôn ngữ EN/VI.
import { useI18n } from '../i18n'
import Segmented from './Segmented'

/** Hai nút EN và VI; nhãn nhóm ghi cả hai thứ tiếng để ai cũng tìm được. */
export default function LanguageSwitch() {
  const { lang, setLang } = useI18n()
  return (
    <div className="language">
      <Segmented
        label="Ngôn ngữ / Language"
        options={[
          { value: 'en', label: 'EN' },
          { value: 'vi', label: 'VI' },
        ]}
        value={lang}
        onChange={setLang}
      />
    </div>
  )
}
